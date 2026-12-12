import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parse } from 'csv-parse/sync'
import { buildFibraOverview, productionTime } from './fibraOverview.js'

const sample = parse(fs.readFileSync(new URL('../../docs/Calidad_Fibra_Modelo.txt', import.meta.url), 'utf8'), { columns: true, delimiter: '\t', skip_empty_lines: true })
test('extract: purchase totals and loads ordered by production rather than mixture number', () => {
  const items = buildFibraOverview(sample).items
  assert.equal(items.length, 6)
  const purchase = items.find(i => i.label.includes('SNAIDER'))
  assert.equal(purchase.bales, 144)
  assert.ok(Math.abs(purchase.kg - 29223.99) < 0.001)
  const loads = items.filter(i => i.kind === 'MIST')
  assert.deepEqual(loads.map(i => i.label), ['252 / 3', '251 / 21', '252 / 2'])
  assert.equal(loads[0].previous.label, '251 / 21')
  assert.ok(Math.abs(loads[0].values.STR.value - 27.808) < 0.001)
})
test('missing HVI has its own denominator; missing weights remain visible', () => {
  const base = { TIPO_MOV: 'NFE', PRODUTOR: 'X', NF: '1', PESO: '100,00' }
  const item = buildFibraOverview([{ ...base, STR: '30,00' }, { ...base, STR: '' }, { ...base, PESO: '', STR: '99,00' }]).items[0]
  assert.equal(item.values.STR.value, 30)
  assert.equal(item.values.STR.coverage, 0.5)
  assert.equal(item.values.SCI.value, null)
  assert.ok(item.issues.some(i => i.includes('peso válido')))
})
test('signatures ignore row order, reflect corrections and preserve duplicate multiplicity', () => {
  const initial = buildFibraOverview(sample).items
  const reordered = buildFibraOverview([...sample].reverse()).items
  assert.deepEqual(initial.map(i => i.version), reordered.map(i => i.version))
  const row = sample.find(i => i.TIPO_MOV === 'NFE')
  const signature = rows => buildFibraOverview(rows).items[0].version
  assert.notEqual(signature([row]), signature([row, row]))
  assert.notEqual(signature([row]), signature([{ ...row, STR: '31,00' }]))
})
test('entry missing, partial, conflicting, future and invalid dates are differentiated', () => {
  const base = { TIPO_MOV: 'MIST', MISTURA: '1', SEQ: '01', PESO: '100,00' }
  const entry = { ...base, DT_ENTRADA_PROD: '20/10/2026', HR_ENTRADA_PROD: '07:40', TURNO_ENT_PROD: 'A', LADO: 'B' }
  const status = rows => buildFibraOverview(rows, Date.parse('2026-10-17T12:00:00Z')).items[0].status
  assert.equal(status([base]), 'Sin entrada registrada')
  assert.equal(status([{ ...base, DT_ENTRADA_PROD: '16/10/2026' }]), 'Entrada incompleta')
  assert.equal(status([entry]), 'Entrada programada')
  assert.equal(status([entry, { ...entry, LADO: 'A' }]), 'Datos de entrada contradictorios')
  assert.equal(productionTime('31/02/2026', '07:00'), null)
  assert.equal(productionTime('16/10/2026', ':'), null)
})
