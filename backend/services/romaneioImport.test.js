import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import pg from 'pg'
import XLSX from 'xlsx'
import 'dotenv/config'
import { HEADERS, ROMANEIO_TABLE, encodeRomaneioCsv, xlsxRows, resolveRomaneioSource } from './romaneioSource.js'
import { csvRows, decimal, isoDate, validateRomaneioRows } from './romaneioImport.js'
import { importCSV, getImportStatus } from '../import-manager.js'

const fixture = (overrides={}) => HEADERS.map(h=>({EMP:'STC',PEDIDO:'000123',ITEM:'01',ROMANEIO:'000456',DATA:'2026-01-05',CLIENTE:'TEXTIL KATALINA S S.A.',ARTIGO:'ART01','NOME MERCADO':'WARDEN',PECA:'50562506',SEQ:'015',QUAL:'1',METROS_DOCUMENTO:'110',METROS_PIEZA:'110','LARG.':'169','PTS.':'4','DT.REVIS.':'2025-12-31',PECAS:'GRANDE',ETIQUETA:'000700001',...overrides}[h]??''))
const bytes = rows => Buffer.from(encodeRomaneioCsv([HEADERS,...rows]))
test('two METROS columns, all types/qualities and leading zeros survive',()=>{
  const headers=HEADERS.map(h=>h.startsWith('METROS_')?'METROS':h)
  const result=validateRomaneioRows([headers,fixture({QUAL:'R',PECAS:'DIVERSAS',PECA:'51562506',METROS_DOCUMENTO:'60',METROS_PIEZA:'100'})])
  assert.equal(result.records[0].partida,'1562506')
  assert.equal(result.records[0].codigo_pieza,'51562506015')
  assert.equal(result.records[0].pedido,'000123')
  assert.equal(result.records[0].item,'01')
  assert.equal(result.report.meters,100)
  assert.equal(result.report.warnings.length,1)
  assert.equal(result.records[0].cliente_original,'TEXTIL KATALINA S S.A.')
  assert.ok(!('factura' in result.records[0]))
})
test('CSV handles regional numbers, quoted commas and Windows-1252',()=>{
  const data=bytes([fixture({CLIENTE:'Cliente, Ñ',METROS_PIEZA:'1.234,50',METROS_DOCUMENTO:'1.234,50'})])
  assert.equal(validateRomaneioRows(csvRows(data)).report.meters,1234.5)
  const latin=Buffer.from(encodeRomaneioCsv([HEADERS,fixture({CLIENTE:'ÑANDÚ'})]).replace(/^\uFEFF/,''),'latin1')
  assert.equal(validateRomaneioRows(csvRows(latin)).records[0].cliente_original,'ÑANDÚ')
})
test('invalid fields, ambiguous duplicate keys and malformed schemas reject the whole file',()=>{
  for(const values of [{SEQ:'15'},{PECA:'562506'},{METROS_PIEZA:'-1'},{METROS_PIEZA:'abc'},{DATA:'31/02/2026'},{'DT.REVIS.':'2026-13-01'},{'LARG.':'nan'},{CLIENTE:''}]) {
    assert.throws(()=>validateRomaneioRows([HEADERS,fixture(),fixture({...values,ETIQUETA:'OTHER',ROMANEIO:'OTHER'})]))
  }
  assert.throws(()=>validateRomaneioRows([HEADERS,fixture(),fixture()]),/rechazada/)
  assert.throws(()=>validateRomaneioRows([HEADERS,fixture(),fixture({SEQ:'016'})]),/rechazada/)
  assert.throws(()=>validateRomaneioRows([HEADERS]))
  assert.throws(()=>validateRomaneioRows([HEADERS.slice(1),fixture()]))
  assert.throws(()=>decimal('1,2,3','METROS'))
  assert.throws(()=>isoDate('2026-02-29','DATA'))
})
test('same label across documents is permitted and formatting alone is unchanged',()=>{
  const a=validateRomaneioRows([HEADERS,fixture()]).records[0]
  const b=validateRomaneioRows([HEADERS,fixture({DATA:'05/01/2026',METROS_PIEZA:'110,0000'})]).records[0]
  assert.equal(a.row_hash,b.row_hash)
  const p=validateRomaneioRows([HEADERS,fixture(),fixture({ROMANEIO:'OTHER'})])
  assert.equal(p.report.rows,2);assert.equal(p.report.pieces,1);assert.equal(p.report.meters,220)
})

test('XLSX scans beyond a false A1 dimension and preserves both METROS columns',()=>{
  const book=XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([HEADERS.map(h=>h.startsWith('METROS_')?'METROS':h),fixture(),fixture({SEQ:'016',ETIQUETA:'OTHER'})]),'lista de tecidos')
  const zip=XLSX.CFB.read(XLSX.write(book,{type:'buffer',bookType:'xlsx'}),{type:'buffer'})
  const entry=XLSX.CFB.find(zip,'/xl/worksheets/sheet1.xml')
  const xml=Buffer.from(entry.content).toString('utf8').replace(/<dimension ref="[^"]+"\/>/,'<dimension ref="A1"/>')
  XLSX.CFB.utils.cfb_add(zip,'/xl/worksheets/sheet1.xml',Buffer.from(xml))
  const rows=xlsxRows(XLSX.CFB.write(zip,{type:'buffer',fileType:'zip'}))
  assert.equal(rows.length,3)
  assert.equal(validateRomaneioRows(rows).report.meters,220)
})

