import {describe,it,expect} from 'vitest'
import {mount} from '@vue/test-utils'
import CardasParteMatrix from './CardasParteMatrix.vue'
import {cardasReading,compactCardasRows,deliveryText,trialDeliveryText} from '../../utils/cardasParte.js'
import {cardasPdfObservations} from '../../utils/hilanderiaPdfObservations.js'
import ProcessObservations from './ProcessObservations.vue'
const first={laboratorista:'Ana',id:'STC01_21016',carda:'2',family:'TRUTZSCHLER',day:'2026-10-28',shift:'A',time:'07:00',observedDate:'2026-10-28',metrics:{cvm:5,u:3,cvm1:1},titleCount:0,sampleCount:3,deliveryKgH:70.09,titleAvg:null,titleCv:null}
const last={...first,id:'STC01_21017',time:'09:00',deliveryKgH:89.92,metrics:{cvm:3,u:2}}
const data={day:'2026-10-28',trialCount:2,defaultCvmLimit:4,matrices:[{key:'trutz',family:'TRUTZSCHLER',nominal:.1,machines:['2'],shifts:[{shift:'A',deliveries:{'2':{min:70.09,max:89.92,missing:0}},rounds:[{index:0,label:'Recorrida inicial',time:'07:00',cells:{'2':first}},{index:1,label:'Reensayo por ajuste',time:'09:00',cells:{'2':last}}]}]}]}
it('shares the PDF reading inside the image capture and updates observations with the active CVm reference',async()=>{
 const w=mount(CardasParteMatrix,{props:{data,standalone:true,conciseObservations:true}})
 expect(w.getComponent(ProcessObservations).props('columns')).toEqual(cardasPdfObservations(data,4))
 expect(w.find('.matrix-capture .process-observations').exists()).toBe(true)
 expect(w.get('.process-observations strong.tone-good').text()).toBe('3,00 %')
 expect(w.find('.reading details').exists()).toBe(false)
 await w.get('input[type=number]').setValue('2.5')
 expect(w.getComponent(ProcessObservations).props('columns')).toEqual(cardasPdfObservations(data,2.5))
 expect(w.find('.process-observations strong.tone-good').exists()).toBe(false)
 expect(w.get('.process-observations').text()).toContain('continúa sobre referencia')
})
describe('Cardas in plant report',()=>{
 it('supports copying without a review checkbox when requested, preserving the default review flow elsewhere',async()=>{
 const w=mount(CardasParteMatrix,{props:{data,standalone:true}})
 expect(w.find('.review').exists()).toBe(true)
 expect(w.findAll('button').find(b=>b.text()==='Copiar matriz como imagen').attributes('disabled')).toBeDefined()
 await w.setProps({requireReview:false})
 expect(w.find('input[type=checkbox]').exists()).toBe(false)
 expect(w.findAll('button').find(b=>b.text()==='Copiar matriz como imagen').attributes('disabled')).toBeUndefined()
 })
 it('keeps delivery next to each trial in the compact matrix, keeps both trials, and opens the full identifier',async()=>{
 const w=mount(CardasParteMatrix,{props:{data,standalone:true}})
 expect(w.findAll('.delivery')).toHaveLength(2)
 expect(w.findAll('.delivery').map(e=>e.text())).toEqual(['70 kg/h','90 kg/h'])
 expect(w.findAll('.laboratory')[0].text()).toBe('Ana')
 expect(w.findAll('.outside')).toHaveLength(1)
 await w.findAll('.value')[0].trigger('click')
 expect(w.get('[role=dialog]').text()).toContain('STC01_21016')
 expect(w.get('[role=dialog]').text()).toContain('Ana')
 expect(w.get('[role=dialog]').text()).toContain('0/3')
 })
 it('switches metrics without applying the CVm limit to other indicators',async()=>{
 const w=mount(CardasParteMatrix,{props:{data,standalone:true}})
 await w.get('select').setValue('u')
 expect(w.findAll('.outside')).toHaveLength(0)
 expect(w.emitted('changed')).toBeTruthy()
 })
 it('identifies local reading, describes recovery and does not invent missing title',()=>{
 const text=cardasReading(data,4)
 expect(text).toContain('1 de 2')
 expect(text).toContain('5,00 → 3,00')
 expect(text).toContain('Título manual pendiente')
 expect(text).toContain('no se atribuye el CVm a mayor velocidad')
 const w=mount(CardasParteMatrix,{props:{data,standalone:true}})
 expect(w.text()).toContain('Local · respaldo del análisis de IA')
 })
})
it('uses the delivery from each PAR for initial/retest and detail, never the full-shift range',async()=>{
 const report=structuredClone(data),shift=report.matrices[0].shifts[0]
 shift.deliveries['2']={min:60,max:100,values:[60,100]}
 shift.rounds[0].cells['2'].deliveryKgH=100;shift.rounds[1].cells['2'].deliveryKgH=60
 const w=mount(CardasParteMatrix,{props:{data:report,standalone:true}})
 expect(w.findAll('.delivery').map(e=>e.text())).toEqual(['100 kg/h','60 kg/h'])
 await w.findAll('.value')[1].trigger('click')
 const entry=w.get('[role=dialog]').findAll('dl>div').find(e=>e.text().includes('Entrega de este .PAR'))
 expect(entry.get('dd').text()).toBe('60')
 expect(w.get('[role=dialog]').text()).not.toContain('100 · 60')
 delete shift.rounds[1].cells['2'].deliveryKgH
 expect(trialDeliveryText(shift.rounds[1].cells['2'])).toBe('')
 expect(trialDeliveryText({...first,deliveryKgH:null})).toBe('')
 expect(trialDeliveryText({...first,deliveryKgH:0})).toBe('')
})

