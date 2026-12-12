import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StockFibraProjection from './StockFibraProjection.vue'
let wrapper
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals() })
it('shows Excel balances and recalculates the scenario without hiding negative stock', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok:true, json:async () => ({ plants:[{ filial:'05', mixture:'252', yarnLot:'141', stockKg:7600, recipeKg:1600, issues:[], rows:[{ key:'1', producer:'SUDOESTE', lot:'805', stock:38, available:-22, requirement:8 }] }], metadata:[] }) })))
  wrapper = mount(StockFibraProjection)
  await flushPromises()
  expect(wrapper.text()).toContain('4 cargas completas')
  expect(wrapper.findAll('tbody td.negative')[0].text()).toBe('-2')
  await wrapper.get('input[type=number]').setValue(2)
  expect(wrapper.text()).toContain('Estas 4 cargas consumirían 6.400 kg')
  expect(wrapper.text()).toContain('El stock físico total suma 7.600 kg')
  expect(wrapper.text()).not.toContain('días de consumo del escenario')
  expect(wrapper.findAll('tbody tr td')[9].text()).toBe('22')
  await wrapper.get('select').setValue('available')
  expect(wrapper.text()).toContain('0 cargas completas')
  expect(wrapper.findAll('tbody td.negative')[0].text()).toBe('-38')
  wrapper.findComponent({ name: 'CustomDatepicker' }).vm.$emit('update:modelValue', '2026-10-24')
  await flushPromises()
  await wrapper.get('select').setValue('stock')
  const cells = wrapper.findAll('tbody tr td')
  expect(cells[9].text()).toBe('22') // Saturday: two loads.
  expect(cells[10].text()).toBe('') // Sunday: no consumption.
  expect(cells[10].classes()).toContain('sunday')
  expect(cells[11].text()).toBe('6') // Monday resumes consumption.
  wrapper.findComponent({ name: 'CustomDatepicker' }).vm.$emit('update:modelValue', '2026-10-25')
  await flushPromises()
  expect(wrapper.findAll('tbody tr td')[9].text()).toBe('') // Starting on Sunday preserves stock.
})
it('explains that an import is needed rather than replacing missing data with an example', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok:true, json:async () => ({ pendingImport:true }) })))
  wrapper = mount(StockFibraProjection); await flushPromises()
  expect(wrapper.text()).toContain('Importa rptMistPadr.csv')
  expect(wrapper.find('table').exists()).toBe(false)
})



