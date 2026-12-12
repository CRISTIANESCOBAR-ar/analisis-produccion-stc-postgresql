import {mount,flushPromises} from '@vue/test-utils'
import {expect,it,vi} from 'vitest'
import {domToBlob} from 'modern-screenshot'
import CardasParteMatrix from './CardasParteMatrix.vue'
vi.mock('modern-screenshot',()=>({domToBlob:vi.fn()}))

it('copies a PNG from the matrix containing the initial and retest PAR deliveries, not the shift range',async()=>{
 const trial=(id,rate,cvm)=>({id,carda:'9',sampleCount:3,deliveryKgH:rate,metrics:{cvm},laboratorista:'Muniz Alicia'})
 const data={day:'2026-12-09',trialCount:2,defaultCvmLimit:4,matrices:[{key:'rieter',family:'CARDA RIETER',nominal:.1,machines:['9'],shifts:[{shift:'A',deliveries:{9:{min:60,max:100}},rounds:[{index:0,time:'06:41',cells:{9:trial('STC01_21943',100,4.32)}},{index:1,time:'11:30',cells:{9:trial('STC01_21950',60,3.94)}}]}]}]}
 const blob=new Blob(['png'],{type:'image/png'}),write=vi.fn(async()=>{}),captured=[]
 vi.mocked(domToBlob).mockImplementation(async element=>{captured.push([...element.querySelectorAll('.delivery')].map(e=>e.textContent));return blob})
 const fonts=Object.getOwnPropertyDescriptor(document,'fonts'),clipboard=Object.getOwnPropertyDescriptor(navigator,'clipboard')
 Object.defineProperty(document,'fonts',{configurable:true,value:{ready:Promise.resolve()}})
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{write}})
 vi.stubGlobal('ClipboardItem',class{constructor(items){this.items=items}})
 const w=mount(CardasParteMatrix,{props:{data,standalone:true,requireReview:false,conciseObservations:true}})
 try{
  await w.findAll('button').find(b=>b.text()==='Copiar matriz como imagen').trigger('click');await flushPromises()
  expect(captured).toEqual([['100 kg/h','60 kg/h']])
  expect(domToBlob).toHaveBeenCalledWith(w.get('.matrix-capture').element,{scale:2,backgroundColor:'#ffffff',type:'image/png'})
  expect(write.mock.calls[0][0][0].items['image/png']).toBe(blob)
  expect(w.text()).toContain('Matriz y lectura copiadas para WhatsApp.')
 }finally{
  w.unmount();vi.unstubAllGlobals()
  if(fonts)Object.defineProperty(document,'fonts',fonts);else delete document.fonts
  if(clipboard)Object.defineProperty(navigator,'clipboard',clipboard);else delete navigator.clipboard
 }
})
