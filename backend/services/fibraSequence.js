import {parseHviNumber as parseCsvNumber} from './hviImportValidation.js'
const num=v=>typeof v==='number'?(Number.isFinite(v)?v:null):parseCsvNumber(v)
import {stockIdentity,weightedProfile,freeStockComparison,comparisonMetrics} from './fibraComparison.js'
const text=v=>String(v??'').trim()
export function buildFiberSequence(stock,plant,standards) {
  const used=plant.rows.filter(r=>r.requirement>0)
  if(!used.length||used.some(r=>r.unmatched||r.stock==null))return {blocked:true,reason:'Falta identificar el stock de todos los componentes de la mezcla vigente.'}
  const currentLoads=Math.max(0,Math.min(...used.map(r=>Math.floor(r.stock/r.requirement))))
  const demand=new Map(used.map(r=>[r.key,r.requirement*currentLoads]))
  const sources=stock.filter(r=>text(r.DESTINO)==='D')
  for(const [key,qty] of demand)if(qty>0&&sources.filter(r=>stockIdentity(r)===key).length!==1)return {blocked:true,reason:'Hay componentes con varios registros de stock; falta identificar de cuál se descontará la carga.'}
  const rows=[],remainingStock=[]
  for(const r of sources) {
    const physical=num(r['QTDE ESTOQUE']),available=num(r['SALDO DISPONIVEL']),consumed=demand.get(stockIdentity(r))||0
    if(physical==null||!Number.isInteger(physical)||physical<0||consumed>physical)return {blocked:true,reason:'Cantidades de stock inválidas para descontar la mezcla vigente.'}
    const unit=physical>0&&num(r.PESO)>0?num(r.PESO)/physical:num(r.PESO_MEDIO)
    const after=physical-consumed,known=Number.isFinite(unit)&&unit>0
    // Lower: reservations remain in force. Upper: this consumption can fulfil reservations.
    // Without reservation identity neither interpretation is silently chosen as actual free stock.
    const freeMin=available==null?null:Math.max(0,Math.min(after,available-consumed))
    const freeMax=available==null?null:Math.max(0,Math.min(after,available))
    rows.push({key:`${stockIdentity(r)}:${rows.length}`,producer:text(r.PRODUTOR),lot:text(r.LOTE),before:physical,consumed,after,
      beforeKg:physical===0?0:known?physical*unit:null,consumedKg:consumed===0?0:known?consumed*unit:null,afterKg:after===0?0:known?after*unit:null,
      freeMin,freeMax,freeMinKg:freeMin===0?0:known&&freeMin!=null?freeMin*unit:null,freeMaxKg:freeMax===0?0:known&&freeMax!=null?freeMax*unit:null,
      reportedAvailable:available,reserved:num(r['QTDE RESERV'])})
    remainingStock.push({...r,'QTDE ESTOQUE':after,'SALDO DISPONIVEL':after,PESO:known?after*unit:null,PESO_MEDIO:known?unit:null})
  }
  const total=field=>rows.every(r=>r[field]!=null)?rows.reduce((s,r)=>s+r[field],0):null
  const components=remainingStock.filter(r=>r['QTDE ESTOQUE']>0).map(r=>({kg:r.PESO,values:Object.fromEntries(comparisonMetrics.map(k=>[k,num(r[k])]))}))
  const recipe=plant.composition.map(c=>({QTDE:c.bales}))
  const projection=freeStockComparison(remainingStock,recipe,standards,{basis:'physical-remnant'})
  const remnantHvi=weightedProfile(components)
  return {blocked:false,currentLoads,stockKg:total('beforeKg'),consumedKg:total('consumedKg'),remainingKg:total('afterKg'),
    freeMinKg:total('freeMinKg'),freeMaxKg:total('freeMaxKg'),reservationStatus:'unreconciled',rows:rows.sort((a,b)=>a.lot.localeCompare(b.lot,'es-AR',{numeric:true})||a.producer.localeCompare(b.producer)),remnantHvi,projection,
    projectedLoads:projection.totalLoads??null,projectedKg:projection.totalKg??null}
}
