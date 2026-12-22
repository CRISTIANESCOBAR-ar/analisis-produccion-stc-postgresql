// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import IncidenciasRevision from './IncidenciasRevision.vue'

afterEach(() => vi.unstubAllGlobals())

it('consulta sin ocultar el tramo de 39 m y muestra la ficha con trazabilidad no válida', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ registros: [
      { partida: '0564207', codigo: '340', defecto: 'TRAMA MOLE', metros: 39, requiereMuestras: false },
      { partida: '0564207', codigo: '340', defecto: 'TRAMA MOLE', metros: 40, requiereMuestras: true },
    ], afectacion: { candidatos: 1, sumaLongitudesCandidatas: 40, metrosUnicos: { metros: null } } }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ partida: '0564207', calidad: [], turnos: [], ficha: { encogimientoActual: 16 }, trazabilidad: { motivos: ['Posiciones no verificadas.'] }, motivosSegunda: [{ sector: 'TECELAGEM', codigo: '340', defecto: 'TRAMA MOLE', registros: 3, etiquetas: 2, longitudRegistrada: 158, candidatos: 2 }] }) })
  vi.stubGlobal('fetch', fetchMock)
  const wrapper = mount(IncidenciasRevision, { props: { fecha: '2026-10-19', tramas: 'Todas' } })
  await wrapper.find('summary').trigger('click')
  await wrapper.find('button').trigger('click'); await flushPromises()
  expect(wrapper.text()).toContain('39 m')
  expect(wrapper.text()).toContain('40 m')
  expect(wrapper.text()).toContain('verificar continuidad y muestras')
  expect(wrapper.text()).toContain('40 m. Esta suma no representa metros únicos')
  expect(wrapper.text()).toContain('Metros únicos afectados: no disponibles')
  expect(fetchMock.mock.calls[0][0]).toContain('fecha=2026-10-19')
  await wrapper.find('tbody button').trigger('click'); await flushPromises()
  expect(wrapper.text()).toContain('Trazabilidad no válida')
  expect(wrapper.text()).toContain('Posiciones no verificadas')
  expect(wrapper.text()).toContain('158 m')
  expect(wrapper.text()).toContain('continuidad sin verificar')
  expect(wrapper.text()).toContain('vigencia histórica no está confirmada')
  await wrapper.setProps({ fecha: '2026-10-20' })
  expect(wrapper.text()).not.toContain('Partida 0564207')
  wrapper.unmount()
})

it('muestra error sin presentar resultados si falla la consulta', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
  const wrapper = mount(IncidenciasRevision, { props: { fecha: '2026-10-19' } })
  await wrapper.find('button').trigger('click'); await flushPromises()
  expect(wrapper.find('[role="alert"]').text()).toContain('No se pudo consultar')
  expect(wrapper.text()).not.toContain('No hay registros de segunda')
  wrapper.unmount()
})

it('permite consultar directamente una partida sin cargar la jornada', async () => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ partida: '0564207', calidad: [], turnos: [], ficha: { encogimientoActual: 16 }, trazabilidad: { motivos: ['Posiciones no verificadas.'] } }) })
  vi.stubGlobal('fetch', fetchMock)
  const wrapper = mount(IncidenciasRevision, { props: { fecha: '2026-10-19' } })
  await wrapper.find('#incidencias-partida').setValue('0-5642.07')
  await wrapper.find('form').trigger('submit'); await flushPromises()
  expect(fetchMock.mock.calls[0][0]).toContain('/partidas/0-5642.07')
  expect(wrapper.text()).toContain('Partida 0564207')
  wrapper.unmount()
})
