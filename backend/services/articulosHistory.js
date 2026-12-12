import fs from 'node:fs'
import { hash, fichaRecords } from './articulosSource.js'

export const HISTORY_LOCK=721545
const schemaReady=new WeakMap()
export async function ensureArticulosSchema(db) {
  if(!schemaReady.has(db))schemaReady.set(db,db.query(fs.readFileSync(new URL('../sql/articulos-desarrollos.sql',import.meta.url),'utf8')).catch(e=>{schemaReady.delete(db);throw e}))
  await schemaReady.get(db)
}
export async function currentState(db,kind) {
  return (await db.query(`SELECT a.*,v.technical_hash,v.metadata_hash,v.payload FROM tb_articulos_actuales a
    JOIN tb_articulos_versiones v ON v.id=a.version_id WHERE a.kind=$1 ORDER BY a.scope,a.articulo`,[kind])).rows
}
export const stateToken = rows => hash(rows.map(r=>[r.scope,r.articulo,String(r.version_id),r.present]))
export function planVersions(records,current,coverage='partial',scope=null) {
  const existing=new Map(current.map(r=>[JSON.stringify([r.scope,r.articulo]),r]))
  const seen=new Set(),changes=[],report={new:0,technical:0,administrative:0,unchanged:0,absent:0,returned:0,incompleteLines:0}
  for(const r of records) {
    report.incompleteLines+=(r.technical.lines??[]).filter(l=>l.quantity===null||l.concentration===null).length
    const key=JSON.stringify([r.scope,r.article]);seen.add(key)
    const prev=existing.get(key),technicalHash=hash(r.technical),metadataHash=hash(r.metadata)
    const type=!prev?'initial':prev.technical_hash!==technicalHash?'technical':prev.metadata_hash!==metadataHash?'administrative':null
    if(type)report[type==='initial'?'new':type]++;else report.unchanged++
    if(prev&&!prev.present)report.returned++
    changes.push({...r,technicalHash,metadataHash,type,previousId:prev?.version_id??null})
  }
  if(coverage==='complete') {
    if(!scope||records.some(r=>r.scope!==scope))throw Error('Una exportación completa debe corresponder a un único ámbito declarado.')
    report.absent=current.filter(r=>r.scope===scope&&r.present&&!seen.has(JSON.stringify([r.scope,r.articulo]))).length
  }
  return {changes,report}
}
export async function applyVersions(db,{kind,records,source,coverage='partial',scope=null,actor='Importación STC',expectedToken}) {
  const current=await currentState(db,kind)
  if(expectedToken!==undefined&&stateToken(current)!==expectedToken)throw Object.assign(Error('La base cambió después de la previsualización. Volvé a revisar la carga.'),{status:409})
  const {changes,report}=planVersions(records,current,coverage,scope)
  const batch=(await db.query(`INSERT INTO tb_articulos_importaciones(kind,source_file,source_sha256,source_bytes,source_mtime,actor,coverage,report)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,[kind,source.file,hash(source.bytes),source.bytes,source.mtime??null,actor,coverage,JSON.stringify(report)])).rows[0].id
  const changed=changes.filter(r=>r.type).map(r=>({scope:r.scope,articulo:r.article,previous_id:r.previousId,technical_hash:r.technicalHash,metadata_hash:r.metadataHash,change_type:r.type,payload:{technical:r.technical,metadata:r.metadata,original:r.original??null}}))
  if(changed.length)await db.query(`INSERT INTO tb_articulos_versiones(kind,scope,articulo,import_id,previous_id,technical_hash,metadata_hash,change_type,payload)
    SELECT $1,r.scope,r.articulo,$2,r.previous_id,r.technical_hash,r.metadata_hash,r.change_type,r.payload
    FROM jsonb_to_recordset($3::jsonb) r(scope text,articulo text,previous_id bigint,technical_hash text,metadata_hash text,change_type text,payload jsonb)`,[kind,batch,JSON.stringify(changed)])
  await db.query(`INSERT INTO tb_articulos_actuales(kind,scope,articulo,version_id,last_seen_import_id,present)
    SELECT $1,r.scope,r.articulo,v.id,$2,true FROM jsonb_to_recordset($3::jsonb) r(scope text,articulo text)
    JOIN LATERAL (SELECT id FROM tb_articulos_versiones WHERE kind=$1 AND scope=r.scope AND articulo=r.articulo ORDER BY id DESC LIMIT 1) v ON true
    ON CONFLICT(kind,scope,articulo) DO UPDATE SET version_id=EXCLUDED.version_id,last_seen_import_id=$2,present=true`,[kind,batch,JSON.stringify(records.map(r=>({scope:r.scope,articulo:r.article})))])
  if(coverage==='complete')await db.query(`UPDATE tb_articulos_actuales SET present=false WHERE kind=$1 AND scope=$2 AND last_seen_import_id<>$3 AND present`,[kind,scope,batch])
  return {id:batch,...report}
}
// Called inside the same transaction as the ordinary tb_fichas replacement.
export async function preserveFichaBaseline(db) {
  const current=await currentState(db,'ficha')
  if(current.length)return
  const rows=(await db.query('SELECT * FROM tb_fichas')).rows
  if(!rows.length)return
  await applyVersions(db,{kind:'ficha',records:fichaRecords(rows),coverage:'baseline',source:{file:'tb_fichas — primera captura STC',bytes:Buffer.from(JSON.stringify(rows))},actor:'Primera captura de la base existente'})
}
export async function captureFichas(db,source,actor='Importación de fichaArtigo.csv') {
  const rows=(await db.query('SELECT * FROM tb_fichas')).rows
  if(!rows.length)throw Error('Fichas: archivo sin artículos; se conserva la tabla anterior.')
  return applyVersions(db,{kind:'ficha',records:fichaRecords(rows),source,actor,coverage:'complete',scope:'STC'})
}
export async function captureCurrentFichas(pool,actor) {
  await ensureArticulosSchema(pool)
  const c=await pool.connect()
  try {
    await c.query('BEGIN');await c.query(`SELECT pg_advisory_xact_lock(${HISTORY_LOCK})`)
    const rows=(await c.query('SELECT * FROM tb_fichas')).rows
    if(!rows.length)throw Error('No hay fichas para capturar.')
    const result=await applyVersions(c,{kind:'ficha',records:fichaRecords(rows),source:{file:'Captura de tb_fichas vigente',bytes:Buffer.from(JSON.stringify(rows))},actor,coverage:'complete',scope:'STC'})
    await c.query('COMMIT');return result
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
}
