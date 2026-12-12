import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRevision, revisionOptions, revisionQueries, shiftDay } from '../../backend/services/telaresRevision.mjs'
import routerFactory from '../../backend/routes/telares-revision.mjs'

const options = revisionOptions({ end: '2026-11-30' })
const days = ['2026-11-28', '2026-11-29', '2026-11-30']
const previous = ['2026-11-01', '2026-11-02', '2026-11-03']
const p = (day, extra = {}) => ({ machine: '035074', day, article: 'ART1', trama: '9/1 OE', warp: 'U1', meters: 600, picks: 75, theoretical: 100, missing_efficiency: 0, partidas: ['0565701'], ...extra })
const q = (day, extra = {}) => ({ machine: '5074', day, quality: 'PRIMEIRA', meters: 180, code: '100', description: 'SEM DEFEITOS', ...extra })
const data = () => ({ production: [...days.map(d => p(d)), ...previous.map(d => p(d, { picks: 85 })), ...days.map(d => p(d, { machine: '035076', picks: 92 }))], quality: [...days.flatMap(d => [q(d), q(d, { quality: 'SEGUNDA', meters: 20, code: '309', description: 'FALTA DE FIO' })]), ...previous.map(d => q(d, { meters: 200 }))] })

test('calendar windows do not overlap and thresholds reject invalid or repeated inputs', () => {
  assert.equal(options.start, '2026-11-24'); assert.equal(options.baselineStart, '2026-10-27'); assert.equal(options.baselineEnd, '2026-11-23')
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28')
  for (const input of [{ end: '2026-02-30' }, { end: '2099-01-01' }, { minDays: 8 }, { minDays: 1.5 }, { minMeters: '' }, { secondLimit: [] }, { efficiencyTarget: 0 }]) assert.throws(() => revisionOptions(input))
})
test('maps quality 5074 to production 035074, scores deterioration and explains comparable conditions', () => {
  const { production, quality } = data(), report = buildRevision(production, quality, options), row = report.rows[0]
  assert.equal(row.id, '74'); assert.equal(row.priority, 'Alta'); assert.equal(row.current.efficiency, 75)
  assert.equal(row.baseline.efficiency, 85); assert.equal(row.efficiencyDelta, -10)
  assert.equal(row.current.reviewed, 600); assert.equal(row.current.secondPercent, 10); assert.equal(row.current.weavingSecondPercent, 10)
  assert.equal(row.peer.reference, 92); assert.equal(row.peer.peers, 1); assert.equal(row.peer.coverage, 100)
  assert.equal(row.qualityDelta, 10); assert.equal(row.daily.length, 35); assert.equal(row.daily[0].efficiency, null)
  assert.equal(row.score, 110); assert.equal(row.reasons.length, 6); assert.deepEqual(row.partidas, ['0565701'])
})
test('weights efficiency by theoretical points rather than averaging percentages or meters', () => {
  const report = buildRevision([p(days[0], { picks: 50, theoretical: 100 }), p(days[1], { picks: 900, theoretical: 1000 }), p(days[2], { picks: null, theoretical: null, missing_efficiency: 1 })], [], options)
  const row = report.rows[0]
  assert.equal(row.current.efficiency, 950 / 1100 * 100); assert.equal(row.current.efficiencyDays, 2)
  assert.equal(row.sufficientEfficiency, false); assert.equal(row.current.missingEfficiency, 1); assert.equal(row.score, 0)
})
test('does not use meters from incomplete records to satisfy the efficiency sample gate', () => {
  const row = buildRevision(days.map(day => p(day, { efficiency_meters: 75, missing_efficiency: 5 })), [], options).rows[0]
  assert.equal(row.current.meters, 1800); assert.equal(row.current.efficiencyMeters, 225)
  assert.equal(row.sufficientEfficiency, false); assert.equal(row.score, 0)
})
test('does not alert for second originating in another sector or an unknown code', () => {
  const quality = days.flatMap(d => [q(d), q(d, { quality: 'SEGUNDA', meters: 100, code: '221' }), q(d, { quality: 'SEGUNDA', meters: 20, code: '9999' })])
  const row = buildRevision(days.map(d => p(d, { picks: 90 })), quality, options).rows[0]
  assert.equal(row.current.weavingSecondPercent, 0); assert.equal(row.current.unknownSecondMeters, 60)
  assert.equal(row.priority, 'Sin alerta'); assert.equal(row.score, 0); assert.ok(row.current.secondPercent > 0)
})
test('requires independent sample sizes for efficiency and quality and preserves absent baseline', () => {
  const row = buildRevision(days.map(d => p(d, { picks: 90 })), [q(days[0], { quality: 'SEGUNDA', meters: 50, code: '309' })], options).rows[0]
  assert.equal(row.sufficientQuality, false); assert.equal(row.priority, 'Datos insuficientes'); assert.equal(row.score, 0)
  assert.equal(row.efficiencyDelta, null); assert.equal(row.qualityDelta, null)
})
test('accepts enough reviewed meters on one batch end date and respects the historical sector over the catalog', () => {
  const row = buildRevision(days.map(d => p(d, { picks: 90 })), [q(days[0], { quality: 'SEGUNDA', meters: 600, code: '309', source_sector: 'FIACAO' })], options).rows[0]
  assert.equal(row.sufficientQuality, true); assert.equal(row.current.qualityDays, 1)
  assert.equal(row.current.weavingSecondPercent, 0); assert.equal(row.priority, 'Sin alerta')
  assert.equal(row.defects[0].sector, 'HILANDERIA')
})
test('compares only other machines with identical nonempty article, trama and warp', () => {
  for (const change of [{ article: 'OTHER' }, { trama: 'OTHER' }, { warp: 'OTHER' }, { warp: '' }]) {
    const row = buildRevision([...days.map(d => p(d)), ...days.map(d => p(d, { machine: '035076', picks: 99, ...change }))], [], options).rows.find(r => r.id === '74')
    assert.equal(row.peer.reference, null); assert.equal(row.peer.coverage, 0)
  }
})
test('does not turn undated quality or unknown machines into a zero-quality result', () => {
  const report = buildRevision([p(days[0], { machine: '999999' })], [q(null, { meters: 120 }), q(days[0], { machine: '999999', meters: 70 })], options)
  assert.equal(report.warnings.undatedQualityMeters, 120); assert.equal(report.warnings.unmappedQuality, 70)
  assert.equal(report.warnings.unmappedProduction, 1); assert.equal(report.rows.length, 0)
})
test('quality-only looms can warn while production-only looms lack quality evidence', () => {
  const report = buildRevision(days.map(d => p(d, { picks: 90 })), days.map(d => q(d, { machine: '5076', quality: 'SEGUNDA', code: '309', meters: 200 })), options)
  assert.equal(report.rows.find(r => r.id === '76').priority, 'Media')
  assert.equal(report.rows.find(r => r.id === '74').current.secondPercent, null)
})
test('SQL keeps quality on weaving end date, limits review date, excludes retalhos and has no multiplying joins', () => {
  const queries = revisionQueries(options)
  assert.deepEqual(queries.production.values, ['2026-10-27', '2026-11-30'])
  assert.ok(queries.quality.text.includes('"DT FIM TEC"')); assert.ok(queries.quality.text.includes('reviewed_day<=$2::date'))
  assert.ok(queries.quality.text.includes("quality ILIKE 'SEGUNDA%'")); assert.ok(!queries.production.text.includes('JOIN'))
})
const response = () => ({ code: 200, status(value) { this.code = value; return this }, json(body) { this.body = body; return this }, set() { return this } })
function handler(pool) { return routerFactory(pool).stack.find(r => r.route?.path === '/').route.stack[0].handle }
test('route validates before connecting and uses a read-only consistent transaction', async () => {
  const calls = [], source = data(); let released = false
  const client = { query: async query => { calls.push(query); return { rows: typeof query === 'string' ? [] : query.text.includes('tb_produccion') ? source.production : source.quality } }, release() { released = true } }
  const pool = { connect: async () => client }, run = handler(pool), invalid = response()
  await run({ query: { minDays: '99' } }, invalid); assert.equal(invalid.code, 400); assert.equal(calls.length, 0)
  const good = response(); await run({ query: { end: options.end } }, good)
  assert.equal(good.code, 200); assert.equal(good.body.rows[0].id, '74'); assert.equal(released, true)
  assert.equal(calls[0], 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'); assert.equal(calls.at(-1), 'COMMIT')
})
test('route rolls back and releases on database failure without exposing internal errors', async () => {
  const calls = []; let released = false
  const client = { query: async query => { calls.push(query); if (typeof query !== 'string') throw new Error('DB unavailable'); return { rows: [] } }, release() { released = true } }
  const res = response(); await handler({ connect: async () => client })({ query: { end: options.end } }, res)
  assert.equal(res.code, 503); assert.equal(calls.at(-1), 'ROLLBACK'); assert.equal(released, true)
  assert.ok(!res.body.error.includes('DB unavailable'))
})
