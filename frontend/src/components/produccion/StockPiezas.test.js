import { afterEach, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import StockPiezas from './StockPiezas.vue'
const piece=(SEQ,extra={})=>({EMP:'STC',ARTIGO:'YIC20951C5561C',NOME_MERCADO:'INFLUX',PARTIDA:'50564801',SEQ,QLD:'1',DIREC:'',METROS:'100,00',PONT:'10',BLOQ:'',...extra})
let wrapper
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals()})
async function start(){
  vi.stubGlobal('fetch',vi.fn(async(_url,options)=>({ok:true,json:async()=>options?{success:true,count:JSON.parse(options.body).keys.length}:{rows:[piece('001'),piece('002',{METROS:'80,00',BLOQ:'S',DIREC:'70',PONT:'22'}),piece('003',{METROS:'40,00',QLD:'2'})],decisions:{},metadata:{file_mtime:'2026-10-26T11:00:00Z'}}})))
  wrapper=mount(StockPiezas,{global:{stubs:{RouterLink:true}}});await flushPromises()
}
it('loads real-shape data and reactively changes length without including blocked commercial meters',async()=>{
  await start()
  expect(wrapper.get('.metric-grid').text()).toContain('180,00')
  expect(wrapper.get('.metric-grid').text()).toContain('80,00')
  await wrapper.get('input[type="number"]').setValue('90')
  expect(wrapper.get('.metric-grid').text()).toContain('100,00')
  expect(wrapper.get('.metric-grid').text()).not.toContain('180,00')
  expect(wrapper.findAll('.rolls-scroll tbody tr')).toHaveLength(1)
})
it('warns that the complete partition includes rolls hidden by current filters, and preserves color',async()=>{
  await start()
  await wrapper.get('.part-button').trigger('click')
  const selects=wrapper.findAll('.bulk-controls select')
  await selects[0].setValue('part');await selects[1].setValue('MAYO')
  await wrapper.get('.bulk-controls button').trigger('click')
  expect(wrapper.get('[role="dialog"]').text()).toContain('3 rollos')
  expect(wrapper.get('[role="dialog"]').text()).toContain('ocultos por los filtros')
  await wrapper.findAll('.dialog-actions button')[1].trigger('click');await flushPromises()
  const sent=JSON.parse(fetch.mock.calls.find(c=>c[1]?.method==='PUT')[1].body)
  expect(sent.keys).toHaveLength(3);expect(sent.patch).toEqual({category:'MAYO'})
  expect(wrapper.text()).toContain('Se actualizaron 3 rollos')
  expect(wrapper.get('.metric-grid .navy').text()).toContain('0,00')
})
it('Top starts disabled, is optional and can be reset to daily defaults',async()=>{
  await start()
  const top=wrapper.get('.top-label input[type="checkbox"]')
  expect(top.element.checked).toBe(false)
  await top.setValue(true)
  expect(wrapper.findAll('.rolls-scroll tbody tr')).toHaveLength(1)
  await wrapper.get('.section-heading button').trigger('click')
  expect(top.element.checked).toBe(false)
  expect(wrapper.findAll('.rolls-scroll tbody tr')).toHaveLength(2)
})
