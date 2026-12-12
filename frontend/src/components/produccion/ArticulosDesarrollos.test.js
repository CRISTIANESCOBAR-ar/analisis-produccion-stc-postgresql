import { afterEach,expect,it,vi } from 'vitest'
import { mount,flushPromises } from '@vue/test-utils'
import ArticulosDesarrollos from './ArticulosDesarrollos.vue'
let wrapper
const line={sequence:'04',process:'90',processName:'ACABAMENTO',machine:'165001',machineName:'INTEGRADA',item:'H',itemName:'HUMETEX',concentration:1,concentrationUnit:'G/L',volume:1000,batchMeters:20000,quantity:100,quantityUnit:'KG'}
const ficha=(article,id,weight)=>({id,kind:'ficha',scope:'STC',articulo:article,import_id:id,current:true,present:true,created_at:'2026-12-02T12:00:00Z',change_type:'initial',payload:{technical:{'ARTIGO CODIGO':article,'NOME DE MERCADO':article,'PRODUÇÃO':'S','PESO/m CRU':weight,TRAMA:'7/1'}}})
const receta=(article,id)=>({id,kind:'receta',scope:'05',articulo:article,import_id:id,current:true,present:true,created_at:'2026-12-02T12:00:00Z',change_type:'initial',payload:{technical:{name:article,lines:[line]}}})
const versions={A:[ficha('A',1,.478),receta('A',2)],B:[ficha('B',3,.550),receta('B',4)]}
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals()})
async function start() {
  vi.stubGlobal('fetch',vi.fn(async(url,options)=>({ok:true,json:async()=>{
    if(url.endsWith('/catalogo'))return {rows:Object.values(versions).flat().map(v=>({...v,version_id:v.id,data:v.payload.technical})),pendingFichas:false}
    if(url.includes('/versiones?'))return {rows:versions[new URL(url,'http://localhost').searchParams.get('article')]}
    if(url.endsWith('/comparaciones')&&options?.method==='POST')return {id:9}
    return {rows:[]}
  }})))
  wrapper=mount(ArticulosDesarrollos);await flushPromises()
}
it('requires a meter basis, then compares physical fields and consumptions using chosen versions',async()=>{
  await start()
  const panels=wrapper.findAll('.article-select')
  await panels[0].findAll('select')[0].setValue('A');await flushPromises()
  await panels[1].findAll('select')[0].setValue('B');await flushPromises()
  expect(wrapper.text()).toContain('Indicá la base de metros')
  expect(wrapper.findAll('.panel table')[0].text()).toContain('PESO/m CRU')
  const inputs=wrapper.findAll('.criteria input')
  await inputs[1].setValue(10000);await inputs[2].setValue(10000)
  expect(wrapper.get('.factor').text()).toContain('1,15063')
  expect(wrapper.get('.recipe-table').text()).toContain('115,0628')
  expect(wrapper.get('.recipe-table').text()).toContain('Revisar')
  await wrapper.get('input[placeholder="WARDEN RESINADO vs STOMP II"]').setValue('Comparación de prueba')
  const save=wrapper.findAll('button').find(b=>b.text()==='Guardar con estas versiones')
  await save.trigger('click');await flushPromises()
  const sent=JSON.parse(fetch.mock.calls.find(([url,o])=>url.endsWith('/comparaciones')&&o?.method==='POST')?.[1].body)
  expect(sent.baseFichaId).toBe(1);expect(sent.devRecipeId).toBe(4);expect(Number(sent.settings.baseMeters)).toBe(10000)
})
it('exposes import and baseline controls without editing Legacy or hiding missing versions',async()=>{
  await start()
  await wrapper.findAll('button').find(b=>b.text()==='Importar y capturar').trigger('click')
  expect(wrapper.text()).toContain('Las correcciones se realizan en Legacy')
  expect(wrapper.get('select').element.value).toBe('partial')
  expect(wrapper.findAll('button').find(b=>b.text()==='Previsualizar carga').attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('Capturar tb_fichas actual')
})
