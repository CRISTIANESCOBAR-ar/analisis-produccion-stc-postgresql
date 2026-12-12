import {expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {panoramaPdfOptions,createHilanderiaPdf,pdfTraceGroups,hilanderiaPdfFilename,matrixDeliveryLayout} from './hilanderiaPanoramaPdf.js'
const encoded=path=>readFileSync(new URL('../../public/'+path,import.meta.url)).toString('base64')
const assets={regular:encoded('fonts/ubuntu/Ubuntu-Regular.ttf'),bold:encoded('fonts/ubuntu/Ubuntu-Bold.ttf'),logo:'data:image/jpeg;base64,'+encoded('LogoSantana.jpg')}
const fixture=()=>({options:{end:'2026-12-10',start:'2026-12-04'},matrix:{fechas:Array.from({length:7},(_,i)=>'2026-12-'+String(i+4).padStart(2,'0')),filas:[]},detail:[],warnings:[],cardas:{day:'2026-12-10',trialCount:0,defaultCvmLimit:4,matrices:[]}})
it('names exports with the evaluated day and generation date/time in Buenos Aires, including milliseconds',()=>{
 const first=hilanderiaPdfFilename('2026-12-10',new Date('2026-12-12T02:59:59.123Z'))
 expect(first).toBe('hilanderia-2026-12-10_generado-2026-12-11_23-59-59-123.pdf')
 expect(hilanderiaPdfFilename('2026-12-10',new Date('2026-12-12T03:00:00.000Z'))).toContain('_generado-2026-12-12_00-00-00-000.pdf')
 expect(hilanderiaPdfFilename('2026-12-10',new Date('2026-12-12T02:59:59.124Z'))).not.toBe(first)
})
it('creates exactly two pages from the applied snapshot, including an empty day without inventing data',async()=>{
 const doc=await createHilanderiaPdf(fixture(),{metric:'u',limit:4.5},assets)
 expect(doc.getNumberOfPages()).toBe(2)
 const pdf=doc.output();expect(pdf).toContain('/Count 2');expect(pdf).toContain('/Subject (Panorama OE y Matriz de Control Uster)')
 expect(pdf.length).toBeGreaterThan(1000)
 expect(doc.getFontList().Ubuntu).toEqual(['normal','bold'])
 expect(pdf).toContain('/FontFile2')
 expect(pdf).toContain('/Subtype /Image')
})
it('keeps PAR delivery ranges and their units legible in narrow machine columns using two lines',async()=>{
 const doc=await createHilanderiaPdf(fixture(),{},assets)
 const layout=matrixDeliveryLayout(doc,'60–100 kg/h',16.8,'Ubuntu')
 expect(layout.lines).toEqual(['60-100','kg/h']);expect(layout.size).toBeGreaterThanOrEqual(9.5)
 doc.setFont('Ubuntu','normal');doc.setFontSize(layout.size)
 for(const line of layout.lines)expect(doc.getTextWidth(line)).toBeLessThanOrEqual(16.8-1.5)
 expect(matrixDeliveryLayout(doc,'100 kg/h',16.8,'Ubuntu').lines).toEqual(['100 kg/h'])
 const r=fixture();r.options.end='2026-12-09'
 const machines=Array.from({length:15},(_,i)=>String(i+1))
 r.cardas.matrices=[{key:'rieter',family:'CARDA RIETER',nominal:.1,machines,shifts:[{shift:'A',deliveries:Object.fromEntries(machines.map(m=>[m,{min:60,max:m==='9'?100:60}])),rounds:[{index:0,time:'06:45',cells:Object.fromEntries(machines.map(m=>[m,{metrics:{cvm:3.9},laboratorista:'Ana',sampleCount:3,deliveryKgH:m==='9'?100:60}]))},{index:1,time:'11:30',cells:{9:{metrics:{cvm:3.8},laboratorista:'Ana',sampleCount:3,deliveryKgH:60}}}]}]}]
 const output=await createHilanderiaPdf(r,{},assets)
 expect(output.getNumberOfPages()).toBe(2)
})
it('preserves the selected metric and limit and rejects unsupported or unreadable output instead of truncating',()=>{
 const r=fixture();expect(panoramaPdfOptions(r,{metric:'titleAvg',limit:3.5})).toMatchObject({metric:'titleAvg',limit:3.5})
 expect(()=>panoramaPdfOptions(r,{metric:'bad'})).toThrow('indicador')
 r.detail=Array.from({length:29},()=>({}));expect(()=>panoramaPdfOptions(r)).toThrow('dos páginas')
})
it('keeps the daily summary and all three shifts, preserving zero production and missing shifts without borrowing daily values',()=>{
 const row={efficiency:92,cvm:12,turnRows:[{shift:'C',efficiency:97},{shift:'A',efficiency:0,kg:0}]}
 const [group]=pdfTraceGroups([row])
 expect(group.row).toBe(row)
 expect(group.lines.map(line=>line.label)).toEqual(['Día','A','B','C'])
 expect(group.lines[0].turn).toBeNull()
 expect(group.lines[1]).toMatchObject({missing:false,turn:{efficiency:0,kg:0}})
 expect(group.lines[2]).toMatchObject({missing:true,turn:undefined})
 expect(group.lines[3].turn.efficiency).toBe(97)
 expect(row.turnRows).toHaveLength(2)
})
it('renders shift detail in exactly two pages and refuses an overcrowded query without shrinking away legibility',async()=>{
 const report=fixture()
 const row={label:'OE 3 · A',lot:'143',title:12.5,kind:'Liso',route:'Con pasador',shifts:['A','C'],rpm:90000,alpha:5.3,efficiency:92,cvm:12,cardaDelivery:{min:100.4,max:119.6},usterEvidence:[],tensorEvidence:[],usterStatus:'Sin ensayo',tensorStatus:'Pendiente',turnRows:[{shift:'A',efficiency:0,kg:0,cardaDelivery:{min:100.4,max:119.6}},{shift:'C',efficiency:97}]}
 report.detail=[row]
 const doc=await createHilanderiaPdf(report,{},assets)
 expect(doc.getNumberOfPages()).toBe(2)
 report.detail=Array.from({length:12},()=>row)
 await expect(createHilanderiaPdf(report,{},assets)).rejects.toThrow('dos páginas')
})
