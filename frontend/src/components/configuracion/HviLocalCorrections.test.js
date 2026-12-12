import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import HviLocalCorrections from './HviLocalCorrections.vue'

let wrapper
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })
const row = { ID: '220176', ITEM: '523044', DATA_MOVIMENTO: '10/09/2025', PRODUTOR: 'CARAM', LOTE: '546', MAT: '0,08' }

describe('Correcciones locales HVI', () => {
  it('exige que el usuario ingrese valor y fundamento, conserva el original y envía la estimación explícita', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
      calls.push({ url, options })
      return { ok: true, json: async () => url.includes('/source?') ? { rows: [row] } : options.method === 'POST' ? { correction: { id: 1 } } : { fields: ['MAT', 'MIC'], corrections: [] } }
    }))
    wrapper = mount(HviLocalCorrections, { props: { apiUrl: '/api/produccion' } })
    await flushPromises()
    await wrapper.get('form input').setValue('220176')
    await wrapper.get('form').trigger('submit'); await flushPromises()
    const form = wrapper.findAll('form')[1]
    expect(form.get('input[readonly]').element.value).toBe('0,08')
    expect(form.get('input[placeholder]').element.value).toBe('')
    expect(form.findAll('select')[1].element.value).toBe('')
    await form.get('input[placeholder]').setValue('0,80')
    await form.findAll('select')[1].setValue('estimated')
    await form.get('input[maxlength="200"]').setValue('Laboratorista')
    await form.get('textarea').setValue('Estimación confirmada según experiencia; sin ensayo original')
    await form.trigger('submit'); await flushPromises()
    const body = JSON.parse(calls.find(c => c.options.method === 'POST').options.body)
    expect(body).toMatchObject({ sampleId: '220176', originalValue: '0,08', correctedValue: '0,80', variable: 'MAT', basis: 'estimated', responsible: 'Laboratorista' })
    expect(wrapper.text()).toContain('Corrección registrada')
  })

  it('rechaza un NFE ambiguo sin abrir el formulario de corrección', async () => {
    vi.stubGlobal('fetch', vi.fn(async url => ({ ok: true, json: async () => url.includes('/source?') ? { rows: [row, row] } : { fields: ['MAT'], corrections: [] } })))
    wrapper = mount(HviLocalCorrections, { props: { apiUrl: '/api/produccion' } })
    await flushPromises(); await wrapper.get('form input').setValue('220176')
    await wrapper.get('form').trigger('submit'); await flushPromises()
    expect(wrapper.text()).toContain('más de un NFE')
    expect(wrapper.findAll('form')).toHaveLength(1)
  })
})
