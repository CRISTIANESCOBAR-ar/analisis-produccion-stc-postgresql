import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { inject } from 'vue'
import plugin from './plantaMachines.js'

it('makes names and machine metadata available from any view without local registration', () => {
  const wrapper = mount({
    setup() { return { machines: inject('plantaMachines') } },
    template: `<div><MachineName code="035057" /><MachineName code="125001" /><span>{{ $machineLabel('050403','oe',{lado:'B'}) }}</span><span>{{ machines.machineLabel('125010') }}</span><span>{{ $machineInfo('125001').code }}</span></div>`
  }, { global: { plugins: [plugin] } })
  expect(wrapper.text()).toContain('Telar 57')
  expect(wrapper.text()).toContain('OE 3 · lado B')
  expect(wrapper.text()).toContain('Mercerizadora')
  expect(wrapper.get('[data-machine-status="en_desuso"]').text()).toContain('verificar proceso')
  expect(wrapper.get('[data-machine-status="en_desuso"]').attributes('title')).toContain('125001')
  expect(wrapper.text()).toContain('125001')
  wrapper.unmount()
})

it('reactively updates names and warnings while keeping the input code unchanged', async () => {
  const wrapper = mount({
    data: () => ({ code: '125001' }),
    template: '<MachineName :code="code" />'
  }, { global: { plugins: [plugin] } })
  await wrapper.setData({ code: '125010' })
  expect(wrapper.text()).toBe('Mercerizadora')
  expect(wrapper.attributes('data-machine-status')).toBe('vigente')
  expect(wrapper.vm.code).toBe('125010')
  wrapper.unmount()
})
