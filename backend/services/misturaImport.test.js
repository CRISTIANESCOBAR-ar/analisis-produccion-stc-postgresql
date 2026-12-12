import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { MISTURA_COLUMNS, misturaHeader, misturaColumnDiff, approveMisturaSchema, parseMisturaCsv, ensureMisturaSchema, persistMisturaDetails, importMisturaCsv } from './misturaImport.js'
import { parse } from 'csv-parse/sync'
import { getImportStatus, importCSV } from '../import-manager.js'

const header = 'FILIAL,MISTURA ,NOME_PRODUTOR,LOTE_FIACAO,QTDE,PESO,LOTE,ID,SELETOR,SCI,MIC,UHML,UI,SF,STR,ELG,+b'
function fixture(mixture = '0000000252', quantity = 2, weight = '400,00', lot = '824/1') {
  return `${header}\n05,${mixture},SNAIDER,0000000141,${quantity},"${weight}",${lot},123,TOTAIS ID,100,"4,50","27,00",80,12,28,7,"8,10"\nTOT MIST:,${mixture},,0000000141,${quantity},"${weight}",,,TOTAIS MISTURA,,,,,,,,\n`
}
const parseText = text => parseMisturaCsv(Buffer.from(text))
test('schema review distinguishes added, optional missing and indispensable missing columns',()=>{
  assert.equal(misturaColumnDiff([...MISTURA_COLUMNS].reverse()).hasDifferences,false)
  assert.deepEqual(misturaColumnDiff([...MISTURA_COLUMNS,'NUEVA']).extraColumns,['NUEVA'])
  const optional=misturaColumnDiff(MISTURA_COLUMNS.filter(h=>h!=='CORTEZA'))
  assert.deepEqual(optional.missingColumns,['CORTEZA']);assert.deepEqual(optional.requiredMissing,[])
  assert.deepEqual(misturaColumnDiff(MISTURA_COLUMNS.filter(h=>h!=='LOTE')).requiredMissing,['LOTE'])
  const missingMixture=misturaHeader(Buffer.from(MISTURA_COLUMNS.filter(h=>h!=='MISTURA').join(',')))
  assert.deepEqual(misturaColumnDiff(missingMixture).requiredMissing,['MISTURA'])
})
const csvLine = fields => fields.map(v => `"${String(v ?? '').replaceAll('"','""')}"`).join(',')
function corporateFixture() {
  const detail = MISTURA_COLUMNS.map(h => ({FILIAL:'05',MISTURA:'252',NOME_PRODUTOR:'SNAIDER',LOTE_FIACAO:'141',QTDE:'2,00',PESO:'400,00',LOTE:'824/1',ID:'123',SELETOR:'TOTAIS ID'}[h] || ''))
  const total = [...detail.slice(0,30),'TOTAIS MISTURA'];total[0]='TOT MIST:';total[2]='';total[29]='dd/MM/yyyy6'
  return { detail,total,content:[csvLine(MISTURA_COLUMNS),csvLine(detail),csvLine(total)].join('\n') }
}
test('accepts only the recognized 31-column corporate mixture total and validates its quantities', () => {
  const {content,detail,total}=corporateFixture()
  const parsed=parseText(content)
  assert.equal(parsed.report.compactTotals,1)
  assert.equal(parsed.records.length,1)
  assert.equal(parsed.records[0].LOTE,'824/1')
  const bad=[...total];bad[4]='3,00'
  assert.throws(()=>parseText([csvLine(MISTURA_COLUMNS),csvLine(detail),csvLine(bad)].join('\n')),/no coincide/)
  assert.throws(()=>parseText([csvLine(MISTURA_COLUMNS),csvLine(detail.slice(0,30)),csvLine(total)].join('\n')),/línea 2 con 30 campos/)
  const wrong=[...total];wrong[0]='05'
  assert.throws(()=>parseText([csvLine(MISTURA_COLUMNS),csvLine(detail),csvLine(wrong)].join('\n')),/31 campos/)
  assert.throws(()=>parseText([csvLine(MISTURA_COLUMNS),csvLine(detail),csvLine(total.slice(0,-1))].join('\n')),/30 campos/)
})

