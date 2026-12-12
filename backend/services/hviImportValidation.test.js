import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseHviNumber, validateHviRecords } from './hviImportValidation.js'
import { importCSV } from '../import-manager.js'
import { formatHviImportReport, selectHviNfeRows, defaultHviPeriod, hviDateKey, createHviPdf } from '../../frontend/src/utils/hviImportReport.js'

const rules = JSON.parse(fs.readFileSync(new URL('../config/hvi-validation.json', import.meta.url)))
const row = {
  ITEM: '523044', ID: '135233', LOTE: '205/1', PRODUTOR: 'LANGELLOTTI',
  TIPO_MOV: 'MIST', LOTE_FIAC: '54', MISTURA: '54', SEQ: '01',
  DATA_MOVIMENTO: '16/10/2026', TIPO: '13,30',
  QTDE: '8,00', PESO: '1.551,68', PESO_MEDIO: '193,96',
  SCI: '110,00', MST: '7,50', MIC: '4,50', MAT: '0,87', UHML: '28,00',
  UI: '80,00', SF: '10,00', STR: '28,00', ELG: '6,00', RD: '68,00',
  PLUS_B: '8,00', TrCNT: '40,00', TrAR: '0,70', TRID: '5,00'
}

test('números regionales: miles, vacíos, cero y formato ambiguo', () => {
  assert.equal(parseHviNumber('1.551,68'), 1551.68)
  assert.equal(parseHviNumber('0,00'), 0)
  assert.equal(parseHviNumber(''), null)
  assert.ok(Number.isNaN(parseHviNumber('0.87')))
  assert.ok(Number.isNaN(parseHviNumber('abc')))
  assert.equal(validateHviRecords([row], rules).issueCount, 0)
})

test('agrupa secuencias sin corregir 94 y detecta varias variables y pesos', () => {
  const rows = ['01', '02'].map(SEQ => ({ ...row, SEQ, PLUS_B: '94,00', MAT: '0,08', PESO: '99,00' }))
  const report = validateHviRecords(rows, rules)
  assert.equal(report.issueCount, 3)
  assert.equal(report.affectedRows, 2)
  const issue = report.issues.find(i => i.variable === 'PLUS_B')
  assert.equal(issue.value, '94,00')
  assert.equal(issue.movements, 2)
  assert.deepEqual(issue.sequences, ['01', '02'])
  assert.equal(rows[0].PLUS_B, '94,00')
  const text = formatHviImportReport(report)
  assert.match(text, /Cop|Revisión/)
  assert.ok(text.length < 1000)
  assert.doesNotMatch(text, /Filas CSV|Movimientos afectados/)
})

test('distingue persistencia y ausencia sin afirmar que se corrigió', () => {
  const previous = validateHviRecords([{ ...row, PLUS_B: '94,00' }], rules)
  const current = validateHviRecords([{ ...row, PLUS_B: '94,00', MAT: '0,08' }], rules, previous)
  assert.equal(current.persistentCount, 1)
  assert.equal(current.newCount, 1)
  const clean = validateHviRecords([row], rules, current)
  assert.equal(clean.resolvedCount, 2)
  assert.match(clean.resolutionNote, /no demuestra corrección/)
})

test('PDF NFE: una fila completa con varias celdas observadas, sin repetir MIST', () => {
  const report = validateHviRecords([
    { ...row, TIPO_MOV: 'NFE', PLUS_B: '94,00', MIC: '7,10', MAT: '1,30' },
    { ...row, TIPO_MOV: 'MIST', PLUS_B: '94,00' }
  ], rules)
  assert.equal(report.nfeRows.length, 1)
  assert.equal(report.checkedNfeRows, 1)
  assert.equal(report.nfeRows[0].values.TIPO, '13,30')
  assert.equal(report.nfeRows[0].values.PLUS_B, '94,00')
  assert.equal(report.nfeRows[0].observations.PLUS_B.severity, 'high')
  assert.equal(report.nfeRows[0].observations.MIC.severity, 'low')
  assert.equal(report.nfeRows[0].observations.MAT.severity, 'medium')
})

