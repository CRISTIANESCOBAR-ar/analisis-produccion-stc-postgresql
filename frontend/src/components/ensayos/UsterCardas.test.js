import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import UsterCardas from './UsterCardas.vue'

vi.mock('sweetalert2', () => ({ default: { fire: vi.fn(async () => ({ isConfirmed: true })) } }))

afterEach(() => vi.unstubAllGlobals())

it('updates the saved counters after a batch import and keeps failed trials pending', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url, options) => {
    if (url.endsWith('/status')) return { ok: true, json: async () => ({ existing: ['00001'] }) }
    const failed = JSON.parse(options.body).par.TESTNR === '00003'
    return { ok: !failed, json: async () => failed ? { error: 'Error de prueba' } : { success: true } }
  }))
  const wrapper = mount(UsterCardas)
  const input = wrapper.get('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: ['00001', '00002', '00003'].flatMap(id =>
    ['PAR', 'TBL'].map(ext => ({ name: `STC01_${id}.${ext}`, text: async () => '' }))
  ) })
  await input.trigger('change')
  await flushPromises()
  expect(wrapper.get('[role=status]').text()).toBe('3 ensayos · 1 guardados · 2 no guardados')
  const batch = wrapper.findAll('button').find(button => button.text().includes('Importar en lote'))
  await batch.trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=status]').text()).toBe('3 ensayos · 2 guardados · 1 no guardados')
  expect(wrapper.text()).toContain('Importar en lote (1)')
  wrapper.unmount()
})
