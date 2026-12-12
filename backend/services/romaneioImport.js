import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'csv-parse/sync'
import { HEADERS, ROMANEIO_TABLE, readSnapshot, hashBytes, resolveRomaneioSource, xlsxRows, writeSiblingCsv } from './romaneioSource.js'

const clean = v => String(v ?? '').trim()
const key = r => JSON.stringify([r.empresa,r.romaneo,r.peca,r.secuencia])
const labelKey = r => JSON.stringify([r.empresa,r.romaneo,r.etiqueta])
export function decimal(value, field, optional = false) {
  let s = clean(value)
  if (optional && (!s || s.toLowerCase() === 'null')) return null
  if (s.includes(',')) {
    if (!/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{1,4}$/.test(s)) throw new Error(`${field}: número regional inválido (${s})`)
    s = s.replaceAll('.','').replace(',','.')
  }
  if (!/^\d+(?:\.\d{1,4})?$/.test(s) || !Number.isFinite(Number(s)) || Number(s) >= 1e12) throw new Error(`${field}: número inválido (${s})`)
  return String(Number(s))
}
export function isoDate(value, field, optional = false) {
  let s = clean(value)
  if (optional && (!s || s.toLowerCase() === 'null')) return null
  const match = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (match) s = `${match[3]}-${match[2]}-${match[1]}`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s < '1900-01-01' || s > '2100-12-31' || !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0,10) !== s) throw new Error(`${field}: fecha inválida (${value})`)
  return s
}

export function csvRows(bytes) {
  let content
  try { content = new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch { content = new TextDecoder('windows-1252').decode(bytes) }
  const first = content.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0]
  const delimiter = first.includes(';') && !first.includes(',') ? ';' : ','
  return parse(content, { delimiter, bom:true, skip_empty_lines:true, trim:true })
}