test('NFE: fechas reales descendentes, límites inclusivos y sin fecha al final del historial', () => {
  const report = validateHviRecords(['31/12/2025', '01/01/2026', '16/10/2026', '31/02/2026', ''].map((DATA_MOVIMENTO, i) => ({ ...row, ID: String(i), TIPO_MOV: 'NFE', PLUS_B: '94,00', DATA_MOVIMENTO })), rules)
  assert.deepEqual(selectHviNfeRows(report).map(r => r.values.ID), ['2', '1', '0', '3', '4'])
  assert.deepEqual(selectHviNfeRows(report, { from: '2026-01-01', to: '2026-10-16' }).map(r => r.values.ID), ['2', '1'])
  assert.throws(() => selectHviNfeRows(report, { from: '2026-10-16', to: '2026-01-01' }), /Desde/)
  assert.equal(hviDateKey('29/02/2024'), '2024-02-29')
  assert.equal(hviDateKey('29/02/2025'), null)
  assert.deepEqual(defaultHviPeriod({ checkedAt: '2026-10-16T12:00:00Z' }), { from: '2026-07-19', to: '2026-10-16' })
  assert.throws(() => selectHviNfeRows({}), /Vuelve a importar/)
})

test('PDF paginado y resumen breve aun con cientos de NFE', async () => {
  const report = validateHviRecords(Array.from({ length: 180 }, (_, i) => ({ ...row, ID: String(i), TIPO_MOV: 'NFE', PLUS_B: '94,00' })), rules)
  const doc = await createHviPdf(report)
  assert.ok(doc.getNumberOfPages() > 1)
  const text = formatHviImportReport(report)
  assert.ok(text.length < 1000)
  assert.match(text, /180 registros NFE/)
  assert.doesNotMatch(text, /Filas CSV/)
})

test('ausencias MIST e identificadores, y rangos inclusivos', () => {
  const report = validateHviRecords([{ ...row, PLUS_B: '', SEQ: '', QTDE: '0,00', MAT: '0,50' }], rules)
  assert.deepEqual(report.issues.map(i => i.variable).sort(), ['PLUS_B', 'QTDE', 'SEQ'])
})

function mockPool() {
  const calls = []
  const client = { query: async (sql, values) => {
    calls.push({ sql, values })
    if (sql.includes('information_schema.columns')) return { rows: Object.keys(row).map(column_name => ({ column_name })) }
    return { rows: [] }
  }, release() {} }
  return { calls, query: client.query, connect: async () => client }
}

test('integración: CSV mal formado, vacío o sin columnas no trunca', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hvi-validation-'))
  try {
    for (const content of ['ID,LOTE\n1,2,3', Object.keys(row).join(',') + '\n', 'ID,LOTE\n1,2']) {
      const file = path.join(dir, 'fibra.csv'); fs.writeFileSync(file, content)
      const pool = mockPool()
      await assert.rejects(importCSV(pool, 'tb_calidad_fibra', file))
      assert.ok(!pool.calls.some(c => c.sql.includes('TRUNCATE')))
      assert.ok(pool.calls.some(c => c.sql === 'ROLLBACK'))
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
})

test('integración: importa valor original y guarda reporte antes de commit', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hvi-validation-'))
  const prior = process.env.IMPORT_COPY_ENABLED
  process.env.IMPORT_COPY_ENABLED = 'false'
  try {
    const file = path.join(dir, 'fibra.csv')
    fs.writeFileSync(file, Object.keys(row).join(',') + '\n' + Object.values({ ...row, PLUS_B: '94,00' }).map(v => `"${v}"`).join(','))
    const pool = mockPool()
    const result = await importCSV(pool, 'tb_calidad_fibra', file)
    assert.equal(result.validation.issueCount, 1)
    const insert = pool.calls.find(c => c.sql.startsWith('INSERT INTO tb_calidad_fibra'))
    assert.ok(insert.values.includes('94,00'))
    const history = pool.calls.findIndex(c => c.sql.includes('INSERT INTO tb_hvi_import_validation'))
    assert.ok(history > 0 && history < pool.calls.findIndex(c => c.sql === 'COMMIT'))
  } finally {
    if (prior === undefined) delete process.env.IMPORT_COPY_ENABLED
    else process.env.IMPORT_COPY_ENABLED = prior
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('integración: alias +b conserva el valor también en fallback INSERT', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hvi-validation-'))
  const prior = process.env.IMPORT_COPY_ENABLED
  process.env.IMPORT_COPY_ENABLED = 'false'
  try {
    const file = path.join(dir, 'fibra.csv')
    fs.writeFileSync(file, Object.keys(row).map(k => k === 'PLUS_B' ? '+b' : k).join(',') + '\n' + Object.values({ ...row, PLUS_B: '94,00' }).map(v => `"${v}"`).join(','))
    const pool = mockPool()
    const result = await importCSV(pool, 'tb_calidad_fibra', file)
    assert.equal(result.validation.issues[0].variable, 'PLUS_B')
    assert.ok(pool.calls.find(c => c.sql.startsWith('INSERT INTO tb_calidad_fibra')).values.includes('94,00'))
  } finally {
    if (prior === undefined) delete process.env.IMPORT_COPY_ENABLED
    else process.env.IMPORT_COPY_ENABLED = prior
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
