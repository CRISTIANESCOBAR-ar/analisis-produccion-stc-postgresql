import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { validateTecelagemCsv, previousProductionDay, readTecelagemRules } from './tecelagemImportValidation.js'
import { importCSV, importAll, importForceAll, importSpecificTables } from '../import-manager.js'

const rules = { timeZone: 'America/Argentina/Buenos_Aires', turnMinutes: { A: 480, B: 480, C: 480 }, toleranceMinutes: 0.01,
  roster: [{ filial: '05', prefix: '035', first: 1, last: 2, digits: 3 }] }
const now = new Date('2026-12-10T13:00:00Z')
const header = 'FILIAL,DT_BASE_PRODUCAO,SELETOR,MAQUINA,TURNO,TEMPO LEIT MIN'
const row = (machine, turn, value = 480, date = '09/12/2026') => `05,${date},TECELAGEM,${machine},${turn},${value}`
const complete = ['035001', '035002'].flatMap(m => ['A', 'B', 'C'].map(t => row(m, t)))
const validate = rows => validateTecelagemCsv([header, ...rows].join('\n'), rules, now)

test('complete day and split batches pass, regardless of other sectors/dates', () => {
  const rows = complete.filter(s => s !== row('035001', 'B'))
  rows.push(row('035001', 'B', 345), row('035001', 'B', 135), row('035001', 'A', 500, '08/12/2026'), '05,09/12/2026,INDIGO,025001,A,10')
  assert.equal(validate(rows).ready, true)
  assert.equal(validate(rows).completeMachines, 2)
})

test('reports absent machines, absent turns and deficits with identifiers', () => {
  const report = validate([row('035001', 'A'), row('035001', 'B', 300)])
  assert.equal(report.ready, false)
  assert.deepEqual(report.issues.find(i => i.status === 'INCOMPLETE'), { filial: '05', machine: '035001', turn: 'B', expectedMinutes: 480, receivedMinutes: 300, missingMinutes: 180, dailyMinutes: 780, status: 'INCOMPLETE' })
  assert.ok(report.issues.some(i => i.machine === '035001' && i.turn === 'C' && i.status === 'TURN_ABSENT'))
  assert.equal(report.issues.filter(i => i.status === 'MACHINE_ABSENT').length, 3)
})

test('daily 1440 cannot hide a deficient turn compensated by excess in another', () => {
  const report = validate([row('035001', 'A', 960), row('035001', 'B', 0), row('035001', 'C'), ...complete.filter(s => s.includes('035002'))])
  assert.equal(report.ready, false)
  assert.deepEqual(report.issues.map(i => i.status), ['EXCESS', 'INCOMPLETE'])
})

test('duplicates causing excess, invalid numbers, unknown machines and missing target day fail closed', () => {
  for (const rows of [[...complete, complete[0]], [...complete, row('035001', 'A', 'abc')], [...complete, row('035003', 'A')], complete.map(s => s.replace('09/12/2026', '08/12/2026'))]) assert.equal(validate(rows).ready, false)
  for (const value of ['', '-1', 'NaN', 'Infinity']) assert.equal(validate([row('035001', 'A', value)]).ready, false)
  assert.equal(validate([row('035001', 'D')]).ready, false)
  assert.equal(validate([row('035001', 'A', 480, '31/02/2026')]).ready, false)
  assert.equal(validateTecelagemCsv('FILIAL\n05', rules, now).ready, false)
  assert.equal(validateTecelagemCsv(header + '\n"broken', rules, now).ready, false)
})

test('calendar cutoff uses Buenos Aires, including month/year boundaries', () => {
  assert.equal(previousProductionDay(new Date('2027-01-01T02:00:00Z'), rules.timeZone), '2026-12-30')
  assert.equal(previousProductionDay(new Date('2027-01-01T03:00:00Z'), rules.timeZone), '2026-12-31')
  assert.equal(previousProductionDay(new Date('2026-03-01T12:00:00Z'), rules.timeZone), '2026-02-28')
})