// Validate all records before touching delivery tables. Invalid imports are
// rejected atomically and leave the last successful import timestamp intact.
export function validateRomaneioRows(input) {
  const report = { type:'romaneio-v1', sourceRows:Math.max(0,input.length-1), new:0, updated:0, unchanged:0, rejected:0, errors:[], warnings:[], romaneos:[], pedidos:[] }
  const header = input[0]?.map(v => clean(v).toUpperCase())
  let metros = 0
  const normalized = header?.map(h => h === 'METROS' ? (++metros === 1 ? 'METROS_DOCUMENTO' : 'METROS_PIEZA') : h)
  if (!normalized || JSON.stringify(normalized) !== JSON.stringify(HEADERS)) throw Object.assign(new Error('Romaneos: formato de columnas inesperado; se requieren las 36 columnas, con ambos METROS en su posición original o nombres METROS_DOCUMENTO/METROS_PIEZA.'), { report:{...report,rejected:report.sourceRows,errors:[{line:1,message:'Encabezados incompatibles'}]} })
  const records = [], identities = new Map(), labels = new Map()
  for (let i=1;i<input.length;i++) {
    const cells = input[i].map(clean), line = i+1
    try {
      if (cells.length !== HEADERS.length) throw new Error(`Se esperaban ${HEADERS.length} columnas, llegaron ${cells.length}`)
      const raw = Object.fromEntries(HEADERS.map((h,j)=>[h,cells[j]]))
      for (const h of ['EMP','PEDIDO','ITEM','ROMANEIO','CLIENTE','ARTIGO','QUAL','PECAS','ETIQUETA']) if (!raw[h] || raw[h].toLowerCase()==='null') throw new Error(`${h} vacío`)
      if (!/^\d{8}$/.test(raw.PECA) || !/^\d{3}$/.test(raw.SEQ)) throw new Error('PECA/SEQ: se requieren 8 y 3 dígitos; no se reconstruyen identificadores ambiguos')
      const unidad = raw.PECA[0]
      if (raw.EMP !== 'STC' || unidad !== '5') throw new Error('Empresa/unidad sin correspondencia verificada; revisar antes de incorporar')
      const r = {
        empresa:raw.EMP, unidad, pedido:raw.PEDIDO, item:raw.ITEM, romaneo:raw.ROMANEIO,
        fecha_entrega:isoDate(raw.DATA,'DATA'), cliente_original:raw.CLIENTE,
        articulo:raw.ARTIGO, nombre_mercado:raw['NOME MERCADO'], trama:raw.TRAMA,
        calidad:raw.QUAL, peca:raw.PECA, partida:raw.PECA.slice(1), secuencia:raw.SEQ,
        codigo_pieza:raw.PECA+raw.SEQ, etiqueta:raw.ETIQUETA,
        metros:decimal(raw.METROS_PIEZA,'METROS pieza'), metros_documento:decimal(raw.METROS_DOCUMENTO,'METROS documento'),
        ancho:decimal(raw['LARG.'],'LARG.',true), puntos:decimal(raw['PTS.'],'PTS.',true),
        fecha_revision:isoDate(raw['DT.REVIS.'],'DT.REVIS.',true), tipo_pieza:raw.PECAS,
        source_row:line, payload:raw
      }
      // Hash canonical values: CSV regional formatting/date spelling does not
      // create revisions; extra source fields still participate in the hash.
      for (const [h,v] of [['DATA',r.fecha_entrega],['DT.REVIS.',r.fecha_revision],['METROS_PIEZA',r.metros],['METROS_DOCUMENTO',r.metros_documento],['LARG.',r.ancho],['PTS.',r.puntos]]) raw[h]=v
      r.row_hash=hashBytes(JSON.stringify(raw))
      if (identities.has(key(r))) throw new Error(`Clave de pieza duplicada; primera fila ${identities.get(key(r))}`)
      if (labels.has(labelKey(r))) throw new Error(`Etiqueta duplicada dentro del romaneo; primera fila ${labels.get(labelKey(r))}`)
      identities.set(key(r),line); labels.set(labelKey(r),line); records.push(r)
    } catch (e) { report.rejected++; report.errors.push({line,message:e.message}) }
  }
  if (!report.sourceRows) report.errors.push({line:1,message:'Archivo sin entregas'})
  if (report.errors.length) throw Object.assign(new Error(`Romaneos: carga rechazada (${report.rejected} líneas inválidas). ${report.errors[0].message}`),{report})
  for (const [name,fields] of [['romaneos',['empresa','romaneo']],['pedidos',['empresa','pedido']]]) {
    const groups = new Map()
    for (const r of records) {
      const k = JSON.stringify(fields.map(f=>r[f]))
      if (!groups.has(k)) groups.set(k,{...Object.fromEntries(fields.map(f=>[f,r[f]])),rows:0,pieces:new Set(),scaled:0,totals:new Set(),types:new Set()})
      const g=groups.get(k); g.rows++;g.pieces.add(r.codigo_pieza);g.scaled+=Math.round(Number(r.metros)*10000);g.totals.add(r.metros_documento);g.types.add(r.tipo_pieza)
    }
    report[name]=[...groups.values()].map(g=>{
      const {scaled,pieces,totals,types,...rest}=g
      const out={...rest,pieces:pieces.size,meters:scaled/10000}
      if(name==='romaneos') {
        out.documentTotals=[...totals];out.types=[...types]
        if(totals.size>1) report.errors.push({romaneo:g.romaneo,message:'Totales repetidos inconsistentes dentro del documento'})
        else if(Math.abs(Number([...totals][0])-out.meters)>.0001) report.warnings.push({romaneo:g.romaneo,documentTotal:[...totals][0],pieceMeters:out.meters,message:'El total declarado difiere de la suma de piezas; se conservan ambos sin ajustar'})
      }
      return out
    })
  }
  if(report.errors.length) throw Object.assign(new Error('Romaneos: totales de cabecera inconsistentes.'),{report:{...report,rejected:records.length}})
  report.rows=records.length;report.pieces=new Set(records.map(r=>r.codigo_pieza)).size
  report.meters=records.reduce((s,r)=>s+Math.round(Number(r.metros)*10000),0)/10000
  return { records,report }
}

export async function ensureRomaneioSchema(client) {
  await client.query(fs.readFileSync(new URL('../sql/romaneio.sql',import.meta.url),'utf8'))
}

const columns=['empresa','unidad','pedido','item','romaneo','fecha_entrega','cliente_original','articulo','nombre_mercado','trama','calidad','peca','partida','secuencia','codigo_pieza','etiqueta','metros','metros_documento','ancho','puntos','fecha_revision','tipo_pieza','source_row','payload','row_hash']
const recordType=columns.map(c=>`${c} ${['metros','metros_documento','ancho','puntos'].includes(c)?'numeric':['fecha_entrega','fecha_revision'].includes(c)?'date':c==='source_row'?'integer':c==='payload'?'jsonb':'text'}`).join(',')

