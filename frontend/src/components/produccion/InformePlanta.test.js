import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import InformePlanta from './InformePlanta.vue'
vi.mock('../ensayos/FibraNarrativeReport.vue', () => ({ default: { template: '<div>Informe técnico</div>' } }))

const item = { key: 'purchase', kind: 'NFE', version: 'v1', label: 'SNAIDER · NF 4381', kg: 29223.99, bales: 144, lots: ['824', '824/1'], yarnLots: [], values: {}, issues: [], components: [], movementDate: '15/10/2026', status: 'Compra registrada' }
let wrapper, current
const button = text => wrapper.findAll('button').find(b => b.text() === text)
beforeEach(() => {
  localStorage.clear(); current = { ...item }
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ mode: 'live', generatedAt: '2026-10-17T12:00:00Z', importedAt: null, sourceRows: 2, items: [current] }) })))
})
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })
describe('Informe de Planta', () => {
  it('requires an explicit baseline and preserves unreviewed changes across visits', async () => {
    wrapper = mount(InformePlanta); await flushPromises()
    expect(wrapper.text()).toContain('Primera revisión del histórico')
    await button('Tomar histórico como referencia').trigger('click')
    expect(wrapper.text()).not.toContain('Nueva / actualizada')
    wrapper.unmount()
    current = { ...item, version: 'v2', movementDate: '15/10/2026' }
    wrapper = mount(InformePlanta); await flushPromises()
    expect(wrapper.text()).toContain('Nueva / actualizada')
    // Visiting is not acknowledgement: the event remains unread after another visit.
    wrapper.unmount(); wrapper = mount(InformePlanta); await flushPromises()
    expect(wrapper.text()).toContain('Nueva / actualizada')
    await button('Marcar revisado').trigger('click')
    expect(wrapper.text()).not.toContain('Nueva / actualizada')
  })
  it('keeps demo and live baselines separate', async () => {
    wrapper = mount(InformePlanta); await flushPromises()
    await button('Explorar histórico y datos').trigger('click')
    await button('Tomar histórico como referencia').trigger('click')
    await button('Ver ejemplo del TXT').trigger('click'); await flushPromises()
    expect(wrapper.text()).toContain('Ejemplo para validar la vista')
    expect(wrapper.text()).toContain('Primera revisión del histórico')
    expect(fetch.mock.calls.at(-1)[0]).toContain('?demo=1')
  })
  it('reports failures without silently substituting demo data', async () => {
    fetch.mockRejectedValue(new Error('Sin conexión'))
    wrapper = mount(InformePlanta); await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Sin conexión')
    expect(wrapper.text()).not.toContain('SNAIDER')
  })
})
