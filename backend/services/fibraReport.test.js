import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReportEvidence, localReading, validateAiSections } from './fibraReport.js'
const item = (key, day, side = 'A', str = 28) => ({ key, kind: 'MIST', timestamp: Date.parse(`2026-10-${day}T12:00:00Z`), status: 'Ingreso registrado', label: key, side, values: { STR: { value: str, coverage: 1 }, UHML: { value: 27, coverage: 1 }, SF: { value: 12, coverage: 1 } }, components: [], issues: [] })
test('report scope anchors to data, separates sides and excludes incomplete HVI from charts', () => {
  const missing = item('missing', '16', 'B'); missing.values.STR.coverage = .5
  const evidence = buildReportEvidence({ items: [item('old', '01'), item('a1', '14'), item('a2', '15'), missing] })
  assert.equal(evidence.records.length, 3)
  assert.deepEqual(evidence.series[0].points.map(p => p.label), ['a1', 'a2'])
  assert.equal(evidence.series[1].points[0].values.STR, null)
  assert.ok(localReading(evidence)[1].body.includes('Lado A'))
})
test('AI evidence references must exist and output is constrained', () => {
  const evidence = buildReportEvidence({ items: [item('one', '16')] })
  const sections = Array.from({ length: 4 }, () => ({ title: 'Título', body: 'Texto', evidenceIds: ['F1'] }))
  assert.equal(validateAiSections(sections, evidence).length, 4)
  assert.throws(() => validateAiSections([{ ...sections[0], evidenceIds: ['inventado'] }, ...sections.slice(1)], evidence))
  assert.throws(() => validateAiSections(sections.slice(1), evidence))
})
test('empty data does not become a reassuring process assessment', () => {
  const evidence = buildReportEvidence({ items: [] })
  assert.equal(evidence.end, null)
  assert.equal(evidence.series.length, 0)
  assert.ok(localReading(evidence)[0].body.includes('no prueban estabilidad'))
})
