import { mount,flushPromises } from '@vue/test-utils'
import { afterEach,expect,it,vi } from 'vitest'
import HilanderiaRevision from './HilanderiaRevision.vue'
import { buildPanorama,panoramaOptions } from '../../../../backend/services/hilanderiaPanorama.mjs'
import {downloadHilanderiaPdf} from '../../utils/hilanderiaPanoramaPdf.js'
import {hilanderiaPdfObservations} from '../../utils/hilanderiaPdfObservations.js'
import ProcessObservations from './ProcessObservations.vue'
vi.mock('../../utils/hilanderiaPanoramaPdf.js',()=>({downloadHilanderiaPdf:vi.fn(async()=>{})}))
vi.mock('vue-router',async original=>({...await original(),useRoute:()=>({query:{}})}))
const stubs={EvolucionOeChart:{props:{matriz:Object,mostrarTooltip:Boolean},template:'<div>Evolución · Cortes naturales/kg</div>'},CardasParteMatrix:{props:{data:Object,standalone:Boolean,reviewed:Boolean,requireReview:Boolean,conciseObservations:Boolean},emits:['review','changed'],template:'<div>Matriz de Control Uster</div>'}}
let wrapper
const fixture=()=>buildPanorama({oe:{rows:[{day:'2026-12-10',machine:'050408',side:'A',lot:'000143',title:'10',description:'HILO LISO',kg:100,cuts:40,hours:8,efficiency:90,shift:'A'}]},uster:{rows:[{testnr:'U1',machine:'008',lot:'HD-143-26',title:'10',obs:'10/1Nec',day:'2026-12-10',cvm:11,cvm_count:10,neps:20,neps_count:10}]},tensor:{rows:[{testnr:'T1',uster_testnr:'U1',day:'2026-12-11',tenacity:13,tenacity_count:10,elongation:5,elongation_count:10}]}},{...panoramaOptions({end:'2026-12-10'}),today:'2026-12-11'})
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals();vi.useRealTimers();vi.clearAllMocks()})
async function start(fetcher=async()=>({ok:true,json:async()=>fixture()})){
  vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-12-11T12:00:00Z'));vi.stubGlobal('fetch',vi.fn(fetcher))
  wrapper=mount(HilanderiaRevision,{global:{stubs}});await flushPromises()
}
it('coordinates the weekly matrix, existing chart, lab summary and unchanged cardas component',async()=>{
  await start();expect(fetch.mock.calls[0][0]).toContain('/panorama?end=2026-12-10')
  expect(wrapper.text()).toContain('Evolución OE: 04/12/2026 al 10/12/2026 · Día evaluado: 10/12/2026')
  expect(wrapper.text()).toContain('Últimos 7 días cerrados');expect(wrapper.text()).toContain('Trazabilidad OE · Producción y ensayos')
  expect(wrapper.findComponent(stubs.EvolucionOeChart).props('matriz').filas).toHaveLength(1)
  expect(wrapper.findComponent(stubs.CardasParteMatrix).props('standalone')).toBe(true)
  expect(wrapper.findComponent(stubs.CardasParteMatrix).props('requireReview')).toBe(false)
  expect(wrapper.findComponent(stubs.CardasParteMatrix).props('data').day).toBe('2026-12-10')
  expect(wrapper.find('.oe-detail').attributes('open')).toBeUndefined();expect(wrapper.find('.criteria').exists()).toBe(false)
})
it('opens assay evidence with actual dates and machine-level scope',async()=>{
  await start();await wrapper.get('.trace-panel .evidence').trigger('click');await flushPromises()
  const dialog=wrapper.get('[role=dialog]');expect(dialog.text()).toContain('U1');expect(dialog.text()).toContain('T1')
  expect(dialog.text()).toContain('11/12/2026');expect(dialog.text()).toContain('Sin lado identificado')
  await wrapper.get('.assay-dialog button').trigger('click');expect(wrapper.find('[role=dialog]').exists()).toBe(false)
})
it('holds the last applied date until an update and prevents querying an open day',async()=>{
  await start();await wrapper.get('input[type=date]').setValue('2026-12-09');expect(wrapper.text()).toContain('Fecha pendiente de aplicar')
  expect(fetch).toHaveBeenCalledTimes(1);await wrapper.get('input[type=date]').setValue('2026-12-11');await wrapper.get('form').trigger('submit')
  expect(fetch).toHaveBeenCalledTimes(1);expect(wrapper.get('[role=alert]').text()).toContain('hasta ayer')
})
it('reports failure and preserves the last valid snapshot when a refresh fails',async()=>{
  await start();fetch.mockResolvedValueOnce({ok:false,json:async()=>({error:'Fuente no disponible'})})
  await wrapper.get('form').trigger('submit');await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Se conserva la última consulta válida')
  expect(wrapper.find('.weekly').exists()).toBe(true)
})
it('ignores an older response if the evaluated date changes during loading',async()=>{
  let resolve;await start(()=>new Promise(done=>{resolve=done}))
  const oldResolve=resolve;await wrapper.get('input[type=date]').setValue('2026-12-09');await wrapper.get('form').trigger('submit')
  const newer=fixture();newer.options.end='2026-12-09';newer.options.start='2026-12-03'
  resolve({ok:true,json:async()=>newer});await flushPromises();oldResolve({ok:true,json:async()=>fixture()});await flushPromises()
  expect(wrapper.get('.period').text()).toContain('Día evaluado: 09/12/2026')
})
it('exports two pages from the applied snapshot and prevents exporting an unapplied date',async()=>{
 await start();const button=wrapper.findAll('button').find(b=>b.text()==='Generar PDF (2 páginas)')
 await button.trigger('click');await flushPromises()
 expect(downloadHilanderiaPdf).toHaveBeenCalledWith(expect.objectContaining({options:expect.objectContaining({end:'2026-12-10'})}),{metric:'cvm',limit:4})
 await wrapper.get('input[type=date]').setValue('2026-12-09');expect(button.attributes('disabled')).toBeDefined()
})
it('uses the same observations as the PDF and keeps their data and date until a new query succeeds',async()=>{
 await start()
 const notes=()=>wrapper.getComponent(ProcessObservations)
 expect(notes().props('columns')).toEqual(hilanderiaPdfObservations(fixture()))
 expect(notes().get('strong.tone-critical').text()).toBe('13,00 cN/tex')
 expect(wrapper.findComponent(stubs.CardasParteMatrix).props('conciseObservations')).toBe(true)
 await wrapper.get('input[type=date]').setValue('2026-12-09')
 expect(notes().props('day')).toBe('2026-12-10');expect(notes().text()).toContain('13,00 cN/tex')
 const changed=fixture();changed.options.end='2026-12-09';changed.options.start='2026-12-03';changed.cardas.day='2026-12-09';changed.detail[0].tenacity=20;changed.detail[0].efficiency=75
 fetch.mockResolvedValueOnce({ok:true,json:async()=>changed})
 await wrapper.get('form').trigger('submit');await flushPromises()
 expect(notes().props('day')).toBe('2026-12-09')
 expect(notes().props('columns')).toEqual(hilanderiaPdfObservations(changed))
 expect(notes().text()).not.toContain('13,00 cN/tex');expect(notes().text()).toContain('75,0 %')
})
it('identifies export failures with the applied day rather than a previous example date',async()=>{
 const r=fixture();r.options.end='2026-12-09';r.options.start='2026-12-03'
 await start(async()=>({ok:true,json:async()=>r}))
 await wrapper.get('input[type=date]').setValue('2026-12-09')
 vi.mocked(downloadHilanderiaPdf).mockRejectedValueOnce(new Error('No se pudo generar el archivo.'))
 await wrapper.findAll('button').find(b=>b.text()==='Generar PDF (2 páginas)').trigger('click');await flushPromises()
 expect(wrapper.get('[role=alert]').text()).toBe('PDF del 09/12/2026: No se pudo generar el archivo.')
})
