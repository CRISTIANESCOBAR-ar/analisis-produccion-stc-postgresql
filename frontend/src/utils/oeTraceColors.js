const number=value=>value==null||value===''||!Number.isFinite(Number(value))?null:Number(value)
const low=(value,critical,warning)=>value<critical?'critical':value<warning?'warning':'good'
const high=(value,critical,warning,normal='neutral')=>value>critical?'critical':value>warning?'warning':normal
export const feedingTone=route=>route==='Con pasador'?'blue':route==='Directo'?'green':route==='Ruta contradictoria'?'amber':'gray'

export function oeTraceColor(row,key,turn=null){
  const daily=['cvm','neps','tenacity','elongation'].includes(key)
  const source=turn&&!daily?turn:row
  let value=number(key==='cardaKgH'&&source.cardaDelivery?source.cardaDelivery.max:source[key]),note='',tone='neutral'
  if(value===null)return {tone:'muted',note:'Sin dato válido; no se interpreta como normal.'}
  switch(key){
    case 'efficiency':{
      const shifts=(row.turnRows||[]).map(r=>number(r.efficiency)).filter(v=>v!==null)
      if(!turn&&shifts.length){value=Math.min(...shifts);note=`Color por el turno de menor eficiencia (${value.toFixed(1)}%). `}
      tone=low(value,85,90);note+='Rojo <85%; ámbar <90%; verde ≥90%.';break
    }
    case 'cutsKg':{
      const rounded=Math.round(value*100)/100
      tone=rounded>=.5?'critical':rounded>=.39?'warning':'good';note='Cortes/kg: verde hasta 0,38; ámbar 0,39–0,49; rojo desde 0,50.';break
    }
    case 'cc':tone=high(value,30,15);note='CC: rojo >30; ámbar >15; resto neutro.';break
    case 'joins':tone=high(value,25,15);note='J: rojo >25; ámbar >15; resto neutro.';break
    case 'cardaKgH':tone=value>=110?'critical':value>=100?'warning':'good';note='Entrega: rojo ≥110; ámbar ≥100; verde <100 kg/h. Referencia del contexto de preparación.';break
    case 'cvm':
      if(row.kind!=='Liso'){note='CVm sin umbral absoluto para Flame o tipo sin clasificar.';break}
      tone=high(value,13,12,'good');note='CVm Liso: rojo >13%; ámbar >12%; verde ≤12%.';break
    case 'neps':tone=high(value,700,500,'good');note='Neps +200: rojo >700; ámbar >500; verde ≤500/km.';break
    case 'tenacity':tone=value<14.5?'critical':number(row.title)>=10&&value<16?'warning':'good';note='Tenacidad: rojo <14,5; ámbar <16 para Ne ≥10; resto verde (cN/tex).';break
    case 'elongation':tone=value<6?'warning':'neutral';note='Elongación: ámbar <6%; resto neutro.';break
    case 'preparationSamples':{
      const shifts=turn?1:new Set(row.shifts||[]).size
      const expected=['Con pasador','Directo'].includes(row.route)?shifts*2:0
      if(!expected){note='Sin referencia de muestras para una ruta no identificada.';break}
      tone=value>=expected?'good':value>0?'warning':'critical'
      note=`Referencia de la tabla original: 2 ensayos de preparación por turno (${expected} para esta fila). Verde si alcanza la referencia; ámbar si es parcial; rojo si no hay muestras. Incluye reensayos.`;break
    }
  }
  return {tone,note}
}
