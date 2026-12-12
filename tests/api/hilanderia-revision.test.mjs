import test from 'node:test'
import assert from 'node:assert/strict'
import express from '../../backend/node_modules/express/index.js'
import request from '../../backend/node_modules/supertest/index.js'
import router from '../../backend/routes/hilanderia-revision.mjs'
import { hilanderiaOptions, hilanderiaQueries, buildHilanderiaReport } from '../../backend/services/hilanderiaRevision.mjs'

const options = overrides => hilanderiaOptions({ end: '2026-12-10', ...overrides })
const trial = (day, value, extra = {}) => ({ day, maquina: '050408', lote: '142', titulo: '9', obs: '9/1Nec', cvm: value, samples: 10, testnr: day, ...extra })
const report = (source, rows, opts) => buildHilanderiaReport({ [source]: { rows } }, options(opts))

test('validates dates, windows and adjustable ranges', () => {
  const o = options()
  assert.equal(o.start, '2026-12-04'); assert.equal(o.baselineEnd, '2026-12-03'); assert.equal(o.baselineStart, '2026-11-06')
  for (const bad of [{ end: '2026-02-30' }, { minDays: 2.5 }, { changePercent: '' }, { limits: 'invalid' }, { limits: { nope: { max: 1 } } }, { limits: { cvm: { min: 20, max: 10 } } }]) assert.throws(() => options(bad))
  const q = hilanderiaQueries(o)
  assert.match(q.cardas.text, /BETWEEN \$1::date AND \$2::date/)
  assert.deepEqual(q.oe.values, ['2026-11-06', '2026-12-10'])
})
test('detects a single outlying assay even if the day average is normal', () => {
  const r = report('uster', [trial('2026-12-10', 15), trial('2026-12-10', 7)])
  const item = r.items[0]
  assert.equal(item.current, 11); assert.equal(item.score, 30)
  assert.equal(item.signals[0].type, 'Fuera de parámetro'); assert.equal(item.reference, null)
  assert.match(item.signals[0].text, /15 %/)
})
test('Flame and unclassified yarn never use the plain CVm threshold, including UI overrides', () => {
  for (const obs of ['FLAME', '']) {
    const item = report('uster', [trial('2026-12-10', 18, { obs })], { limits: { cvm: { max: 12 } } }).items[0]
    assert.equal(item.score, 0); assert.equal(item.rule.max, null)
  }
})
test('uses comparable history, distinguishes peak and trend and rejects other lots', () => {
  const history = ['2026-11-20', '2026-11-21', '2026-11-22'].map(d => trial(d, 8))
  const recent = [trial('2026-12-06', 9), trial('2026-12-08', 10), trial('2026-12-10', 11)]
  const item = report('uster', [...history, ...recent]).items[0]
  assert.equal(item.reference, 8)
  assert.deepEqual(item.signals.map(s => s.type), ['Desvío frente al histórico', 'Desvío puntual', 'Tendencia desfavorable'])
  const other = report('uster', [...history.map(r => ({ ...r, lote: '143' })), ...recent]).items[0]
  assert.equal(other.reference, null); assert.equal(other.signals.length, 0)
})
test('OE pairs cuts/kg and weights efficiency by time without inventing missing cuts', () => {
  const base = { day: '2026-12-10', maquina: '050408', lado: 'A', lote: '142', titulo: '9', obs: 'LISO', item: 'x' }
  const r = report('oe', [{ ...base, kg: 100, cuts: 50, efficiency: 80, hours: 2 }, { ...base, kg: 300, cuts: 30, efficiency: 90, hours: 6 }, { ...base, kg: 500, cuts: null, efficiency: 10, hours: null }])
  assert.equal(r.items.find(i => i.metric === 'cuts').current, 0.2)
  assert.equal(r.items.find(i => i.metric === 'efficiency').current, 87.5)
  assert.equal(r.items.find(i => i.metric === 'production').current, 900)
  assert.equal(r.items.find(i => i.metric === 'cuts').score, 30, 'individual elevated record still alerts')
})
test('cardas and manuares remain separated, preserving full identifiers and productive day', () => {
  const base = { epoch: Date.parse('2026-12-10T12:00:00-03:00') / 1000, maschnr: '7', nomcount: 0.12, lote: '142', testnr: '1', cvm: 3, samples: 5, title_count: 3, title_avg: 0.13 }
  const r = report('cardas', [{ ...base, source_prefix: 'C', machine_family: 'CARDA' }, { ...base, source_prefix: 'M', machine_family: 'MANUAR' }])
  assert.equal(r.sectors.find(s => s.sector === 'CARDAS').indicators, 2)
  assert.equal(r.sectors.find(s => s.sector === 'MANUARES').indicators, 2)
  assert.equal(r.items.find(i => i.sector === 'MANUARES').evidence[0], 'Ensayo M_1')
})
test('HVI uses configured acceptable envelope and kg weighting, with partial coverage visible', () => {
  const base = { TIPO_MOV: 'MIST', MISTURA: '1', SEQ: '1', DT_ENTRADA_PROD: '10/12/2026', HR_ENTRADA_PROD: '12:00', LADO: 'A', TURNO_ENT_PROD: 'A', LOTE_FIAC: '142' }
  const r = buildHilanderiaReport({ hvi: { rows: [{ ...base, PESO: '100', STR: '24', MIC: '4' }, { ...base, PESO: '300', STR: '28' }] }, hviRules: { rows: [{ codigo: 'STR', optimo_min: '30', aceptable_min: '25', aceptable_max: '29.9', unidad: 'g/tex' }, { codigo: 'MIC', optimo_min: '3.7', optimo_max: '4.2', aceptable_min: '3.5', aceptable_max: '4.8' }] } }, options())
  const str = r.items.find(i => i.metric === 'STR')
  assert.equal(str.current, 27); assert.equal(str.rule.min, 25)
  assert.equal(str.rule.max, null, 'optimal STR has no upper bound; high strength is not a defect')
  assert.ok(r.items.find(i => i.metric === 'MIC').issues.some(x => x.includes('cobertura parcial')))
})
test('missing source is explicit, not a normal indicator', () => {
  const r = buildHilanderiaReport({ uster: { error: true, rows: [] } }, options())
  assert.equal(r.items.length, 0); assert.match(r.warnings[0], /No se pudo consultar uster/)
  assert.equal(r.sectors.find(s => s.sector === 'MANUARES').indicators, 0)
})
test('OE cut alert uses the existing two-decimal 0.39 boundary; a null limit disables it', () => {
  const row = { day: '2026-12-10', maquina: '050408', lado: 'A', lote: '142', titulo: '9', kg: 1000, cuts: 385 }
  assert.equal(report('oe', [row]).items.find(i => i.metric === 'cuts').score, 30)
  assert.equal(report('oe', [{ ...row, cuts: 384 }]).items.find(i => i.metric === 'cuts').score, 0)
  assert.equal(report('oe', [row], { limits: { cuts: { max: null } } }).items.find(i => i.metric === 'cuts').score, 0)
})
test('route rejects invalid options before connecting and preserves partial failures with savepoints', async () => {
  let connected = 0, released = false; const calls = []
  const client = { query: async q => { calls.push(typeof q === 'string' ? q : q.text); if (q.text?.includes('vw_uster_ensayos')) throw new Error('source unavailable'); return { rows: [] } }, release: () => { released = true } }
  const app = express(); app.use('/report', router({ connect: async () => { connected++; return client } }))
  assert.equal((await request(app).get('/report?minDays=99')).status, 400); assert.equal(connected, 0)
  const result = await request(app).get('/report?end=2026-12-10')
  assert.equal(result.status, 200); assert.ok(result.body.warnings.some(w => w.includes('uster')))
  assert.ok(calls.includes('ROLLBACK TO SAVEPOINT source_query')); assert.ok(calls.includes('COMMIT')); assert.equal(released, true)
})
