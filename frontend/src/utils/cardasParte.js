export const cardasMetrics=[{key:'cvm',label:'CVm %'},{key:'u',label:'U %'},{key:'cvm1',label:'CVm 1 m'},{key:'cvm3',label:'CVm 3 m'},{key:'cvm10',label:'CVm 10 m'},{key:'titleAvg',label:'Título promedio'},{key:'titleCv',label:'CV del título %'}]
export const cardasNumber=(v,digits=2)=>v===null||v===undefined?'—':Number(v).toLocaleString('es-AR',{minimumFractionDigits:digits,maximumFractionDigits:digits})
export const deliveryText=value=>{
  if(value?.min===null||value?.min===undefined)return '—'
  const min=cardasNumber(value.min,0),max=cardasNumber(value.max,0)
  return min===max?min:`${min}–${max}`
}
export const traceDeliveryText=row=>row?.cardaDelivery?deliveryText(row.cardaDelivery):cardasNumber(row?.cardaKgH,0)
export function trialDeliveryText(trial,isDrawFrame=false){
  const value=isDrawFrame?trial?.speedMmin:trial?.deliveryKgH
  return trial?.sampleCount>0&&Number.isFinite(Number(value))&&Number(value)>0?`${cardasNumber(value,0)} ${isDrawFrame?'m/min':'kg/h'}`:''
}
export const trialValue=(trial,key)=>!trial?null:['titleAvg','titleCv'].includes(key)?trial[key]:trial.metrics[key]
export function cardasReading(data,limit=4) {
  if(!data)return 'Sin información de cardas para esta consulta.'
  const paragraphs=[]
  if(data.productionError||data.labError)paragraphs.push('La consulta está incompleta: falta información de '+[data.productionError?'producción':'',data.labError?'laboratorio':''].filter(Boolean).join(' y ')+'.')
  const trials=[];const trajectories=[]
  for(const matrix of data.matrices.filter(m=>!m.isDrawFrame))for(const shift of matrix.shifts)for(const machine of matrix.machines){
    const series=shift.rounds.map(r=>r.cells[machine]).filter(Boolean)
    trials.push(...series)
    if(series.length>1)trajectories.push({machine,shift:shift.shift,first:series[0],last:series.at(-1)})
  }
  const valid=trials.filter(t=>t.metrics.cvm!==null),outside=valid.filter(t=>t.metrics.cvm>limit)
  const machines=[...new Set(outside.map(t=>`Carda ${t.carda}`))]
  if(!valid.length)paragraphs.push('No hay mediciones de CVm de cardas disponibles para evaluar el día.')
  else if(outside.length)paragraphs.push(`${outside.length} de ${valid.length} ensayos de cardas superan la referencia de CVm ${cardasNumber(limit)}%: ${machines.join(', ')}. La irregularidad de masa de la cinta requiere seguimiento por su posible efecto en la regularidad del hilo; no demuestra por sí sola el origen de cortes en OE o defectos de tejido.`)
  else paragraphs.push(`Los ${valid.length} ensayos de cardas con CVm informado quedan dentro de la referencia seleccionada (${cardasNumber(limit)}%). Esto no evalúa otras propiedades de la cinta ni certifica la carga completa del día.`)
  const relevant=trajectories.filter(s=>s.first.metrics.cvm>limit&&!s.last.additional).slice(0,4)
  if(relevant.length)paragraphs.push('Respuesta a los ajustes: '+relevant.map(s=>`Carda ${s.machine}, turno ${s.shift}: CVm ${cardasNumber(s.first.metrics.cvm)} → ${cardasNumber(s.last.metrics.cvm)}%${s.last.metrics.cvm===null?' (último valor pendiente)':s.last.metrics.cvm>limit?' (continúa sobre la referencia)':' (último resultado dentro de referencia)'}`).join('; ')+'.')
  paragraphs.push('La entrega en kg/h se muestra junto a cada turno. Sin mediciones de título y una comparación histórica equivalente no se atribuye el CVm a mayor velocidad: los kg/h también dependen de la masa por metro de cinta.')
  const pending=trials.filter(t=>t.titleCount!==3).length
  if(pending)paragraphs.push(`Título manual pendiente en ${pending} ensayos de cardas; no se evalúa su desvío ni se sustituyen las mediciones por cero.`)
  return paragraphs.join('\n\n')
}

// Preserve the original matrix layout: all equipment columns, rows by shift/type.
export function compactCardasRows(data) {
  const machines=[...new Set((data?.matrices||[]).flatMap(m=>m.machines))].sort((a,b)=>Number(a)-Number(b))
  const rows=[]
  for(const matrix of data?.matrices||[])for(const shift of matrix.shifts){
    for(const round of shift.rounds.length?shift.rounds:[{index:0,label:'Sin ensayo',time:'—',cells:{}}]){
      rows.push({key:`${matrix.key}:${shift.shift}:${round.index}`,family:matrix.family,nominal:matrix.nominal,isDrawFrame:matrix.isDrawFrame,shift:shift.shift,index:round.index,label:round.label,time:round.time,cells:round.cells,deliveries:shift.deliveries})
    }
  }
  rows.sort((a,b)=>a.shift.localeCompare(b.shift)||a.family.localeCompare(b.family)||(a.nominal??0)-(b.nominal??0)||a.index-b.index)
  for(let i=0;i<rows.length;){let end=i+1;while(end<rows.length&&rows[end].shift===rows[i].shift)end++
    const names=[...new Set(rows.slice(i,end).flatMap(r=>Object.values(r.cells).filter(Boolean).map(t=>t.laboratorista||'Sin informar')))]
    rows[i].shiftSpan=end-i;rows[i].laboratoristas=names
    i=end
  }
  return {machines,rows}
}
