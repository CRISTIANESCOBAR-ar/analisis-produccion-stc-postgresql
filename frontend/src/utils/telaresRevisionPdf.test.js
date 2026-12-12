import { expect, it } from 'vitest'
import { createTelaresRevisionPdf, selectRevisionRows } from './telaresRevisionPdf.js'
import { buildRevision, revisionOptions } from '../../../backend/services/telaresRevision.mjs'

function report() {
  const days = ['2026-11-28', '2026-11-29', '2026-11-30']
  return buildRevision(days.flatMap(day => [{ machine: '035074', day, meters: 600, picks: 70, theoretical: 100, partidas: ['P1'] }, { machine: '035076', day, meters: 600, picks: 90, theoretical: 100, partidas: ['P2'] }]), days.map(day => ({ machine: '5074', day, quality: 'SEGUNDA', meters: 200, code: '309', description: 'FALTA DE FIO' })), revisionOptions({ end: '2026-11-30' }))
}
it('exports precisely the same filter and preserves its ranking order', () => {
  const source = report()
  expect(selectRevisionRows(source, 'high').map(row => row.id)).toEqual(['74'])
  expect(selectRevisionRows(source, 'insufficient').map(row => row.id)).toEqual(['76'])
  expect(() => selectRevisionRows(source, 'bad')).toThrow()
})
it('creates an actual multipage PDF with applied dates, reasons, sample caveats and missing-data labels', async () => {
  const source = report(), before = JSON.stringify(source)
  const result = await createTelaresRevisionPdf(source, { filter: 'high' })
  expect(result.filename).toBe('Telares_a_revisar_2026-11-30_high.pdf')
  expect(result.rowCount).toBe(1); expect(result.doc.getNumberOfPages()).toBe(2)
  expect(result.doc.output().startsWith('%PDF-')).toBe(true)
  const commands = result.doc.internal.pages.flat().join('\n')
  expect(commands).toContain('Telar 74'); expect(commands).not.toContain('Telar 76')
  expect(commands).toContain('Sin referencia'); expect(commands).toContain('P1')
  expect(JSON.stringify(source)).toBe(before)
})
it('refuses empty output instead of downloading a blank report', async () => {
  await expect(createTelaresRevisionPdf({ options: {}, rows: [] })).rejects.toThrow('No hay telares')
})
