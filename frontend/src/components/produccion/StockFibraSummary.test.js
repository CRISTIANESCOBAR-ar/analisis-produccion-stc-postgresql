import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StockFibraSummary from './StockFibraSummary.vue'
vi.mock('./StockFibraProjection.vue',()=>({default:{template:'<div>Grilla anterior conservada</div>'}}))
let wrapper
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals()})
const plant={filial:'05',mixture:'252',yarnLot:'141',otherMixtures:['250','251'],stockKg:10000,recipeKg:1000,composition:[{id:'1',producer:'SUDOESTE',lot:'805',bales:8,kg:1000,values:{STR:28}}],rows:[{key:'1',producer:'SUDOESTE',lot:'805',stock:38,requirement:8}],hvi:{STR:{value:28,coverage:1},UI:{value:80,coverage:.5}},issues:[]}
it('starts with the summary, compares blend targets and keeps detail and previous view accessible',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({plants:[plant],metadata:[],standards:{version:'Prueba',rules:[{parametro:'STR',valor_ideal_min:'29',limite_min_absoluto:'25'}]}})})))
  wrapper=mount(StockFibraSummary,{global:{directives:{tippy:{}}}});await flushPromises()
  expect(wrapper.text()).toContain('4 cargas completas')
  expect(wrapper.text()).toContain('4.000 kg')
  expect(wrapper.text()).toContain('6.000 kg')
  expect(wrapper.text()).toContain('Revisar') // STR meets individual min but misses blend target.
  expect(wrapper.text()).toContain('Cobertura parcial')
  const buttons=wrapper.findAll('.metric-select')
  await buttons[1].trigger('mouseenter')
  await buttons[1].trigger('click')
  expect(buttons[1].attributes('aria-pressed')).toBe('true')
  await buttons[1].trigger('keydown',{key:'ArrowDown'})
  expect(buttons[2].attributes('aria-pressed')).toBe('true')
  await wrapper.findAll('.hvi-table tbody tr')[4].trigger('mouseenter')
  expect(buttons[4].attributes('aria-pressed')).toBe('true')
  expect(wrapper.text()).not.toContain('Grilla anterior conservada')
  await wrapper.get('button[aria-expanded]').trigger('click')
  expect(wrapper.text()).toContain('Grilla anterior conservada')
  await wrapper.findAll('button').find(b=>b.text()==='Vista anterior').trigger('click')
  expect(wrapper.text()).not.toContain('Perfil HVI de la mezcla')
  expect(wrapper.text()).toContain('Grilla anterior conservada')
})
it('does not report complete loads when a recipe component has no identified stock',async()=>{
  vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({plants:[{...plant,rows:[{...plant.rows[0],unmatched:true,stock:null}]}],metadata:[]})})))
  wrapper=mount(StockFibraSummary,{global:{directives:{tippy:{}}}});await flushPromises()
  expect(wrapper.text()).toContain('No se puede determinar')
  expect(wrapper.text()).not.toContain('4 cargas completas')
})
