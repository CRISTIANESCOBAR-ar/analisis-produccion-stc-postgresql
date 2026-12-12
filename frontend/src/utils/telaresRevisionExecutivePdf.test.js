import { expect, it } from 'vitest'
import { createTelaresExecutivePdf, selectExecutiveRows, executiveReason, executiveAction } from './telaresRevisionExecutivePdf.js'
import { buildRevision, revisionOptions } from '../../../backend/services/telaresRevision.mjs'

function source(count = 8) {
  const options = revisionOptions({ end: '2026-11-30' }), days = ['2026-11-28', '2026-11-29', '2026-11-30']
  const base = buildRevision(days.map(day => ({ machine: '035074', day, meters: 600, picks: 70, theoretical: 100, partidas: ['P1'] })), days.map(day => ({ machine: '5074', day, quality: 'SEGUNDA', meters: 200, code: '309', description: 'FALTA DE FIO' })), options)
  return { ...base, rows: Array.from({ length: count }, (_, i) => ({ ...base.rows[0], id: String(i + 1), label: `Telar ${i + 1}`, score: 80 - i, impactMeters: 100 - i })) }
}
it('selects at most five positive-score candidates using score, impact and numeric identity without mutating input', () => {
  const report = source(), before = JSON.stringify(report)
  report.rows.reverse()
  expect(selectExecutiveRows(report).map(row => row.id)).toEqual(['1', '2', '3', '4', '5'])
  report.rows.reverse(); expect(JSON.stringify(report)).toBe(before)
  report.rows[0].score = 0; expect(selectExecutiveRows(report).some(row => row.id === '1')).toBe(false)
  report.rows[1].score = 99; report.rows[2].score = 99; report.rows[2].impactMeters = 1000
  expect(selectExecutiveRows(report).slice(0, 2).map(row => row.id)).toEqual(['3', '2'])
})
it('keeps executive candidates inside the screen filter and identifies insufficient evidence', () => {
  const report = source(2)
  report.rows[1].sufficientQuality = false
  expect(selectExecutiveRows(report, 'insufficient').map(row => row.id)).toEqual(['2'])
  const reason = executiveReason(report.rows[1], report.options)
  expect(reason).toContain('Baja eficiencia persistente'); expect(reason).not.toContain('Segunda de tejeduría elevada')
})
it.each([[1, 2], [3, 2], [5, 3], [80, 3]])('bounds a report of %i candidates to %i pages and includes only the top five', async (count, expectedPages) => {
  const report = source(count), before = JSON.stringify(report)
  const result = await createTelaresExecutivePdf(report)
  expect(result.doc.getNumberOfPages()).toBe(expectedPages)
  expect(result.rowCount).toBe(Math.min(count, 5)); expect(result.doc.output().startsWith('%PDF-')).toBe(true)
  expect(result.filename).toBe('Telares_prioridades_ejecutivo_2026-11-30_all.pdf')
  const commands = result.doc.internal.pages.flat().join('\n')
  expect(commands).toContain('Telar 1'); expect(commands).not.toContain('Telar 6')
  expect(JSON.stringify(report)).toBe(before)
})
it('bounds long descriptions and many reasons without expanding beyond three pages', async () => {
  const report = source(8)
  report.rows.forEach(row => { row.defects = [{ code: '309', description: 'DEFECTO '.repeat(200), sector: 'TEJEDURIA', meters: 20 }]; row.reasons = Array(100).fill('Motivo muy largo') })
  const result = await createTelaresExecutivePdf(report)
  expect(result.doc.getNumberOfPages()).toBe(3)
  expect(result.doc.internal.pages.flat().join('\n')).toContain('...')
})
it('does not fill the list with healthy looms when there are no recommended candidates', async () => {
  const report = source(); report.rows.forEach(row => { row.score = 0 })
  expect(selectExecutiveRows(report)).toEqual([])
  await expect(createTelaresExecutivePdf(report)).rejects.toThrow('No hay telares con recomendación')
})
it('recommends production review for an efficiency problem even when some second-quality defects exist below the limit', () => {
  const report = source(1), row = report.rows[0]
  row.current.weavingSecondPercent = 2; row.qualityDelta = 1
  expect(executiveAction(row, report.options)).toContain('Revisar paradas')
  row.current.weavingSecondPercent = 5
  expect(executiveAction(row, report.options)).toContain('Verificar 309')
})
