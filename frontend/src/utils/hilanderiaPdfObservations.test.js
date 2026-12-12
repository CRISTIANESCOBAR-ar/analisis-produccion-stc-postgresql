import {expect,it} from 'vitest'
import {hilanderiaPdfObservations,cardasPdfObservations,layoutObservation} from './hilanderiaPdfObservations.js'

const allText=columns=>columns.flat(2).map(r=>r.text).join('')
const runs=columns=>columns.flat(2)
const report=()=>({options:{end:'2026-12-10'},warnings:[],detail:[
 {machine:9,label:'OE 9 · U',title:7,kind:'Liso',efficiency:24.6,turnRows:[]},
 {machine:7,label:'OE 7 · U',title:10,kind:'Liso',efficiency:66,turnRows:[{shift:'B',hours:.5,cutsKg:2.91,kg:56.7,shiftSummary:{titleChange:true,cutsKg:274/938.1}}]},
 {machine:7,label:'OE 7 · U',title:9.5,kind:'Flame',cvm:15.41,flameReference:{median:15.749,sampleCount:3,provisional:true},turnRows:[{shift:'B'}]},
 {label:'OE 3 · A',title:12.5,kind:'Liso',tenacity:13.46,turnRows:[]},
 {label:'OE 3 · B',title:12.5,kind:'Liso',tenacity:13.13,turnRows:[]}
]})