test('imports detail only, normalizes headers, preserves lots and +b', () => {
  const text = fixture() + fixture('0000000253')
  const result = parseText(text)
  assert.equal(result.records.length, 2)
  assert.equal(result.report.repeatedHeaders, 1)
  assert.equal(result.report.mixtureTotals, 2)
  assert.equal(result.records[0].MISTURA, '0000000252')
  assert.equal(result.records[0].LOTE, '824/1')
  assert.equal(result.records[0]['+b'], '8,10')
  assert.deepEqual(result.report.extraHeaders, [])
})
test('rejects empty, incomplete, duplicate or inconsistent recipes before writing', () => {
  assert.throws(() => parseText(header), /sin componentes/)
  assert.throws(() => parseText(fixture().replace('TOT MIST:,0000000252,,0000000141,2,', 'TOT MIST:,0000000252,,0000000141,3,')), /no coincide/)
  assert.throws(() => parseText(fixture() + fixture()), /duplicado/)
  assert.throws(() => parseText(fixture().replace('TOTAIS ID', 'UNKNOWN')), /no reconocido/)
  assert.throws(() => parseText(fixture().split('\n').slice(0, 2).join('\n')), /total único/)
  assert.throws(() => parseText(fixture().replace('LOTE_FIACAO', 'OTHER')), /faltan columnas/)
})
test('accepts regional numbers, semicolon exports and flags missing HVI without inventing zero', () => {
  const parsed = parseText(fixture())
  assert.equal(parsed.groups[0].weight, 400)
  assert.equal(parsed.groups[0].quantity, 2)
  const semicolon = 'FILIAL;MISTURA;NOME_PRODUTOR;LOTE_FIACAO;QTDE;PESO;LOTE;ID;SELETOR\n05;252;SNAIDER;141;2;400,00;824/1;123;TOTAIS ID\nTOT MIST:;252;;141;2;400,00;;;TOTAIS MISTURA\n'
  const result = parseText(semicolon)
  assert.equal(result.report.delimiter, ';')
  assert.equal(result.report.warnings.length, 7)
})
test('invalid file never acquires a database connection', async () => {
  const file = path.join(os.tmpdir(), `mistura-invalid-${process.pid}.csv`)
  fs.writeFileSync(file, header)
  try { await assert.rejects(importMisturaCsv({ connect() { assert.fail('Database must not be touched') } }, file), /sin componentes/) }
  finally { fs.unlinkSync(file) }
})
test('the normal import inventory discovers rptMistPadr.csv in the configured folder', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'mistura-status-'))
  const file = path.join(folder, 'rptMistPadr.csv')
  fs.writeFileSync(file, fixture())
  try {
    const status = await getImportStatus({ async query() { return { rows: [] } } }, folder)
    const entry = status.find(s => s.csvFile === 'rptMistPadr.csv')
    assert.equal(entry.table, 'tb_mistura_detalhe')
    assert.equal(entry.status, 'NOT_IMPORTED')
    assert.equal(entry.csvPath, file)
  } finally { fs.unlinkSync(file); fs.rmdirSync(folder) }
})
test('transaction failure rolls back and never reports success', async () => {
  const file = path.join(os.tmpdir(), `mistura-failure-${process.pid}.csv`)
  const calls = []
  const client = { async query(sql) { calls.push(sql); if (sql.startsWith('CREATE TABLE')) throw new Error('simulated failure'); return { rows: [] } }, release() { calls.push('release') } }
  fs.writeFileSync(file, fixture())
  try {
    await assert.rejects(importMisturaCsv({ async connect() { return client } }, file), /simulated failure/)
    assert.ok(calls.includes('ROLLBACK'))
    assert.ok(!calls.includes('COMMIT'))
    assert.equal(calls.at(-1), 'release')
  } finally { fs.unlinkSync(file) }
})