export async function importRomaneio(pool, requestedPath) {
  const start=Date.now()
  const sourcePath=path.extname(requestedPath).toLowerCase()==='.xlsx'?requestedPath:resolveRomaneioSource(path.dirname(requestedPath))
  const snapshot=readSnapshot(sourcePath)
  let parsed, failure
  try { parsed=validateRomaneioRows(path.extname(sourcePath).toLowerCase()==='.xlsx'?xlsxRows(snapshot.bytes):csvRows(snapshot.bytes)) }
  catch(e) { failure=e }
  const client=await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock(721544)')
    await ensureRomaneioSchema(client)
    if(failure) throw failure
    const {records,report}=parsed
    const batch=(await client.query(`INSERT INTO tb_entregas_importaciones(source_file,source_path,source_sha256,source_mtime,status,report)
      VALUES($1,$2,$3,$4,'applied',$5) RETURNING id`,[snapshot.file,snapshot.path,snapshot.hash,snapshot.mtime,report])).rows[0].id
    await client.query('CREATE TEMP TABLE entregas_stage ON COMMIT DROP AS SELECT * FROM tb_entregas_tejido WITH NO DATA')
    for(let i=0;i<records.length;i+=1000) await client.query(`INSERT INTO entregas_stage (${columns},first_import_id,last_change_import_id)
      SELECT ${columns},$2,$2 FROM jsonb_to_recordset($1::jsonb) AS r(${recordType})`,[JSON.stringify(records.slice(i,i+1000)),batch])
    // Identity changes cannot safely be guessed. A label already attached to
    // another physical key in the same document requires source reconciliation.
    const conflicts=await client.query(`SELECT s.source_row,e.id FROM entregas_stage s JOIN tb_entregas_tejido e
      ON e.empresa=s.empresa AND e.romaneo=s.romaneo AND e.etiqueta=s.etiqueta
      WHERE (e.peca,e.secuencia) IS DISTINCT FROM (s.peca,s.secuencia) LIMIT 20`)
    if(conflicts.rows.length) throw Object.assign(new Error('Cambio ambiguo de identidad PECA/SEQ para una etiqueta ya entregada; conciliar origen antes de cargar.'),{report:{...report,rejected:conflicts.rows.length,errors:conflicts.rows}})
    await client.query(`CREATE TEMP TABLE entregas_delta ON COMMIT DROP AS
      SELECT s.*,e.id existing_id,to_jsonb(e) before_row FROM entregas_stage s
      LEFT JOIN tb_entregas_tejido e USING(empresa,romaneo,peca,secuencia)
      WHERE e.id IS NULL OR e.row_hash IS DISTINCT FROM s.row_hash`)
    const counts=(await client.query('SELECT count(*) FILTER(WHERE existing_id IS NULL)::int AS new,count(*) FILTER(WHERE existing_id IS NOT NULL)::int AS updated FROM entregas_delta')).rows[0]
    Object.assign(report,counts,{unchanged:records.length-counts.new-counts.updated,rejected:0})
    await client.query(`INSERT INTO tb_entregas_tejido (${columns},first_import_id,last_change_import_id)
      SELECT ${columns},$1,$1 FROM entregas_delta
      ON CONFLICT(empresa,romaneo,peca,secuencia) DO UPDATE SET
      ${columns.filter(c=>!['empresa','romaneo','peca','secuencia'].includes(c)).map(c=>`${c}=EXCLUDED.${c}`).join(',')},last_change_import_id=$1,updated_at=NOW()`,[batch])
    await client.query(`INSERT INTO tb_entregas_cambios(entrega_id,import_id,operation,before_row,after_row)
      SELECT e.id,$1,CASE WHEN d.existing_id IS NULL THEN 'insert' ELSE 'update' END,d.before_row,to_jsonb(e)
      FROM entregas_delta d JOIN tb_entregas_tejido e USING(empresa,romaneo,peca,secuencia)`,[batch])
    // Compare only the exported keys, never treat a partial export as a deletion
    // or compare its totals with deliveries outside the file's coverage.
    for (const [name,fields] of [['romaneos',['empresa','romaneo']],['pedidos',['empresa','pedido']]]) {
      const actual=(await client.query(`SELECT ${fields.map(c=>'s.'+c).join(',')},count(*)::int rows,count(DISTINCT e.codigo_pieza)::int pieces,sum(e.metros)::text meters
        FROM entregas_stage s JOIN tb_entregas_tejido e USING(empresa,romaneo,peca,secuencia) GROUP BY ${fields.map(c=>'s.'+c).join(',')}`)).rows
      const byKey=new Map(actual.map(r=>[JSON.stringify(fields.map(f=>r[f])),r]))
      for(const expected of report[name]) {
        const r=byKey.get(JSON.stringify(fields.map(f=>expected[f])))
        if(!r || r.rows!==expected.rows || r.pieces!==expected.pieces || Math.abs(Number(r.meters)-expected.meters)>.00001) throw new Error(`Conciliación PostgreSQL fallida por ${name}; se revierte toda la carga.`)
        expected.database={rows:r.rows,pieces:r.pieces,meters:Number(r.meters)}
      }
    }
    report.reconciled=true
    report.source={file:snapshot.file,sha256:snapshot.hash,mtime:snapshot.mtime}
    // The CSV is a reusable source cache, not a second loader. Failure to write
    // it is visible in the persisted report and does not invalidate DB data.
    if(path.extname(sourcePath).toLowerCase()==='.xlsx') {
      try { writeSiblingCsv(sourcePath,records.map(r=>HEADERS.map(h=>r.payload[h]??'')),path.extname(requestedPath).toLowerCase()==='.csv'?requestedPath:undefined) }
      catch(e) { report.csvWarning=`No se pudo actualizar el CSV hermano: ${e.message}` }
    }
    const note=`Nuevos: ${report.new}; actualizados: ${report.updated}; sin cambios: ${report.unchanged}; rechazados: 0. ${report.warnings.length} diferencias de total declarado.`+(report.csvWarning?` ${report.csvWarning}`:'')
    await client.query('UPDATE tb_entregas_importaciones SET report=$2 WHERE id=$1',[batch,report])
    await client.query(`INSERT INTO tb_import_metadata(table_name,last_import_date,file_mtime,rows_imported,csv_file,last_mode,last_mode_reason,last_error,last_delivery_result,updated_at)
      VALUES($1,NOW(),$2,$3,$4,'piece_upsert',$5,NULL,$6,NOW()) ON CONFLICT(table_name) DO UPDATE SET
      last_import_date=NOW(),file_mtime=$2,rows_imported=$3,csv_file=$4,last_mode='piece_upsert',last_mode_reason=$5,last_error=NULL,last_delivery_result=$6,updated_at=NOW()`,
      [ROMANEIO_TABLE,snapshot.mtime,records.length,snapshot.file,note,report])
    await client.query('COMMIT')
    return {success:true,table:ROMANEIO_TABLE,rows:records.length,mode:'piece_upsert',modeReason:note,delivery:report,executionTimeMs:Date.now()-start,file_mtime:snapshot.mtime}
  } catch(error) {
    await client.query('ROLLBACK')
    const report=error.report||{type:'romaneio-v1',new:0,updated:0,unchanged:0,rejected:parsed?.records.length||0,errors:[{message:error.message}]}
    report.source={file:snapshot.file,sha256:snapshot.hash,mtime:snapshot.mtime}
    report.new=0;report.updated=0;report.notApplied=parsed?.records.length||report.sourceRows||0
    await client.query('BEGIN')
    try {
      await client.query('SELECT pg_advisory_xact_lock(721544)')
      await ensureRomaneioSchema(client)
      await client.query(`INSERT INTO tb_entregas_importaciones(source_file,source_path,source_sha256,source_mtime,status,report) VALUES($1,$2,$3,$4,'rejected',$5)`,[snapshot.file,snapshot.path,snapshot.hash,snapshot.mtime,report])
      await client.query(`INSERT INTO tb_import_metadata(table_name,last_error,last_delivery_result,updated_at) VALUES($1,$2,$3,NOW())
        ON CONFLICT(table_name) DO UPDATE SET last_error=$2,last_delivery_result=$3,updated_at=NOW()`,[ROMANEIO_TABLE,error.message,report])
      await client.query('COMMIT')
    } catch(auditError) { await client.query('ROLLBACK');error.auditError=auditError.message }
    throw Object.assign(error,{delivery:report})
  } finally { client.release() }
}