it('highlights real critical values and their units, retaining the small-production context and separate titles',()=>{
 const r=report(),before=JSON.stringify(r),columns=hilanderiaPdfObservations(r),text=allText(columns)
 for(const value of ['24,6 %','2,91 cortes/kg','13,46 cN/tex','13,13 cN/tex'])expect(runs(columns)).toContainEqual(expect.objectContaining({text:value,bold:true,tone:'critical'}))
 expect(text).toContain('56,7 kg');expect(text).toContain('Ne 10 Liso');expect(text).toContain('Ne 9,5 Flame')
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'15,41 %',bold:true,tone:'neutral'}))
 expect(text).toContain('24 horas después del Uster');expect(text).toContain('humectación')
 expect(text).toContain('30 min');expect(text).toContain('Turno completo: 0,29 cortes/kg')
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'Cambio de título',bold:true,tone:'warning'}))
 expect(text).toContain('histórica provisional: 15,75 % (3 ensayos / 28 días). Variación: -2,2 %')
 expect(text).not.toMatch(/genealogía|kg\/h cardas:|comparar con una referencia propia/)
 expect(text).not.toMatch(/Sin ensayo|Pendiente|sin registros|07049|003335/)
 expect(JSON.stringify(r)).toBe(before)
})
it('does not mark a title transition from a different side or invent a historical baseline',()=>{
 const r=report();delete r.detail[1].turnRows[0].shiftSummary;delete r.detail[2].flameReference
 const columns=hilanderiaPdfObservations(r),text=allText(columns)
 expect(text).not.toContain('Cambio de título');expect(text).not.toContain('Turno completo')
 expect(text).not.toContain('histórica provisional');expect(text).not.toContain('15,75')
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'2,91 cortes/kg',tone:'critical'}))
})
it('recalculates observations for a different selected day and never carries previous equipment findings forward',()=>{
 const r={options:{end:'2026-12-11'},warnings:[],detail:[{label:'OE 8 · U',machine:8,title:10.25,kind:'Liso',efficiency:88,tenacity:15.5,turnRows:[]}]}
 const columns=hilanderiaPdfObservations(r),text=allText(columns)
 expect(text).toContain('OE 8 · U');expect(text).not.toContain('OE 9');expect(text).not.toContain('13,46')
 expect(text).toContain('Ne 10,25')
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'88,0 %',bold:true,tone:'warning'}))
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'15,50 cN/tex',bold:true,tone:'warning'}))
 expect(runs(columns).some(r=>r.tone==='critical')).toBe(false)
})
it('uses existing thresholds for other important values and does not apply plain-yarn CVm to Flame',()=>{
 const columns=hilanderiaPdfObservations({detail:[{label:'OE 8',title:10,kind:'Liso',cvm:13.1,neps:701,turnRows:[]},{label:'OE 7',title:9.5,kind:'Flame',cvm:20,turnRows:[]}]} )
 for(const value of ['13,10 %','701/km'])expect(runs(columns)).toContainEqual(expect.objectContaining({text:value,tone:'critical',bold:true}))
 expect(runs(columns)).toContainEqual(expect.objectContaining({text:'20,00 %',tone:'neutral'}))
})
it('retains critical turn efficiency even when its daily average is good, including real zeros',()=>{
 const text=allText(hilanderiaPdfObservations({detail:[{label:'OE 8',efficiency:95,turnRows:[{shift:'A',efficiency:0}]}]}))
 expect(text).toContain('turno A: eficiencia 0,0 %');expect(text).not.toContain('Sin desvíos')
})
it('does not describe absent assays as normal, enumerate missing parameters or invent zeros',()=>{
 const r={detail:[],warnings:['fuente no disponible']},columns=hilanderiaPdfObservations(r)
 expect(allText(columns)).toContain('Consulta parcial')
 expect(allText(columns)).not.toMatch(/Sin desvíos|no presentan desvíos|0,00|Sin ensayo|Pendiente/)
})
it('wraps mixed-weight text within its column and keeps highlighted measurements and units together',()=>{
 let size=11.5
 const doc={setFont(){},setFontSize(v){size=v},getTextWidth(t){return t.length*size*.16}}
 const layout=layoutObservation(doc,[[{text:'Tenacidad: '},{text:'13,46 cN/tex',bold:true,tone:'critical',nowrap:true},{text:'. Revisar el proceso.'}]],{font:'Ubuntu',width:42})
 expect(layout.lines.length).toBeGreaterThan(1)
 for(const line of layout.lines)expect(line.runs.reduce((sum,r)=>sum+r.width,0)).toBeLessThanOrEqual(42)
 expect(layout.lines.flatMap(l=>l.runs)).toContainEqual(expect.objectContaining({text:'13,46 cN/tex',tone:'critical',bold:true}))
})
it('summarizes Cardas and Manuares separately, highlights high CVm and distinguishes corrected from persistent results',()=>{
 const trial=(v,carda)=>({metrics:{cvm:v},carda,titleCount:0})
 const data={matrices:[{machines:['16','9'],shifts:[{shift:'B',rounds:[{cells:{16:trial(4.13,16)}},{cells:{16:trial(3.48,16)}}]},{shift:'C',rounds:[{cells:{9:trial(4.03,9)}}]}]},{isDrawFrame:true,machines:['2'],shifts:[{shift:'C',rounds:[{cells:{2:trial(4.05,2)}}]}]}]}
 const notes=cardasPdfObservations(data,4),text=allText(notes)
 expect(text).toContain('2 de 3 ensayos superan la referencia CVm 4,00 %')
 expect(text).toContain('Carda 16, turno B: 4,13 % -> 3,48 %; volvió a referencia')
 expect(text).toContain('Carda 9, turno C: último control 4,03 %. Revisar')
 expect(text).toContain('Manuar 2, turno C: 4,05 %')
 expect(runs(notes)).toContainEqual(expect.objectContaining({text:'4,13 %',tone:'critical',bold:true}))
 expect(runs(notes)).toContainEqual(expect.objectContaining({text:'3,48 %',tone:'good',bold:true}))
 expect(text).not.toMatch(/genealogía|Título manual|simultaneidad|masa por metro|Los rangos|m\/min|sustitu/)
 const revised=allText(cardasPdfObservations(data,4.2))
 expect(revised).toContain('0 de 3 ensayos superan la referencia CVm 4,20 %')
 expect(revised).not.toContain('último control 4,03')
})
it('does not turn absent Cardas controls into a zero-valued result',()=>{
 const text=allText(cardasPdfObservations({matrices:[]},4))
 expect(text).toContain('Sin ensayos para evaluar el día')
 expect(text).not.toMatch(/0 de 0|0,00|volvió a referencia/)
})
it('shows Manuar adjustments and the final control, keeps the initial exceedance count and follows unresolved controls',()=>{
 const trial=cvm=>({metrics:{cvm}})
 const data={matrices:[{isDrawFrame:true,machines:['3'],shifts:[{shift:'A',rounds:[{cells:{3:trial(4.25)}},{cells:{3:null}},{cells:{3:trial(3.91)}}]},{shift:'B',rounds:[{cells:{3:trial(4.3)}},{cells:{3:trial(4.1)}}]}]}]}
 const notes=cardasPdfObservations(data,4),text=allText(notes)
 expect(text).toContain('3 de 4 ensayos superan la referencia CVm 4,00 %')
 expect(text).toContain('Manuar 3, turno A: 4,25 % -> 3,91 %; volvió a referencia.')
 expect(text).toContain('Manuar 3, turno B: 4,30 % -> 4,10 %; continúa sobre referencia.')
 expect(runs(notes)).toContainEqual(expect.objectContaining({text:'3,91 %',tone:'good',bold:true}))
 expect(runs(notes)).toContainEqual(expect.objectContaining({text:'4,25 %',tone:'critical',bold:true}))
 expect(runs(notes)).toContainEqual(expect.objectContaining({text:'4,10 %',tone:'critical',bold:true}))
})
