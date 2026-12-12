// Delivery must carry an explicit kg/hour unit in the original PAR observation.
export function cardaDelivery(family, observation) {
  if (!/CARDA|RIETER|TR[UÜ]TZSCHLER/i.test(String(family ?? '')) || /MANUAR|PASADOR|DRAW FRAME/i.test(String(family ?? ''))) return null
  const match=String(observation??'').match(/(?<![\d.,-])(-?\d+(?:[.,]\d+)?)\s*kg\s*\/\s*(?:horas?|hs?)\b/i)
  const value=match?Number(match[1].replace(',','.')):null
  return Number.isFinite(value)&&value>0?value:null
}
export function deliveryRange(values) {
  const rates=values.filter(v=>Number.isFinite(v)&&v>0)
  return {min:rates.length?Math.min(...rates):null,max:rates.length?Math.max(...rates):null,values:[...new Set(rates)].sort((a,b)=>a-b)}
}
