import { optimizeBlend } from './blend-poc/optimizer.js'
import { parseHviNumber as parseCsvNumber } from './hviImportValidation.js'
const num=v=>typeof v==='number'?(Number.isFinite(v)?v:null):parseCsvNumber(v)
const text=v=>String(v??'').trim()
export const comparisonMetrics=['STR','UHML','ELG','SF','UI']
export const stockIdentity=r=>JSON.stringify([text(r.PRODUTOR||r.NOME_PRODUTOR).toUpperCase(),text(r.LOTE),text(r.DESTINO),text(r.TP),text(r.CLASSIF||r.CLASSIFIC),text(r.TAM),text(r.PILHA)])
const field=p=>p==='LEN'?'UHML':p==='+b'?'PLUS_B':p
export function explainTargetConstraints(stock,rules,size) {
  const eligible=stock.filter(c=>rules.every(r=>{const v=c[field(r.parametro)];return (r.limite_min_absoluto==null||v>=Number(r.limite_min_absoluto))&&(r.limite_max_absoluto==null||v<=Number(r.limite_max_absoluto))}))
  const caps=[null,...rules.filter(r=>r.rango_tol_min!=null&&r.rango_tol_max!=null&&r.porcentaje_min_ideal!=null)]
  const proofs=[]
  for(const r of rules)for(const [limit,direction] of [[r.valor_ideal_min,1],[r.promedio_objetivo_max,-1]]) {
    if(limit==null)continue
    for(const cap of caps) {
      const a=[],b=[]
      for(const c of eligible) {
        const score=(c.PESO/c.QTDE_ESTOQUE)*direction*(c[field(r.parametro)]-Number(limit))
        const bucket=cap&&c[field(cap.parametro)]>=Number(cap.rango_tol_min)&&c[field(cap.parametro)]<=Number(cap.rango_tol_max)?b:a
        for(let i=0;i<c.QTDE_ESTOQUE;i++)bucket.push(score)
      }
      const prefix=values=>{values.sort((x,y)=>y-x);const p=[0];for(const v of values)p.push(p.at(-1)+v);return p}
      const pa=prefix(a),pb=prefix(b),capCount=cap?Math.floor(size*(100-Number(cap.porcentaje_min_ideal))/100):0
      let best=-Infinity
      for(let k=0;k<=Math.min(capCount,b.length,size);k++)if(size-k<=a.length)best=Math.max(best,pa[size-k]+pb[k])
      if(Number.isFinite(best)&&best < -1e-7) {
        proofs.push({parameter:r.parametro,target:Number(limit),direction:direction===1?'min':'max',constraint:cap?.parametro||'stock',maxToleranceBales:cap?capCount:null,
          message:`${r.parametro} ${direction===1?'≥':'≤'} ${Number(limit).toLocaleString('es-AR')}: no se alcanza con el stock elegible${cap?` y el máximo de ${capCount} fardos en tolerancia de ${cap.parametro}`:''}, aun antes de aplicar las demás restricciones.`})
        break
      }
    }
  }
  return proofs
}
export function weightedProfile(components) {
  const total=components.reduce((s,c)=>s+(c.kg>0?c.kg:0),0)
  const completeWeights=components.every(c=>Number.isFinite(c.kg)&&c.kg>=0)
  return Object.fromEntries(comparisonMetrics.map(metric=>{
    const covered=components.filter(c=>c.kg>0&&Number.isFinite(c.values[metric]))
    const weight=covered.reduce((s,c)=>s+c.kg,0)
    return [metric,{value:weight?covered.reduce((s,c)=>s+c.kg*c.values[metric],0)/weight:null,coverage:completeWeights&&total?weight/total:0}]
  }))
}
export function freeStockComparison(stock,recipe,standards,{basis='free-current'}={}) {
  const rules=standards?.rules
  if(!rules?.length)return {points:[],notice:'Sin reglas del optimizador disponibles para proyectar.'}
  const blendSize=recipe.reduce((s,r)=>s+(num(r.QTDE)||0),0)
  const required=[...new Set([...comparisonMetrics,...rules.map(r=>field(r.parametro))])]
  let deficits=0,excluded=0
  const candidates=[]
  for(const row of stock.filter(r=>text(r.DESTINO)==='D')) {
    const available=num(row['SALDO DISPONIVEL']),physical=num(row['QTDE ESTOQUE'])
    if(available<0)deficits++
    if(!(available>0&&physical>0))continue
    const count=Math.floor(Math.min(available,physical)),average=num(row.PESO)>0 ? num(row.PESO)/physical : num(row.PESO_MEDIO)
    const values=Object.fromEntries(required.map(k=>[k,num(k==='PLUS_B'?(row['+b']??row.PLUS_B):row[k])]))
    if(!(average>0)||required.some(k=>!Number.isFinite(values[k]))){excluded++;continue}
    candidates.push({...values,_lotId:`stock-${candidates.length}`,PRODUTOR:text(row.PRODUTOR),LOTE:text(row.LOTE),QTDE_ESTOQUE:count,PESO:count*average,PESO_MEDIO:average,TAM:row.TAM,TP:row.TP,CLASSIF:row.CLASSIF})
  }
  const policy={engine:'stc-mezclas-poc',algorithm:'stability-strict',name:'Golden Batch Estricto (norma respetada)',blendSize,groupSmallLots:false,basis,activeParameters:rules.map(r=>r.parametro)}
  const baseNote=basis==='physical-remnant'?'Sobre el remanente físico después de las cargas de la mezcla vigente. Reservas sin conciliar: no se presume que todo esté libre.':'Alternativa con saldo libre actual, sin volver a descontar reservas ni las cargas físicas del resumen.'
  const availabilityNote=basis==='physical-remnant'?'Los saldos libres y reservas originales se conservan en el análisis separado.':`${deficits} lote(s) con saldo negativo excluidos del consumo.`
  const notice=`Golden Batch Estricto de la PoC: ${blendSize} fardos por carga, igual a la última mezcla activa. Lotes y restos separados, sin agrupación. ${baseNote} Todas las reglas configuradas activas. ${availabilityNote} ${excluded} lote(s) sin datos completos. No implica continuidad del lote de hilandería.`
  if(!Number.isInteger(blendSize)||blendSize<=0||!candidates.length)return {points:[],policy,notice:`${notice} No hay una carga completa calculable.`}
  if(candidates.reduce((s,r)=>s+r.QTDE_ESTOQUE,0)>20000)return {points:[],policy,notice:`${notice} Stock demasiado grande para esta vista interactiva.`}
  const settings=Object.fromEntries(rules.map(r=>[field(r.parametro),{target:true,hardCap:true,tolerance:true}]))
  let result
  try{result=optimizeBlend(candidates,rules,settings,blendSize,'stability-strict')}catch{return {points:[],policy,notice:`${notice} El optimizador no obtuvo un plan verificable.`}}
  const points=[]
  for(const block of (result.columnasMezcla||[]).slice(0,6)) {
    const components=[]
    for(const row of result.plan||[]) {
      const qty=Number(row.mezclas?.[block])||0
      if(qty<=0)continue
      const source=candidates.find(c=>c._lotId===row._lotId)
      if(source)components.push({qty,kg:qty*source.PESO/source.QTDE_ESTOQUE,values:source})
    }
    const hvi=weightedProfile(components),issues=[]
    // Defense in depth: the PoC enforces targets during search; check again before plotting.
    for(const r of rules) {
      const k=field(r.parametro),kg=components.reduce((s,c)=>s+c.kg,0)
      const avg=kg?components.reduce((s,c)=>s+c.kg*c.values[k],0)/kg:null
      if(r.valor_ideal_min!=null&&avg<Number(r.valor_ideal_min)-1e-9)issues.push(`${r.parametro}: promedio bajo`)
      if(r.promedio_objetivo_max!=null&&avg>Number(r.promedio_objetivo_max)+1e-9)issues.push(`${r.parametro}: promedio alto`)
    }
    if(components.reduce((s,c)=>s+c.qty,0)!==blendSize)issues.push('Carga incompleta')
    points.push({label:block,kind:'projection',hvi,kg:components.reduce((s,c)=>s+c.kg,0),loads:result.estadisticas?.[block]?.mezclasBloque||1,valid:!issues.length,issues})
  }
  const remaining=(result.plan||[]).map(r=>({id:r._lotId,producer:r.PRODUTOR,lot:r.LOTE,available:r.Stock,used:r.Usados,remaining:r.Sobrante,reason:r.MotivoLogistico||r.MotivoC||''}))
  const totalLoads=(result.columnasMezcla||[]).reduce((sum,id)=>sum+(result.estadisticas?.[id]?.mezclasBloque||1),0)
  const totalKg=remaining.reduce((sum,r)=>{const c=candidates.find(c=>c._lotId===r.id);return sum+(c?c.PESO/c.QTDE_ESTOQUE*r.used:0)},0)
  const constraints=!totalLoads?explainTargetConstraints(candidates,rules,blendSize):[]
  return {points,policy,remaining,totalLoads,totalKg,constraints,notice:points.length?notice:`${notice} La búsqueda no encontró bloques que cumplan las reglas activas.`,diagnostics:result.diagnostics||null,blendSize}
}
