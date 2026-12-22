// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
vi.mock('@/composables/useDatabase', () => ({ useDatabase: () => ({}) }))
import InformeGerencialRevision from './InformeGerencialRevision.vue'

it('muestra artículos, sectores y candidatos sin afirmar continuidad', async () => {
  const informe = { articulos: [{ articulo: 'AI311103G5920', nombre: 'WARDEN II', trama: '7/1 OE', primera: 100, segunda: 50, primeraPct: 66.76, pts100: 8, piezasSinPuntos: 1 }], totalArticulos: { cantidadArticulos: 1, variantes: 1, primera: 100, segunda: 50, primeraPct: 66.76, pts100: 8, piezasSinPuntos: 1 }, prioridades: [{ sector: 'TEJEDURIA', codigo: '340', defecto: 'TRAMA MOLE', metros: 50, registros: 1, candidatos: 1, telares: [{ label: 'Telar 65', diasAnteriores: 2 }], tramas: [] }] }
  vi.stubGlobal('fetch', vi.fn().mockImplementation(url => Promise.resolve({ ok: true, json: async () => url.includes('informe-gerencial') ? informe : url.includes('sectores-resumen') ? [{ SECTOR: 'FIACAO', metrosDia: '246', metrosMes: '2363', metaPct: '0.15' }] : url.includes('metas/resumen') ? { day: 100, month: 3000 } : url.includes('pts100m2') ? { day: 6.54, month: 6.19 } : { rows: [] } })))
  const wrapper = mount(InformeGerencialRevision, { props: { fecha: '2026-10-19', tramas: 'Todas' } })
  await flushPromises()
  expect(wrapper.find('.cabecera').text()).toContain('Fecha: 19-oct-26')
  expect(wrapper.find('[aria-label="Artículos revisados"]').findAll('tbody td').slice(0, 2).map(td => td.text())).toEqual(['AI311103G5', '920'])
  expect(wrapper.find('[aria-label="Artículos revisados"] tbody').text()).toContain('WARDEN II')
  const totales = wrapper.find('[aria-label="Artículos revisados"] tfoot').text()
  expect(totales).toContain('1 artículo')
  expect(totales).toContain('66,8')
  const celdas = wrapper.find('[aria-label="Artículos revisados"] tbody').findAll('td')
  expect(celdas[4].text()).toBe('150')
  expect(celdas[5].text()).toBe('100')
  expect(celdas[6].text()).toBe('66,8')
  expect(celdas[7].text()).toBe('8')
  expect(celdas[8].text()).toBe('1 pieza sin puntuación')
  expect(wrapper.find('[aria-label="Artículos revisados"] thead').text()).toContain('1era %')
  expect(wrapper.find('[aria-label="Metros por Sector"]').text()).toContain('2.363')
  expect(wrapper.find('[aria-label="Metros por Sector"]').text()).toContain('6,54')
  expect(wrapper.find('[aria-label="Metros por Sector"]').text()).toContain('+146')
  const diferencia = wrapper.find('[aria-label="Metros por Sector"] tbody tr:last-child').findAll('td')
  expect(diferencia[1].classes()).toContain('meta-cumplida')
  expect(diferencia[2].text()).toBe('-637')
  expect(diferencia[2].classes()).toContain('meta-pendiente')
  expect(wrapper.find('[aria-label="Metros por Sector"] th[rowspan="2"]').find('br').exists()).toBe(true)
  expect(wrapper.text()).toContain('Telar 65')
  expect(wrapper.text()).toContain('verificar continuidad')
  expect(wrapper.text()).toContain('pieza sin puntuación')
  wrapper.unmount(); vi.unstubAllGlobals()
})

