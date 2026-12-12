import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import FibraNarrativeReport from './FibraNarrativeReport.vue'
let wrapper
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })
it('renders narrative, three complementary charts and the exact evidence referenced', async () => {
  const record = { id: 'F1', label: '252 / 3', kind: 'MIST', status: 'Ingreso registrado', entryDate: '16/10/2026', side: 'B', components: [{ producer: 'CARAM', lot: '798', kg: 100, values: { STR: 28, UHML: 27, SF: 12, MIC: 4.3 } }], issues: [] }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ hash: 'abc', source: 'gemini', model: 'gemini-test', generatedAt: '2026-10-17T12:00:00Z', sections: [{ title: 'Cambio en Blendomat', body: 'Revisar continuidad del perfil.', evidenceIds: ['F1'] }], evidence: { start: 1792100000000, end: 1792200000000, pendingIncluded: 0, pendingTotal: 0, records: [record], series: [{ side: 'B', points: [{ id: 'F1', timestamp: 1792200000000, label: '252 / 3', values: { STR: 28, UHML: 27, SF: 12 } }] }] } }) })))
  wrapper = mount(FibraNarrativeReport); await flushPromises()
  expect(wrapper.text()).toContain('IA · gemini-test')
  expect(wrapper.findAll('svg')).toHaveLength(0)
  await wrapper.findAll('button').find(b => b.text() === 'Gráficos').trigger('click')
  expect(wrapper.findAll('svg')).toHaveLength(3)
  expect(wrapper.text()).not.toContain('CARAM / 798')
  await wrapper.find('.evidence-link').trigger('click')
  expect(wrapper.text()).toContain('CARAM / 798')
  expect(wrapper.text()).toContain('Datos exactos utilizados')
})
it('clearly labels the local fallback instead of calling it AI', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ source: 'local', generatedAt: '2026-10-17T12:00:00Z', sections: [], evidence: { records: [], series: [], pendingIncluded: 0, pendingTotal: 0 } }) })))
  wrapper = mount(FibraNarrativeReport); await flushPromises()
  expect(wrapper.text()).toContain('Lectura local · IA pendiente de autorización')
  expect(wrapper.text()).not.toContain('Narrativa IA')
  expect(fetch.mock.calls[0][0]).not.toContain('ai=1')
  await wrapper.findAll('button').find(b => b.text() === 'Generar con IA').trigger('click')
  expect(wrapper.get('[role="dialog"]').text()).toContain('Google Gemini')
  expect(fetch).toHaveBeenCalledTimes(1)
  await wrapper.findAll('button').find(b => b.text() === 'Autorizar este envío y generar').trigger('click')
  await flushPromises()
  expect(fetch.mock.calls.at(-1)[0]).toContain('ai=1')
})
it('shows purchase lots separately with movement dates, core HVI and a missing-data marker', async () => {
  const purchase = { id: 'F1', kind: 'NFE', label: 'SNAIDER · NF 4381', movementDate: '15/10/2026', components: [
    { producer: 'SNAIDER', lot: '824', kg: 100, registered: { TP: ' C ', CLASSIFIC: '1/2', CORTEZA: '2' }, values: { MIC: 4.58, UHML: 28.32, STR: 32.1, ELG: 8.2, SF: 9.7, UI: 81.6 } },
    { producer: 'SNAIDER', lot: '824/1', kg: 200, registered: { TP: '', CLASSIFIC: '', CORTEZA: '0' }, values: { MIC: 4.58, UHML: null, STR: 32.1, ELG: 8.2, SF: 9.7, UI: 81.6 } }
  ] }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ source: 'local', generatedAt: '2026-10-19T12:00:00Z', sections: [{ title: 'Impacto de la materia prima', body: 'La mayor resistencia aporta contexto para seleccionar componentes.', evidenceIds: ['F1'] }], evidence: { records: [purchase], series: [], pendingIncluded: 0, pendingTotal: 0 } }) })))
  wrapper = mount(FibraNarrativeReport, { global: { directives: { tippy: {} } } }); await flushPromises()
  const rows = wrapper.findAll('.purchase-table tbody tr')
  expect(rows).toHaveLength(2)
  expect(rows[0].text()).toContain('15/10/2026')
  expect(rows[0].text()).toContain('824')
  expect(rows[1].text()).toContain('824/1')
  expect(rows[0].findAll('td')[3].text()).toBe('C 1/2')
  expect(rows[0].findAll('td')[4].text()).toBe('2')
  expect(rows[1].findAll('td')[3].text()).toBe('—')
  expect(rows[1].findAll('td')[4].text()).toBe('0')
  expect(rows[1].findAll('td')[7].text()).toBe('—')
  expect(wrapper.find('.purchase-table tfoot').text()).toContain('300')
  expect(wrapper.find('.purchase-reading').text()).toContain('La mayor resistencia')
  expect(wrapper.text().match(/La mayor resistencia/g)).toHaveLength(1)
})
