import {oeTraceColor} from './oeTraceColors.js'

const valid=v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v))
const fmt=(v,d=2)=>Number(v).toLocaleString('es-AR',{minimumFractionDigits:d,maximumFractionDigits:d})
const span=(text,bold=false,tone='neutral')=>({text,bold,tone})
const strong=(text,tone='neutral')=>({...span(text,true,tone),nowrap:true})
const label=row=>`${row.label}${valid(row.title)?` Ne ${String(Number(row.title)).replace('.',',')}`:''}${row.kind&&row.kind!=='Sin clasificar'?' '+row.kind:''}`
const heading=text=>[strong(text)]
const worst=(rows,key)=>rows.filter(r=>valid(r[key])).sort((a,b)=>Number(a[key])-Number(b[key]))[0]

// Uses the applied day's snapshot and the same references as the trace table.
// Segments carry formatting; data and observations are never interpreted as HTML.
export function hilanderiaPdfObservations(report){
 const rows=report.detail||[],operational=[heading('Seguimiento OE')],quality=[heading('Calidad del hilo')]
 const efficiency=worst(rows,'efficiency')
 if(efficiency&&oeTraceColor(efficiency,'efficiency',{efficiency:efficiency.efficiency}).tone!=='good'){
  const tone=oeTraceColor(efficiency,'efficiency',{efficiency:efficiency.efficiency}).tone
  operational.push([span(`${label(efficiency)} presenta la menor eficiencia del día: `),strong(`${fmt(efficiency.efficiency,1)} %`,tone),span('.')])
 }else{
  const lowest=rows.flatMap(row=>(row.turnRows||[]).filter(t=>valid(t.efficiency)).map(turn=>({row,turn}))).sort((a,b)=>a.turn.efficiency-b.turn.efficiency)[0]
  if(lowest){const {row,turn}=lowest,tone=oeTraceColor(row,'efficiency',turn).tone
   if(['critical','warning'].includes(tone))operational.push([span(`${label(row)}, turno ${turn.shift}: eficiencia `),strong(`${fmt(turn.efficiency,1)} %`,tone),span('. Revisar ese tramo.')])
  }
 }
 const cuts=rows.flatMap(row=>(row.turnRows||[]).filter(t=>valid(t.cutsKg)&&Number(t.kg)>0).map(turn=>({row,turn})))
  .filter(({row,turn})=>['critical','warning'].includes(oeTraceColor(row,'cutsKg',turn).tone)).sort((a,b)=>b.turn.cutsKg-a.turn.cutsKg)[0]
 if(cuts){
  const {row,turn}=cuts,tone=oeTraceColor(row,'cutsKg',turn).tone
  const summary=turn.shiftSummary,titleChange=summary?.titleChange===true
  const duration=valid(turn.hours)&&turn.hours>0?Number(turn.hours)<1?` en ${fmt(turn.hours*60,0)} min`:` en ${fmt(turn.hours,1)} h`:''
  const note=[span(`${row.label}, turno ${turn.shift} · `)]
  if(titleChange)note.push(strong('Cambio de título','warning'),span('. '))
  note.push(span(`Ne ${String(row.title).replace('.',',')} ${row.kind}: `),strong(`${fmt(turn.cutsKg)} cortes/kg`,tone),span(`${duration}, ${fmt(turn.kg,1)} kg.`))
  if(titleChange&&valid(summary.cutsKg))note.push(span(' Turno completo: '),strong(`${fmt(summary.cutsKg)} cortes/kg`),span('. Seguimiento del arranque y estabilización.'))
  else note.push(span(' Revisar ese tramo.'))
  operational.push(note)
 }
 if(operational.length===1)operational.push([span(rows.length?'Sin desvíos de eficiencia o cortes/kg respecto de las referencias de seguimiento en los registros evaluados.':'Seguimiento basado en la producción y los turnos registrados para el día seleccionado.')])
 const tenacity=rows.filter(r=>valid(r.tenacity)&&['critical','warning'].includes(oeTraceColor(r,'tenacity').tone)).sort((a,b)=>a.tenacity-b.tenacity)
 if(tenacity.length){
  const runs=[span('Tenacidad bajo referencia: ')]
  tenacity.slice(0,3).forEach((r,i)=>runs.push(span(`${i?'; ':''}${r.label}: `),strong(`${fmt(r.tenacity)} cN/tex`,oeTraceColor(r,'tenacity').tone)))
  runs.push(span(`. Referencia crítica: 14,5 cN/tex.${tenacity.length>3?` Otros ${tenacity.length-3} grupos requieren seguimiento en la tabla.`:''}`));quality.push(runs)
 }
 const findings=[['cvm','CVm Liso',' %'],['neps','Neps +200','/km'],['elongation','Elongación',' %']].flatMap(([key,name,unit])=>{
  const candidates=rows.filter(r=>valid(r[key])&&(key!=='cvm'||r.kind==='Liso')).map(row=>({row,tone:oeTraceColor(row,key).tone})).filter(r=>['critical','warning'].includes(r.tone))
   .sort((a,b)=>(a.tone==='critical'?0:1)-(b.tone==='critical'?0:1)||(key==='elongation'?a.row[key]-b.row[key]:b.row[key]-a.row[key]))
  return candidates.length?[{...candidates[0],key,name,unit}]:[]
 }).sort((a,b)=>(a.tone==='critical'?0:1)-(b.tone==='critical'?0:1))
 // Keep the narrative focused; all equipment values remain in the table.
 for(const {row,tone,key,name,unit} of findings.filter(f=>!tenacity.length||f.tone==='critical').slice(0,tenacity.length?1:2))quality.push([span(`${name}, ${label(row)}: `),strong(`${fmt(row[key],key==='neps'?0:2)}${unit}`,tone),span(tone==='critical'?'. Revisar.':'. Requiere seguimiento.')])
 const flame=rows.filter(r=>r.kind==='Flame'&&valid(r.cvm)).sort((a,b)=>b.cvm-a.cvm)[0]
 if(flame){
  const reference=flame.flameReference
  const note=[span(`CVm de ${label(flame)}: `),strong(`${fmt(flame.cvm)} %`)]
  if(reference?.provisional&&valid(reference.median)&&reference.median>0&&reference.sampleCount>0){
   const change=(flame.cvm/reference.median-1)*100
   note.push(span('. Ref. histórica provisional: '),strong(`${fmt(reference.median)} %`),span(` (${reference.sampleCount} ensayos / 28 días). Variación: `),strong(`${change>0?'+':''}${fmt(change,1)} %`),span('.'))
  }else note.push(span('.'))
  quality.push(note)
 }
 if(quality.length===1)quality.push([span(rows.some(r=>['cvm','neps','tenacity','elongation'].some(k=>valid(r[k])))?'Los ensayos disponibles no presentan desvíos respecto de las referencias aplicables de la tabla.':'Evaluación de calidad limitada a los ensayos disponibles del día.')])
 const laboratory=[heading('Laboratorio'),[span('Tensorápido se realiza aproximadamente '),strong('24 horas después del Uster'),span(', por la humectación previa del hilo.')]]
 if(report.warnings?.length)laboratory.push([strong('Consulta parcial. ','warning'),span('Revisar las advertencias de la vista antes de interpretar el panorama.')])
 return [operational,quality,laboratory]
}