test('PostgreSQL: reimport replaces only included mixtures; latest generation remains current', { skip: process.env.MISTURA_IMPORT_PG_TEST !== '1' }, async () => {
  await import('dotenv/config')
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ host: process.env.PG_HOST || 'localhost', port: process.env.PG_PORT || 5433, database: process.env.PG_DATABASE || 'stc_produccion', user: process.env.PG_USER || 'stc_user', password: process.env.PG_PASSWORD, connectionTimeoutMillis: 5000 })
  const client = await pool.connect()
  const schema = `test_mistura_${process.pid}_${Date.now()}`
  try {
    await client.query('BEGIN')
    await client.query(`CREATE SCHEMA "${schema}"`)
    await client.query(`SET LOCAL search_path TO "${schema}"`)
    await ensureMisturaSchema(client)
    const source = { file: 'fixture.csv', mtime: new Date() }
    await persistMisturaDetails(client, parseText(fixture() + fixture('0000000253')), source)
    await persistMisturaDetails(client, parseText(fixture('0000000252', 3, '600,00')), source)
    const count = (await client.query('SELECT count(*)::int AS n FROM tb_mistura_detalhe')).rows[0].n
    assert.equal(count, 2)
    const latest = (await client.query('SELECT * FROM vw_mistura_actual')).rows[0]
    assert.equal(latest.MISTURA, '0000000253')
    assert.equal(latest.LOTE_FIACAO, '0000000141')
    assert.equal((await client.query('SELECT count(*)::int AS n FROM tb_mistura_import_history')).rows[0].n, 2)
    assert.equal((await client.query('SELECT "+b" FROM tb_mistura_detalhe LIMIT 1')).rows[0]['+b'], '8,10')
    // Real corporate file, only in this disposable schema and rolled back.
    if (process.env.MISTURA_IMPORT_SAMPLE) {
      const real = parseMisturaCsv(fs.readFileSync(process.env.MISTURA_IMPORT_SAMPLE))
      await persistMisturaDetails(client, real, source)
      const actual = (await client.query('SELECT * FROM vw_mistura_actual')).rows[0]
      assert.equal(BigInt(actual.MISTURA), real.groups.reduce((max, g) => BigInt(g.mistura) > max ? BigInt(g.mistura) : max, 253n))
      // Exercise the public import entry point and metadata without committing
      // anything: nested transactions become savepoints in the disposable schema.
      const scopedClient = { release() {}, async query(sql, params) {
        if (sql === 'BEGIN') return client.query('SAVEPOINT import_run')
        if (sql === 'COMMIT') return client.query('RELEASE SAVEPOINT import_run')
        if (sql === 'ROLLBACK') return client.query('ROLLBACK TO SAVEPOINT import_run')
        return client.query(sql, params)
      } }
      const scopedPool = { query: (sql, params) => client.query(sql, params), async connect() { return scopedClient } }
      const result = await importCSV(scopedPool, 'tb_mistura_detalhe', process.env.MISTURA_IMPORT_SAMPLE)
      assert.equal(result.rows, real.records.length)
      assert.equal(result.skipped, real.report.skipped)
      assert.equal(result.mode, 'mistura_snapshot')
      assert.equal(result.validation, undefined) // Must not trigger the unrelated NFE report.
      const metadata = (await client.query("SELECT * FROM tb_import_metadata WHERE table_name='tb_mistura_detalhe'")).rows[0]
      assert.equal(metadata.rows_imported, real.records.length)
      const status = (await getImportStatus(scopedPool, path.dirname(process.env.MISTURA_IMPORT_SAMPLE))).find(s => s.table === 'tb_mistura_detalhe')
      assert.equal(status.status, 'UP_TO_DATE')
      assert.equal(status.validation, null)
      assert.ok(status.import_note.includes('Vigente:'))
      const changedFile=path.join(os.tmpdir(),`mistura-schema-${process.pid}.csv`)
      try {
        const sourceRows=parse(real.content,{bom:true,relax_column_count:true,skip_empty_lines:true})
        const withExtra=sourceRows.map(r=>r.length===42?[...r,r[0]==='FILIAL'?'NUEVA':'valor']:r)
        fs.writeFileSync(changedFile,withExtra.map(csvLine).join('\n'))
        await assert.rejects(importCSV(scopedPool,'tb_mistura_detalhe',changedFile),/pendiente de autorización/)
        const approved=await approveMisturaSchema(scopedPool,changedFile)
        assert.equal(approved.approved,true)
        await importCSV(scopedPool,'tb_mistura_detalhe',changedFile)
        assert.equal((await client.query('SELECT "NUEVA" FROM tb_mistura_detalhe WHERE "NUEVA" IS NOT NULL LIMIT 1')).rows[0].NUEVA,'valor')
        const withoutOptional=withExtra.map(r=>r.length===43?r.filter((_,i)=>i!==MISTURA_COLUMNS.indexOf('CORTEZA')):r)
        fs.writeFileSync(changedFile,withoutOptional.map(csvLine).join('\n'))
        await assert.rejects(importCSV(scopedPool,'tb_mistura_detalhe',changedFile),/pendiente de autorización/)
        await approveMisturaSchema(scopedPool,changedFile)
        await importCSV(scopedPool,'tb_mistura_detalhe',changedFile)
        assert.equal((await client.query('SELECT count(*)::int AS n FROM tb_mistura_detalhe WHERE "CORTEZA" IS NOT NULL')).rows[0].n,0)
        const noLot=withoutOptional.map(r=>r.length===42?r.filter((_,i)=>i!==MISTURA_COLUMNS.indexOf('LOTE')):r)
        fs.writeFileSync(changedFile,noLot.map(csvLine).join('\n'))
        await assert.rejects(approveMisturaSchema(scopedPool,changedFile),/indispensables: LOTE/)
      } finally { if(fs.existsSync(changedFile))fs.unlinkSync(changedFile) }
    }
  } finally { await client.query('ROLLBACK'); client.release(); await pool.end() }
})
