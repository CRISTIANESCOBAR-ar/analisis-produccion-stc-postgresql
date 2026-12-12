// Pure calculations shared by API and UI. Recipe quantities are already typed.
export function physicalNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  let s=String(value).trim()
  if(s.includes(',')) s=s.replaceAll('.','').replace(',','.')
  return /^[-+]?\d+(?:\.\d+)?$/.test(s) && Number.isFinite(Number(s)) ? Number(s) : null
}
export const recipeLineKey = r => JSON.stringify([r.process,r.machine,r.item])
export function physicalDiff(base,dev) {
  return [...new Set([...Object.keys(base),...Object.keys(dev)])].sort().map(field=>{
    const a=base[field]??null,b=dev[field]??null,an=physicalNumber(a),bn=physicalNumber(b)
    const same=an!==null&&bn!==null ? an===bn : a===b
    return {field,base:a,development:b,same,delta:an!==null&&bn!==null?bn-an:null}
  })
}
export function versionDiff(kind,before,after) {
  if(!before)return []
  if(kind==='ficha')return physicalDiff(before,after).filter(r=>!r.same).map(r=>({label:r.field,before:r.base,after:r.development}))
  const a=new Map(before.lines.map(r=>[recipeLineKey(r),r])),b=new Map(after.lines.map(r=>[recipeLineKey(r),r])),out=[]
  if(before.name!==after.name)out.push({label:'Nombre',before:before.name,after:after.name})
  for(const key of new Set([...a.keys(),...b.keys()])) {
    const x=a.get(key),y=b.get(key),r=x??y,prefix=`${r.processName} / ${r.itemName}`
    if(!x||!y){out.push({label:prefix,before:x?'Presente':'Ausente',after:y?'Presente':'Ausente'});continue}
    for(const field of Object.keys(x))if(x[field]!==y[field])out.push({label:`${prefix} / ${field}`,before:x[field],after:y[field]})
  }
  return out
}
export function compareArticles(baseFicha,devFicha,baseRecipe,devRecipe,settings={}) {
  const mode=settings.mode??'kg',tolerance=Number(settings.tolerance??1)
  const baseMeters=Number(settings.baseMeters),devMeters=Number(settings.devMeters)
  if(!['kg','meter'].includes(mode)||!Number.isFinite(tolerance)||tolerance<0||tolerance>100) throw Error('Criterio o tolerancia inválidos.')
  if(!Number.isFinite(baseMeters)||!Number.isFinite(devMeters)||baseMeters<=0||devMeters<=0) throw Error('Indicá la base de metros de refuerzos/acabado de ambos artículos.')
  const baseWeight=physicalNumber(baseFicha['PESO/m CRU']),devWeight=physicalNumber(devFicha['PESO/m CRU'])
  if(mode==='kg'&&(!(baseWeight>0)||!(devWeight>0))) throw Error('Falta un peso crudo positivo en las fichas seleccionadas.')
  const factor=mode==='kg'?devWeight/baseWeight:1
  const index=lines=>{
    const m=new Map()
    for(const r of lines) {const key=recipeLineKey(r);if(m.has(key))throw Error('Hay insumos repetidos en una etapa/máquina; revisar su correspondencia antes de comparar.');m.set(key,r)}
    return m
  }
  const a=index(baseRecipe),b=index(devRecipe)
  const rows=[...new Set([...a.keys(),...b.keys()])].sort().map(key=>{
    const x=a.get(key),y=b.get(key),r=x??y
    const initial=/\bINI(?:C|CIAL)?\b/i.test(r.processName)||/INICIAL/i.test(r.processName)
    const basePerMeter=x&&x.quantity!==null?x.quantity/(initial?x.batchMeters:baseMeters):null
    const devPerMeter=y&&y.quantity!==null?y.quantity/(initial?y.batchMeters:devMeters):null
    const comparable=!!x&&!!y&&x.quantityUnit===y.quantityUnit&&basePerMeter!==null&&devPerMeter!==null
    // Initial charges belong to startup volume, not textile weight. Do not
    // generate an automatic proportional target for initial baths.
    const expectedPerMeter=comparable&&!initial?basePerMeter*factor:null
    const deltaPct=expectedPerMeter!==null&&expectedPerMeter!==0?(devPerMeter/expectedPerMeter-1)*100:null
    let status=!x?'Solo desarrollo':!y?'Falta en desarrollo':x.quantity===null||y.quantity===null?'Cantidad sin informar':x.quantityUnit!==y.quantityUnit?'Unidades diferentes':initial?'Revisar baño inicial':expectedPerMeter===0?(devPerMeter===0?'Dentro de tolerancia':'Revisar'):Math.abs(deltaPct)<=tolerance?'Dentro de tolerancia':'Revisar'
    return {key,process:r.process,processName:r.processName,machineName:r.machineName,item:r.item,itemName:r.itemName,initial,base:x??null,development:y??null,basePerMeter,devPerMeter,expectedPerMeter,expectedQuantity:expectedPerMeter===null?null:expectedPerMeter*devMeters,deltaPct,status,
      sequenceDifference:!!x&&!!y&&x.sequence!==y.sequence}
  })
  return {engineVersion:1,mode,factor,baseWeight,devWeight,baseMeters,devMeters,tolerance,physical:physicalDiff(baseFicha,devFicha),rows}
}