export function cardasPdfObservations(data,limit){
 const cardas=[],manuares=[],manuarDetails=[],adjustments=[],follow=[]
 for(const matrix of data?.matrices||[])for(const shift of matrix.shifts)for(const machine of matrix.machines){
  const series=shift.rounds.map(round=>round.cells[machine]).filter(t=>t&&valid(t.metrics?.cvm))
  const target=matrix.isDrawFrame?manuares:cardas
  for(const trial of series)target.push({trial,machine,shift:shift.shift})
  if(!series.length)continue
  const first=series[0],last=series.at(-1),value=Number(last.metrics.cvm)
  if(matrix.isDrawFrame){
   if(series.length>1&&Number(first.metrics.cvm)>limit)manuarDetails.push([span(`Manuar ${Number(machine)}, turno ${shift.shift}: `),strong(`${fmt(first.metrics.cvm)} %`,'critical'),span(' -> '),strong(`${fmt(value)} %`,value>limit?'critical':'good'),span(value>limit?'; continúa sobre referencia.':'; volvió a referencia.')])
   else if(value>limit)manuarDetails.push([span(`Manuar ${Number(machine)}, turno ${shift.shift}: `),strong(`${fmt(value)} %`,'critical'),span('. Revisar.')])
   continue
  }
  if(series.length>1&&Number(first.metrics.cvm)>limit&&!last.additional){
   adjustments.push([span(`Carda ${Number(machine)}, turno ${shift.shift}: `),strong(`${fmt(first.metrics.cvm)} %`,'critical'),span(' -> '),strong(`${fmt(value)} %`,value>limit?'critical':'good'),span(value>limit?'; continúa sobre referencia.':'; volvió a referencia.')])
  }
  if(value>limit)follow.push([span(`Carda ${Number(machine)}, turno ${shift.shift}: último control `),strong(`${fmt(value)} %`,'critical'),span('. Revisar.')])
 }
 const summary=(entries,name,details=null)=>{
  const paragraphs=[heading(name)],outside=entries.filter(r=>Number(r.trial.metrics.cvm)>limit)
  if(!entries.length)return [...paragraphs,[span('Sin ensayos para evaluar el día.')]]
  paragraphs.push([strong(`${outside.length} de ${entries.length} ensayos`,outside.length?'critical':'good'),span(` superan la referencia CVm ${fmt(limit)} %.`)])
  const results=details??outside.map(({trial,machine,shift})=>[span(`Carda ${Number(machine)}, turno ${shift}: `),strong(`${fmt(trial.metrics.cvm)} %`,'critical')])
  paragraphs.push(...results.slice(0,3))
  if(results.length>3)paragraphs.push([span(`Otros ${results.length-3} resultados para seguimiento en la matriz.`)])
  return paragraphs
 }
 const response=[heading('Ajustes y seguimiento'),...adjustments.slice(0,2),...follow.slice(0,2)]
 if(response.length===1)response.push([span(cardas.length?'Sin controles de cardas sobre referencia al cierre de las recorridas.':'Lectura basada en los controles registrados del día.')])
 return [summary(cardas,'Resultado de Cardas'),response,summary(manuares,'Manuares',manuarDetails)]
}

export function layoutObservation(doc,paragraphs,{font,width,size=11.5}){
 const lines=[],lineHeight=size*.44
 let y=0
 for(const [p,paragraph] of paragraphs.entries()){
  let line=[],used=0
  const finish=()=>{while(line.at(-1)?.text===' ')line.pop();if(line.length){lines.push({y,runs:line});y+=lineHeight}line=[];used=0}
  for(const run of paragraph){
   doc.setFont(font,run.bold?'bold':'normal');doc.setFontSize(size)
   for(const token of run.nowrap?[run.text]:run.text.replace(/\s+/g,' ').match(/\S+| /g)||[]){
    if(token===' '&&!line.length)continue
    const w=doc.getTextWidth(token)
    if(used+w>width&&line.length){finish();if(token===' ')continue}
    if(w>width)throw new Error('Una observación no cabe con texto legible en el PDF.')
    line.push({...run,text:token,width:w});used+=w
   }
  }
  finish();if(p<paragraphs.length-1)y+=2
 }
 return {lines,height:y,size}
}
