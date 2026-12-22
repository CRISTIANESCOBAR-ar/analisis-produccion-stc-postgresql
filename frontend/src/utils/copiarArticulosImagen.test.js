// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { imagenArticulos } from './copiarArticulosImagen.js'

afterEach(() => vi.restoreAllMocks())

it('dibuja encabezados, filas y totales antes de generar el PNG', async () => {
  const ctx = { scale: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(), fillText: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
  const png = new Blob(['imagen'], { type: 'image/png' })
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(cb => cb(png))
  const filas = [['AI311103G5', '920', 'WARDEN II', 'ALG', '150', '100', '66,7', '8', '1 pieza sin puntuación']]
  const total = ['Total', '', '1 artículo', '', '150', '100', '66,7', '8', '1 pieza sin puntuación']
  expect(await imagenArticulos({ fecha: '19/12/2026', filas, total })).toBe(png)
  const textos = ctx.fillText.mock.calls.map(([texto]) => texto)
  expect(textos).toContain('Artículos revisados · 19/12/2026')
  expect(textos).toContain('WARDEN II')
  expect(textos).toContain('Total')
  expect(textos).toContain('1 pieza sin puntuación')
})