it('preserves all trials in one table and merges shifts instead of repeating family headers',()=>{
 const compact=compactCardasRows(data)
 expect(compact.rows).toHaveLength(2)
 expect(compact.machines).toEqual(['2'])
 expect(compact.rows[0].shiftSpan).toBe(2)
 expect(compact.rows[0].laboratoristas).toEqual(['Ana'])
 const w=mount(CardasParteMatrix,{props:{data,standalone:true}})
 expect(w.findAll('table')).toHaveLength(1)
 expect(w.findAll('.value')).toHaveLength(2)
 expect(w.findAll('.shift-cell')).toHaveLength(1)
})

it('rounds delivery for presentation without changing stored values',()=>{
 const delivery={min:70.09,max:89.92}
 expect(deliveryText(delivery)).toBe('70–90')
 expect(deliveryText({min:89.92,max:89.92})).toBe('90')
 expect(deliveryText({min:70.09,max:70.4})).toBe('70')
 expect(delivery).toEqual({min:70.09,max:89.92})
})


it('hides delivery on empty retest cells and headers without Uster measurements',()=>{
 const report=structuredClone(data)
 const matrix=report.matrices[0], shift=matrix.shifts[0]
 matrix.machines.push('3','4')
 shift.deliveries['3']={min:90,max:90}
 shift.deliveries['4']={min:80,max:80}
 shift.rounds[0].cells['3']={...first,id:'STC01_3',carda:'3'}
 shift.rounds[1].cells['3']=null
 shift.rounds[0].cells['4']={...first,id:'STC01_4',carda:'4',sampleCount:0,metrics:{cvm:null}}
 const w=mount(CardasParteMatrix,{props:{data:report,standalone:true}})
 expect(w.findAll('.delivery')).toHaveLength(3)
 const retest=w.findAll('tbody tr')[1]
 expect(retest.findAll('.delivery')).toHaveLength(1)
 expect(retest.findAll('.machine-cell')[1].text()).toBe('')
 expect(w.findAll('tbody tr')[0].findAll('.machine-cell')[2].find('.delivery').exists()).toBe(false)
})


it('shows draw frame speed with m/min only beside measured trials',()=>{
 const report=structuredClone(data),matrix=report.matrices[0],shift=matrix.shifts[0]
 matrix.family='MANUAR';matrix.isDrawFrame=true;matrix.machines.push('3')
 shift.rounds[0].cells['2'].speedMmin=700
 shift.rounds[1].cells['2'].speedMmin=650
 shift.rounds[0].cells['3']={...first,speedMmin:800,sampleCount:0}
 const w=mount(CardasParteMatrix,{props:{data:report,standalone:true}})
 expect(w.findAll('.delivery').map(e=>e.text())).toEqual(['700 m/min','650 m/min'])
 expect(w.findAll('.machine-cell')[1].text()).not.toContain('m/min')
})
