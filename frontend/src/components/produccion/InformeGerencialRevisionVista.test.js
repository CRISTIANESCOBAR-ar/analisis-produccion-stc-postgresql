// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import Vista from './InformeGerencialRevisionVista.vue'

it('comienza en el día anterior y las flechas actualizan la fecha del informe', async () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-20T15:00:00Z'))
  const wrapper = mount(Vista, { global: { directives: { tippy: {} }, stubs: { InformeGerencialRevision: { props: ['fecha', 'tramas'], template: '<div>{{ fecha }} {{ tramas }}</div>' } } } })
  expect(wrapper.get('header').element.firstElementChild.textContent).toContain('Informe gerencial de revisión · Calidad y prioridades')
  expect(wrapper.text()).toContain('2026-12-19')
  const buttons = wrapper.findAll('.fecha-controls > div.flex button')
  await buttons[1].trigger('click')
  expect(wrapper.text()).toContain('2026-12-18')
  await buttons[2].trigger('click')
  expect(wrapper.text()).toContain('2026-12-19')
  await wrapper.find('select[aria-label="Trama"]').setValue('ALG 100%')
  expect(wrapper.text()).toContain('ALG 100%')
  wrapper.unmount(); vi.useRealTimers()
})

it('ofrece la descarga junto a los filtros cuando hay datos', async () => {
  const descargar = vi.fn()
  const wrapper = mount(Vista, { global: { directives: { tippy: {} }, stubs: { InformeGerencialRevision: { props: ['fecha', 'tramas'], data: () => ({ data: {}, exportando: false }), methods: { descargar }, template: '<div />' } } } })
  await nextTick()
  const boton = wrapper.get('header .descargar')
  expect(boton.text()).toBe('Descargar PDF')
  expect(boton.attributes('aria-label')).toBe('Descargar informe gerencial en PDF')
  expect(boton.attributes('disabled')).toBeUndefined()
  await boton.trigger('click')
  expect(descargar).toHaveBeenCalledOnce()
  wrapper.unmount()
})
