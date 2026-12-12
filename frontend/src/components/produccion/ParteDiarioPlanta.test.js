import { afterEach,beforeEach,describe,it,expect,vi } from 'vitest'
import { mount,flushPromises } from '@vue/test-utils'
import ParteDiarioPlanta from './ParteDiarioPlanta.vue'
let wrapper,writeText
const snapshot={date:'2026-10-28',hash:'v1',generatedAt:'2026-10-29T12:00:00Z',narrative:'Borrador para revisión. Lectura local basada en datos registrados. OE 9: revisar cortes.',limitations:[],sectors:[{id:'oe',title:'Open End',state:'por_revisar',rows:[],errors:[],imports:[]},{id:'paradas',title:'Paradas',state:'sin_datos',rows:[],errors:[],imports:[]}]}
const button=text=>wrapper.findAll('button').find(b=>b.text()===text)
beforeEach(()=>{writeText=vi.fn().mockResolvedValue();vi.stubGlobal('navigator',{clipboard:{writeText}});vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>structuredClone(snapshot)}))})
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals()})
describe('Parte diario',()=>{
 it('requires review of every source, including missing ones, before copy; edits revoke approval',async()=>{
  wrapper=mount(ParteDiarioPlanta,{global:{stubs:{RouterLink:true}}});await flushPromises()
  const copy=button('Copiar parte revisado')
  expect(copy.attributes('disabled')).toBeDefined()
  const checks=wrapper.findAll('.sector-review input')
  await checks[0].setValue(true);await checks[1].setValue(true)
  await wrapper.get('.review-box input').setValue(true)
  expect(copy.attributes('disabled')).toBeUndefined()
  await copy.trigger('click');await flushPromises()
  expect(writeText).toHaveBeenCalledOnce()
  expect(writeText.mock.calls[0][0]).toContain('Revisado el')
  expect(writeText.mock.calls[0][0]).not.toContain('Borrador para revisión')
  await wrapper.get('[aria-label="Relato del parte de planta"]').setValue('Nuevo texto')
  expect(copy.attributes('disabled')).toBeDefined()
 })
 it('clears old evidence and review immediately when the date changes',async()=>{
  wrapper=mount(ParteDiarioPlanta,{global:{stubs:{RouterLink:true}}});await flushPromises()
  expect(wrapper.text()).toContain('Open End')
  await wrapper.get('input[type=date]').setValue('2026-10-27')
  expect(wrapper.find('.report-workspace').exists()).toBe(false)
 })
 it('reports query failures without presenting old values',async()=>{
  fetch.mockRejectedValue(new Error('Sin conexión'))
  wrapper=mount(ParteDiarioPlanta,{global:{stubs:{RouterLink:true}}});await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Sin conexión')
  expect(wrapper.find('.report-workspace').exists()).toBe(false)
 })
})
