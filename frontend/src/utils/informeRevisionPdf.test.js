// @vitest-environment jsdom
import { expect, it, vi } from 'vitest'
vi.mock('./hilanderiaPdfAssets.js', async () => {
  const { readFileSync } = await import('node:fs')
  const read = path => readFileSync(new URL('../../public/' + path, import.meta.url)).toString('base64')
  return { loadHilanderiaPdfAssets: () => ({ regular: read('fonts/ubuntu/Ubuntu-Regular.ttf'), bold: read('fonts/ubuntu/Ubuntu-Bold.ttf'), logo: 'data:image/jpeg;base64,' + read('LogoSantana.jpg') }) }
})
import { crearFichaTecnicaRevision, crearInformeDiarioRevision, crearInformeGerencialRevision, incidenciasCsv } from './informeRevisionPdf.js'

const reviewer = { Revisor: 'Ana', Mts_Total: 1000, puntos: 3, area: 100, repro: 0, partidas: 1, Rollos_1era: 5, Rollos_Sin_Pts: 2 }
const ranking = ['mes', 'dia'].map(periodo => ({ ...reviewer, periodo }))
const registros = Array.from({ length: 24 }, (_, i) => ({ partida: '0564207', etiqueta: String(i), codigo: '340', defecto: 'TRAMA MOLE', metros: 40, requiereMuestras: true }))

it('genera dos páginas y mantiene el detalle completo en CSV', async () => {
  const pdf = await crearInformeDiarioRevision({ fecha: '2026-10-19', ranking, incidencias: registros })
  expect(pdf.getNumberOfPages()).toBe(2)
  expect(incidenciasCsv(registros).split('\r\n')).toHaveLength(25)
  expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(297, 1)
})

it('no interpreta fórmulas de planilla en texto exportado', () => {
  const csv = incidenciasCsv([{ defecto: '=HYPERLINK("x")', metros: 40 }])
  expect(csv).toContain('"\'=HYPERLINK(""x"")"')
})

it('produce una ficha sin posiciones inventadas y pagina el detalle completo', async () => {
  const pdf = await crearFichaTecnicaRevision({ partida: '0564207', ficha: { encogimientoActual: 16 }, calidad: registros, turnos: Array.from({ length: 50 }, () => ({ fecha: '12/10/2026', turno: 'B', metros: 100 })) })
  expect(pdf.getNumberOfPages()).toBeGreaterThan(1)
  const glyphs = text => [...text].map(c => pdf.getFont('Ubuntu', 'bold').metadata.characterToGlyph(c.charCodeAt(0)).toString(16).padStart(4, '0')).join('')
  expect(pdf.internal.pages[1].join('\n')).toContain(glyphs('Trazabilidad no válida: no se dispone de posiciones físicas verificadas ni continuidad demostrada.'))
})

it('rechaza el informe si falta el ranking existente', async () => {
  await expect(crearInformeDiarioRevision({ fecha: '2026-10-19', ranking: [], incidencias: [] })).rejects.toThrow('No hay datos de desempeño')
})

it('incluye todos los artículos y pagina el informe gerencial si es necesario', async () => {
  const articulos = Array.from({ length: 45 }, (_, i) => ({ articulo: `ART-${i}`, trama: '7/1', primera: 100, segunda: 10, primeraPct: 90, pts100: 2 }))
  const pdf = await crearInformeGerencialRevision({ fecha: '2026-10-19', ranking, informe: { tramas: 'Todas', articulos, prioridades: [] }, puntos: { rows: [] } })
  expect(pdf.getNumberOfPages()).toBeGreaterThan(2)
})

it('incluye día y acumulado en el informe sin necesitar ranking de revisores', async () => {
  const desglose = { rows: [{ cod_def: '340', desc_defeito: 'TRAMA', pts_totales: 10, pts_100m2: 2 }], total: { pts_totales: 10, area_m2: 500, pts_100m2: 2 } }
  const pdf = await crearInformeGerencialRevision({ fecha: '2026-10-19', informe: { tramas: 'Todas', articulos: [], prioridades: [] }, puntos: desglose, puntosMes: desglose })
  expect(pdf.getNumberOfPages()).toBe(2)
  const glyphs = text => [...text].map(c => pdf.getFont('Ubuntu', 'bold').metadata.characterToGlyph(c.charCodeAt(0)).toString(16).padStart(4, '0')).join('')
  const page = pdf.internal.pages[1].join('\n')
  expect(page).toContain(glyphs('Día · 19/10/2026'))
  expect(page).toContain(glyphs('Acumulado · 01/10/2026–19/10/2026'))
})