test('PostgreSQL: actual importer, revisions, partial files, rollback and cardinality', {skip:process.env.RUN_ROMANEIO_PG_TESTS!=='1'}, async t=>{
  const schema='romaneio_test_'+Date.now()
  const config={host:process.env.PG_HOST||'localhost',port:Number(process.env.PG_PORT||5433),database:process.env.PG_DATABASE||'stc_produccion',user:process.env.PG_USER||'stc_user',password:process.env.PG_PASSWORD,connectionTimeoutMillis:5000}
  const admin=new pg.Pool(config)
  await admin.query(`CREATE SCHEMA ${schema}`)
  const pool=new pg.Pool({...config,options:`-c search_path=${schema},public`})
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'romaneio-test-')), file=path.join(folder,'Romaneio_Tecido.csv')
  const write=rows=>fs.writeFileSync(file,bytes(rows))
  try {
    // Isolate every changed table, including source quality, from production.
    await pool.query('CREATE TABLE tb_calidad (LIKE public.tb_calidad); CREATE TABLE tb_defectos (LIKE public.tb_defectos); CREATE TABLE tb_import_metadata (LIKE public.tb_import_metadata INCLUDING ALL)')
    write([fixture(),fixture({ROMANEIO:'000457',PEDIDO:'000124',SEQ:'016',ETIQUETA:'000700002'})])
    const initial=await importCSV(pool,ROMANEIO_TABLE,file)
    assert.equal(initial.delivery.new,2);assert.equal(initial.delivery.meters,220)
    assert.equal(initial.delivery.reconciled,true)
    const before=(await pool.query('SELECT * FROM tb_entregas_tejido ORDER BY id')).rows
    const same=await importCSV(pool,ROMANEIO_TABLE,file)
    assert.equal(same.delivery.unchanged,2);assert.equal(same.delivery.new,0);assert.equal(same.delivery.updated,0)
    assert.deepEqual((await pool.query('SELECT * FROM tb_entregas_tejido ORDER BY id')).rows,before)
    assert.equal(Number((await pool.query('SELECT count(*) FROM tb_entregas_cambios')).rows[0].count),2)
    await t.test('late correction changes one piece and retains missing document',async()=>{
      write([fixture({METROS_PIEZA:'108',METROS_DOCUMENTO:'108',CLIENTE:'Cliente corregido'})])
      const result=await importCSV(pool,ROMANEIO_TABLE,file)
      assert.equal(result.delivery.updated,1);assert.equal(result.delivery.new,0)
      assert.equal((await pool.query('SELECT sum(metros)::text meters,count(*)::int rows FROM tb_entregas_tejido')).rows[0].meters,'218.0000')
      const audit=(await pool.query("SELECT before_row->>'metros' before,after_row->>'metros' after FROM tb_entregas_cambios WHERE operation='update'")).rows[0]
      assert.equal(Number(audit.before),110);assert.equal(Number(audit.after),108)
      const again=await importCSV(pool,ROMANEIO_TABLE,file);assert.equal(again.delivery.unchanged,1)
    })
    await t.test('invalid export is audited without changing last successful date',async()=>{
      const date=(await pool.query('SELECT last_import_date FROM tb_import_metadata WHERE table_name=$1',[ROMANEIO_TABLE])).rows[0].last_import_date
      write([fixture({METROS_PIEZA:'bad'})])
      await assert.rejects(importCSV(pool,ROMANEIO_TABLE,file),/rechazada/)
      assert.deepEqual((await pool.query('SELECT last_import_date FROM tb_import_metadata WHERE table_name=$1',[ROMANEIO_TABLE])).rows[0].last_import_date,date)
      const status=(await getImportStatus(pool,folder)).find(r=>r.table===ROMANEIO_TABLE)
      assert.equal(status.status,'ERROR');assert.equal(status.delivery.rejected,1)
    })
    await t.test('mid-load database failure rolls back data, history and applied batch',async()=>{
      await pool.query("ALTER TABLE tb_entregas_tejido ADD CONSTRAINT test_meters CHECK (metros < 999)")
      write([fixture({METROS_PIEZA:'1000',METROS_DOCUMENTO:'1000'})])
      const count=(await pool.query('SELECT count(*) FROM tb_entregas_cambios')).rows[0].count
      await assert.rejects(importCSV(pool,ROMANEIO_TABLE,file),/test_meters/)
      assert.equal((await pool.query('SELECT count(*) FROM tb_entregas_cambios')).rows[0].count,count)
      assert.equal((await pool.query('SELECT sum(metros)::text meters FROM tb_entregas_tejido')).rows[0].meters,'218.0000')
    })
    await t.test('ambiguous physical identity does not create another delivery',async()=>{
      write([fixture({SEQ:'099'})])
      await assert.rejects(importCSV(pool,ROMANEIO_TABLE,file),/ambiguo/)
      assert.equal(Number((await pool.query('SELECT count(*) FROM tb_entregas_tejido')).rows[0].count),2)
    })
    await t.test('quality and defect multiplicity preserve delivery meters and points',async()=>{
      await pool.query(`INSERT INTO tb_calidad ("EMP","PARTIDA","PEÇA","ETIQUETA","ARTIGO") VALUES ('STC','0562506','0562506015','000700001','ART01'),('STC','0562506','0562506015','000700001','ART01')`)
      await pool.query(`INSERT INTO tb_defectos ("FILIAL","PARTIDA","PECA","ETIQUETA","ARTIGO","PONTOS") VALUES ('05','0562506','015','000700001','ART01','4'),('05','0562506','015','000700001','ART01','2'),('05','1562506','015','000700001','ART01','99')`)
      const agg=(await pool.query('SELECT count(*)::int rows,sum(metros)::text metros,sum(puntos)::text puntos FROM v_entregas_trazabilidad')).rows[0]
      assert.deepEqual(agg,{rows:2,metros:'218.0000',puntos:'8.0000'})
      const row=(await pool.query("SELECT revision_filas,defectos_filas,jsonb_array_length(defectos) defects FROM v_entregas_trazabilidad WHERE etiqueta='000700001'")).rows[0]
      assert.equal(Number(row.revision_filas),2);assert.equal(Number(row.defectos_filas),2);assert.equal(row.defects,2)
    })
    await t.test('concurrent late historical records serialize; a corrected file is available for retry',async()=>{
      write([fixture({ROMANEIO:'000458',DATA:'2020-01-01',SEQ:'017',ETIQUETA:'000700003',METROS_PIEZA:'10',METROS_DOCUMENTO:'10'})])
      const status=(await getImportStatus(pool,folder)).find(r=>r.table===ROMANEIO_TABLE)
      assert.equal(status.status,'OUTDATED')
      const results=await Promise.all([importCSV(pool,ROMANEIO_TABLE,file),importCSV(pool,ROMANEIO_TABLE,file)])
      assert.equal(results.reduce((s,r)=>s+r.delivery.new,0),1)
      assert.equal(results.reduce((s,r)=>s+r.delivery.unchanged,0),1)
      assert.equal(Number((await pool.query('SELECT count(*) FROM tb_entregas_tejido')).rows[0].count),3)
      assert.equal((await getImportStatus(pool,folder)).find(r=>r.table===ROMANEIO_TABLE).status,'UP_TO_DATE')
    })
    await t.test('the same import action generates the sibling CSV and CSV-only reimport changes nothing',async()=>{
      const excel=path.join(folder,'Romaneio_Tecido.xlsx'),book=XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([HEADERS,fixture({ROMANEIO:'000459',SEQ:'018',ETIQUETA:'000700004'})]),'lista de tecidos')
      fs.writeFileSync(excel,XLSX.write(book,{type:'buffer',bookType:'xlsx'}))
      const stamp=new Date(Date.now()+1000);fs.utimesSync(excel,stamp,stamp)
      assert.equal(resolveRomaneioSource(folder),excel)
      const loaded=await importCSV(pool,ROMANEIO_TABLE,file)
      assert.equal(loaded.delivery.new,1)
      assert.equal(csvRows(fs.readFileSync(file))[0][10],'METROS_DOCUMENTO')
      assert.equal(csvRows(fs.readFileSync(file))[0][25],'METROS_PIEZA')
      fs.unlinkSync(excel)
      const csvOnly=await importCSV(pool,ROMANEIO_TABLE,file)
      assert.equal(csvOnly.delivery.unchanged,1);assert.equal(csvOnly.delivery.new,0);assert.equal(csvOnly.delivery.updated,0)
    })
    await t.test('a CSV-cache write error stays visible without losing the reconciled database import',async sub=>{
      const excel=path.join(folder,'Romaneio_Tecido.xlsx'),book=XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([HEADERS,fixture({ROMANEIO:'000459',SEQ:'018',ETIQUETA:'000700004'})]),'lista de tecidos')
      fs.writeFileSync(excel,XLSX.write(book,{type:'buffer',bookType:'xlsx'}))
      const stamp=new Date(Date.now()+2000);fs.utimesSync(excel,stamp,stamp)
      sub.mock.method(fs,'renameSync',()=>{throw new Error('simulated filesystem failure')})
      const result=await importCSV(pool,ROMANEIO_TABLE,file)
      assert.equal(result.success,true);assert.equal(result.delivery.unchanged,1)
      const report=(await pool.query('SELECT last_delivery_result FROM tb_import_metadata WHERE table_name=$1',[ROMANEIO_TABLE])).rows[0].last_delivery_result
      assert.match(report.csvWarning,/simulated filesystem failure/)
      assert.equal(report.reconciled,true)
    })
  } finally {
    await pool.end()
    if(!/^romaneio_test_\d+$/.test(schema)) throw new Error('Unsafe test schema')
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);await admin.end()
    fs.rmSync(folder,{recursive:true,force:true})
  }
})
