// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { createRevisoresPdf } from './revisoresPdf.js'
import { createRevisorShiftChart } from './revisorShiftChart.js'

vi.mock('./revisorShiftChart.js', () => ({ createRevisorShiftChart: vi.fn(() => ({ destroy: vi.fn() })) }))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADklEQVR4nGP4DwUMMAYAj4IP8TylVlEAAAAASUVORK5CYII='
const revisores = ['ANA', 'BRUNO', 'CARLA'].map(Revisor => ({ Revisor, Mts_Total: 254, Calidad_Perc: 98.2, Pts_100m2: 3, Rollos_1era: 2, Rollos_Sin_Pts: 1, Perc_Sin_Pts: 50 }))
const pieces = [
  { Hora: '0610', Metragem: 127, Qualidade: 'PRIMEIRA', Pontuacao: 1 },
  { Hora: '1359', Metragem: 127, Qualidade: 'PRIMEIRA', Pontuacao: 1 }
]
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks() })

it('creates exactly one landscape A4 page for every reviewer, including reviewers with no rolls', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(png)
  const before = JSON.stringify(revisores)
  const getPiezas = vi.fn(async (fecha, name) => name === 'CARLA' ? [] : pieces)
  const onProgress = vi.fn()
  const doc = await createRevisoresPdf({ fecha: '2026-12-10', revisores, getPiezas, onProgress })
  expect(doc.getNumberOfPages()).toBe(3)
  for (let page = 1; page <= 3; page++) {
    doc.setPage(page)
    expect(doc.internal.pageSize.getWidth()).toBeCloseTo(297, 1)
    expect(doc.internal.pageSize.getHeight()).toBeCloseTo(210, 1)
  }
  expect(getPiezas.mock.calls).toEqual(revisores.map(r => ['2026-12-10', r.Revisor]))
  expect(onProgress.mock.calls.at(-1)[0]).toEqual({ current: 3, total: 3, revisor: 'CARLA' })
  expect(createRevisorShiftChart).toHaveBeenCalledTimes(2)
  const config = createRevisorShiftChart.mock.calls[0][0]
  expect(config.exportMode).toBe(true)
  expect(config.hourMode).toBeUndefined()
  expect(config.start).toBe(360)
  expect(config.end).toBeGreaterThanOrEqual(840)
  expect(config.piezas).toHaveLength(2)
  for (const result of createRevisorShiftChart.mock.results) expect(result.value.destroy).toHaveBeenCalledOnce()
  const content = doc.internal.pages.flat().join('\n')
  for (const revisor of revisores) expect(content).toContain(revisor.Revisor)
  expect(content).toContain('Sin rollos con horario')
  expect(JSON.stringify(revisores)).toBe(before)
})

it('stops with the reviewer name on a failed fetch rather than delivering a partial PDF', async () => {
  await expect(createRevisoresPdf({ fecha: '2026-12-10', revisores, getPiezas: async () => { throw new Error('HTTP 500') } }))
    .rejects.toThrow('No se pudo cargar el detalle de ANA: HTTP 500')
  expect(createRevisorShiftChart).not.toHaveBeenCalled()
})

it('releases the chart if embedding the image fails and honors cancellation', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(() => { throw new Error('PNG fallido') })
  await expect(createRevisoresPdf({ fecha: '2026-12-10', revisores, getPiezas: async () => pieces })).rejects.toThrow('PNG fallido')
  expect(createRevisorShiftChart.mock.results[0].value.destroy).toHaveBeenCalledOnce()
  const getPiezas = vi.fn()
  await expect(createRevisoresPdf({ fecha: '2026-12-10', revisores, getPiezas, isCancelled: () => true })).rejects.toThrow('cancelada')
  expect(getPiezas).not.toHaveBeenCalled()
  await expect(createRevisoresPdf({ fecha: '2026-12-10', revisores: [], getPiezas })).rejects.toThrow('No hay revisores')
})