it('ordena por metros, agrupa el resto con puntos ponderados y permite ver el detalle', async () => {
  const articulos = Array.from({ length: 12 }, (_, i) => ({ articulo: `ART${String(i).padStart(7, '0')}C`, nombre: `Nombre ${i}`, trama: 'ALG', primera: (i + 1) * 10, segunda: i + 1, primeraPct: 1000 / 11, pts100: 10, basePuntos: i + 1, areaPrimera: (i + 1) * 10, piezasSinPuntos: 1 }))
  const informe = { articulos, totalArticulos: { cantidadArticulos: 12, variantes: 12, primera: 780, segunda: 78, primeraPct: 1000 / 11, pts100: 10, piezasSinPuntos: 12 }, prioridades: [] }
  vi.stubGlobal('fetch', vi.fn().mockImplementation(url => Promise.resolve({ ok: true, json: async () => url.includes('informe-gerencial') ? informe : { rows: [] } })))
  const wrapper = mount(InformeGerencialRevision, { props: { fecha: '2026-10-19' } })
  await flushPromises()
  const tabla = wrapper.get('[aria-label="Artículos revisados"]')
  expect(tabla.findAll('tbody tr')).toHaveLength(10)
  expect(tabla.find('tbody tr').text()).toContain('Nombre 11')
  const resumen = tabla.findAll('tbody tr')[9]
  expect(resumen.text()).toContain('Ver 3 variantes')
  expect(resumen.findAll('td').slice(4, 9).map(td => td.text())).toEqual(['66', '60', '90,9', '10', '3 piezas sin puntuación'])
  expect(tabla.find('tfoot').text()).toContain('858')
  await resumen.get('button').trigger('click')
  expect(tabla.findAll('tbody tr')).toHaveLength(13)
  expect(tabla.text()).toContain('Nombre 0')
  expect(tabla.get('button').attributes('aria-expanded')).toBe('true')
  await tabla.get('button').trigger('click')
  expect(tabla.findAll('tbody tr')).toHaveLength(10)
  wrapper.unmount(); vi.unstubAllGlobals()
})

it('mantiene diez filas sin agrupar y no calcula puntos de Otros si faltan bases', async () => {
  const articulos = Array.from({ length: 10 }, (_, i) => ({ articulo: `ART${String(i).padStart(7, '0')}`, nombre: `Nombre ${i}`, primera: 10, segunda: 0, basePuntos: 1, areaPrimera: 10 }))
  const informe = { articulos, prioridades: [] }
  vi.stubGlobal('fetch', vi.fn().mockImplementation(url => Promise.resolve({ ok: true, json: async () => url.includes('informe-gerencial') ? informe : { rows: [] } })))
  const wrapper = mount(InformeGerencialRevision, { props: { fecha: '2026-10-19' } })
  await flushPromises()
  expect(wrapper.findAll('[aria-label="Artículos revisados"] tbody tr')).toHaveLength(10)
  expect(wrapper.find('.detalle-otros').exists()).toBe(false)
  informe.articulos = [...articulos, { articulo: 'ART0000010', primera: 1, segunda: 0, basePuntos: null, areaPrimera: null }]
  await wrapper.setProps({ fecha: '2026-10-20' }); await flushPromises()
  const resumen = wrapper.findAll('[aria-label="Artículos revisados"] tbody tr')[9]
  expect(resumen.findAll('td')[7].text()).toBe('—')
  wrapper.unmount(); vi.unstubAllGlobals()
})

it('consulta automáticamente al cambiar la fecha y la trama', async () => {
  const fetchMock = vi.fn().mockImplementation(url => Promise.resolve({ ok: true, json: async () => url.includes('informe-gerencial') ? { articulos: [], prioridades: [] } : { rows: [] } }))
  vi.stubGlobal('fetch', fetchMock)
  const wrapper = mount(InformeGerencialRevision, { props: { fecha: '2026-10-19', tramas: 'Todas' } })
  await flushPromises()
  expect(fetchMock.mock.calls[0][0]).toContain('fecha=2026-10-19')
  await wrapper.setProps({ fecha: '2026-10-20' }); await flushPromises()
  expect(wrapper.find('.cabecera').text()).toContain('Fecha: 20-oct-26')
  expect(fetchMock.mock.calls[5][0]).toContain('fecha=2026-10-20')
  await wrapper.setProps({ tramas: 'ALG 100%' }); await flushPromises()
  expect(fetchMock.mock.calls[10][0]).toContain('tramas=ALG+100%25')
  wrapper.unmount(); vi.unstubAllGlobals()
})

it('muestra el mensaje de carga hasta que termina la consulta', async () => {
  let resolver
  const pendiente = new Promise(resolve => { resolver = resolve })
  vi.stubGlobal('fetch', vi.fn().mockImplementation(url => url.includes('informe-gerencial') ? pendiente : Promise.resolve({ ok: true, json: async () => ({ rows: [] }) })))
  const wrapper = mount(InformeGerencialRevision, { props: { fecha: '2026-10-19' } })
  expect(wrapper.get('[role="status"]').text()).toContain('19/10/2026')
  expect(wrapper.get('[aria-label="Informe gerencial de revisión"]').attributes('aria-busy')).toBe('true')
  resolver({ ok: true, json: async () => ({ articulos: [], prioridades: [] }) })
  await flushPromises()
  expect(wrapper.find('[role="status"]').exists()).toBe(false)
  expect(wrapper.get('[aria-label="Informe gerencial de revisión"]').attributes('aria-busy')).toBe('false')
  wrapper.unmount(); vi.unstubAllGlobals()
})
