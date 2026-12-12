import { mount,flushPromises } from '@vue/test-utils'
import { afterEach,expect,it,vi } from 'vitest'
import PartidasPorTelar from './PartidasPorTelar.vue'
let wrapper
const row={partida:'0565806',articles:['ART1'],articleNames:{ART1:['INFLUX']},start:'2026-10-01 22:00:00',end:'2026-11-03 06:00:00',meters:1234.5,shrunkMeters:1000,efficiency:90,rt105:0.2,ru105:0.3,records:10,omittedZero:2,missingEfficiency:0,invalidTimes:0,beforeRange:true,afterRange:true,returns:[{at:'2026-10-31 06:00:00',after:['0565807']}]}
const data={machine:'035001',start:'2026-10-04',end:'2026-11-02',omittedZero:2,returnWarnings:1,rows:[row]}
afterEach(()=>{wrapper?.unmount();vi.unstubAllGlobals();vi.useRealTimers()})
async function start(){
 vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout']});vi.setSystemTime(new Date('2026-11-02T12:00:00Z'))
 vi.stubGlobal('fetch',vi.fn(async url=>({ok:true,json:async()=>String(url).endsWith('/telares')?{rows:[{machine:'035001'},{machine:'035002'}]}:data})))
 wrapper=mount(PartidasPorTelar,{global:{stubs:{CustomDatepicker:{props:['modelValue','label'],emits:['update:modelValue'],template:'<label>{{label}}<input :aria-label="label" :value="modelValue" @input="$emit(\'update:modelValue\',$event.target.value)" /></label>'}}}})
 await flushPromises()
}
it('defaults to 30 inclusive plant days and displays complete history with exclusions and return warning',async()=>{
 await start()
 expect(fetch.mock.calls[1][0]).toContain('start=2026-10-04&end=2026-11-02')
 expect(wrapper.get('tbody').text()).toContain('1.235')
 expect(wrapper.get('tbody').text()).not.toContain('1.234,50')
 expect(wrapper.get('tbody .efficiency').text()).toBe('90')
 expect(wrapper.get('tbody .article-name').text()).toBe('INFLUX')
 expect(wrapper.get('tbody .article-code').text()).toBe('ART1')
 expect(wrapper.get('tbody .partida').text()).toContain('0565806')
 expect(wrapper.findAll('thead th')).toHaveLength(11)
 expect(wrapper.text()).toContain('01/10/2026 22:00')
 expect(wrapper.text()).toContain('03/11/2026 06:00')
 expect(wrapper.text()).toContain('2 con cero metros excluidos de eficiencia')
 expect(wrapper.text()).toContain('Posible error de carga: la partida reaparece')
 expect(wrapper.text()).toContain('0565807')
})
it('clears stale results on filter changes and rejects inverted dates without querying',async()=>{
 await start()
 await wrapper.get('input[aria-label="Desde"]').setValue('2026-11-04')
 expect(wrapper.find('table').exists()).toBe(false)
 const before=fetch.mock.calls.length
 await wrapper.findAll('button').find(b=>b.text()==='Consultar').trigger('click')
 expect(fetch.mock.calls.length).toBe(before)
 expect(wrapper.get('[role=alert]').text()).toContain('rango de fechas válido')
})

it('queries a changed loom immediately using the same date range',async()=>{
 await start()
 const before=fetch.mock.calls.length
 await wrapper.get('select[aria-label="Telar"]').setValue('035002');await flushPromises()
 expect(fetch.mock.calls.length).toBe(before+1)
 expect(fetch.mock.calls.at(-1)[0]).toContain('machine=035002&start=2026-10-04&end=2026-11-02')
 expect(wrapper.find('.summary').exists()).toBe(false)
 expect(wrapper.find('.method').attributes('open')).toBeUndefined()
})
it('combines date changes into one automatic query and lets Consultar bypass the delay',async()=>{
 await start()
 const before=fetch.mock.calls.length
 await wrapper.get('input[aria-label="Desde"]').setValue('2026-10-05')
 await vi.advanceTimersByTimeAsync(150)
 await wrapper.get('input[aria-label="Hasta"]').setValue('2026-11-01')
 await vi.advanceTimersByTimeAsync(299)
 expect(fetch.mock.calls.length).toBe(before)
 await vi.advanceTimersByTimeAsync(1);await flushPromises()
 expect(fetch.mock.calls.length).toBe(before+1)
 expect(fetch.mock.calls.at(-1)[0]).toContain('start=2026-10-05&end=2026-11-01')
 await wrapper.get('input[aria-label="Desde"]').setValue('2026-10-06')
 await wrapper.findAll('button').find(b=>b.text()==='Consultar').trigger('click');await flushPromises()
 await vi.advanceTimersByTimeAsync(400)
 expect(fetch.mock.calls.length).toBe(before+2)
})
it('aborts superseded requests and ignores their late results',async()=>{
 await start()
 let resolveOld
 fetch.mockImplementationOnce((_url,options)=>{
  expect(options.signal.aborted).toBe(false)
  return new Promise(resolve=>{resolveOld=()=>resolve({ok:true,json:async()=>({...data,machine:'035002'})})})
 })
 await wrapper.get('select[aria-label="Telar"]').setValue('035002');await flushPromises()
 const oldSignal=fetch.mock.calls.at(-1)[1].signal
 await wrapper.get('select[aria-label="Telar"]').setValue('035001');await flushPromises()
 expect(oldSignal.aborted).toBe(true)
 resolveOld();await flushPromises()
 expect(wrapper.vm.report.machine).toBe('035001')
})

it('expands chronological shift data on partida click and highlights worse metrics against its average',async()=>{
 await start()
 wrapper.vm.report={...data,rows:[{...row,shifts:[
  {day:'2026-10-30',shift:'C',start:'2026-10-30 22:00:00',end:'2026-10-31 06:00:00',meters:100,shrunkMeters:85,efficiency:70,rt105:0.5,ru105:0.1,weftStops:5,warpStops:1,picksThousands:100,theoreticalThousands:140,records:1,omittedZero:0},
  {day:'2026-10-31',shift:'A',start:'2026-10-31 06:00:00',end:'2026-10-31 14:00:00',meters:0,shrunkMeters:0,efficiency:null,rt105:null,ru105:null,weftStops:0,warpStops:0,picksThousands:0,theoreticalThousands:250,records:1,omittedZero:1},
 ]}]}
 await wrapper.vm.$nextTick()
 const toggle=wrapper.get('.partida-toggle')
 expect(toggle.attributes('aria-expanded')).toBe('false')
 await toggle.trigger('click')
 expect(toggle.attributes('aria-expanded')).toBe('true')
 const detail=wrapper.get('.shift-table')
 expect(detail.findAll(':scope > tbody > tr')).toHaveLength(2)
 expect(detail.text()).toContain('31/10/2026 06:00')
 expect(detail.text()).toContain('Sin producción · excluido de eficiencia')
 expect(detail.findAll('.worse-value')).toHaveLength(2)
 await toggle.trigger('click')
 expect(wrapper.find('.shift-table').exists()).toBe(false)
})