test('direct and bulk imports reject before deleting or loading production; force cannot bypass', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stc-tecelagem-test-'))
  const file = path.join(folder, 'rptProducaoMaquina.csv')
  fs.writeFileSync(file, [header, row('035001', 'A', 10)].join('\n'))
  const statements = []
  let connects = 0
  const query = async sql => { statements.push(sql); return { rows: [] } }
  const pool = { query, connect: async () => { connects++; return { query, release() {} } } }
  const log = console.error
  console.error = () => {}
  try {
    await assert.rejects(importCSV(pool, 'tb_PRODUCCION', file), e => e.status === 422 && e.productionValidation.ready === false)
    const before = connects
    for (const run of [() => importAll(pool, folder), () => importForceAll(pool, folder), () => importSpecificTables(pool, ['tb_PRODUCCION'], folder)]) {
      await assert.rejects(run(), e => e.status === 422 && Boolean(e.productionValidation.issues.length))
    }
    assert.equal(connects, before)
    assert.ok(!statements.some(sql => /DELETE FROM|TRUNCATE|COPY |INSERT INTO tb_produccion/i.test(sql)))
    assert.ok(statements.includes('ROLLBACK'))
  } finally {
    console.error = log
    fs.rmSync(folder, { recursive: true, force: true })
  }
})

test('successful import uses validated bytes even if the shared CSV changes before insertion', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'stc-tecelagem-snapshot-'))
  const file = path.join(folder, 'rptProducaoMaquina.csv')
  const day = previousProductionDay(new Date(), rules.timeZone)
  const productionRules = readTecelagemRules()
  const rows = productionRules.roster.flatMap(range => Array.from({ length: range.last - range.first + 1 }, (_, i) => {
    const machine = range.prefix + String(i + range.first).padStart(range.digits, '0')
    return Object.entries(productionRules.turnMinutes).map(([turn, value]) => `${range.filial},${day},TECELAGEM,${machine},${turn},${value}`)
  }).flat())
  fs.writeFileSync(file, [header, ...rows].join('\n'))
  const originalMtime = fs.statSync(file).mtime.getTime()
  const inserts = [], statements = []
  const query = async (sql, params) => {
    statements.push(sql)
    if (sql.includes('information_schema.columns')) {
      if (sql.includes('lower(column_name)')) return { rows: [{ column_name: 'DT_BASE_PRODUCAO', data_type: 'text' }] }
      return { rows: header.split(',').map(column_name => ({ column_name })) }
    }
    if (sql.startsWith('DELETE FROM tb_produccion')) fs.writeFileSync(file, header + '\n' + row('035001', 'A', 1))
    if (sql.startsWith('INSERT INTO tb_produccion ')) inserts.push(params)
    return { rows: [], rowCount: 0 }
  }
  const pool = { query, connect: async () => ({ query, release() {} }) }
  const oldCopy = process.env.IMPORT_COPY_ENABLED
  process.env.IMPORT_COPY_ENABLED = 'false'
  try {
    const result = await importCSV(pool, 'tb_PRODUCCION', file)
    assert.equal(result.success, true)
    assert.equal(result.productionValidation.ready, true)
    assert.equal(inserts.length, rows.length)
    assert.ok(inserts.every(values => values[5] === '480'))
    assert.equal(result.file_mtime.getTime(), originalMtime)
    assert.equal(result.validation, null)
    assert.ok(!statements.some(sql => sql.startsWith('INSERT INTO tb_hvi_import_validation')))
    assert.ok(statements.includes('COMMIT'))
  } finally {
    if (oldCopy === undefined) delete process.env.IMPORT_COPY_ENABLED
    else process.env.IMPORT_COPY_ENABLED = oldCopy
    fs.rmSync(folder, { recursive: true, force: true })
  }
})
