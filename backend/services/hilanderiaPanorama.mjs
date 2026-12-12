import { plantDay, shiftDay } from './telaresRevision.mjs'
import { validDay } from './partidasTelar.mjs'
import { sqlParseDate, sqlParseNumberIntl } from './metricasAnalisisService.mjs'
import { buildQueries } from './partePlanta.mjs'
import { buildCardasOverview, productiveShift } from './cardasParte.mjs'
import { analizarEvolucionOE } from './causaRaiz/evolucionOE.mjs'
import { machineInfo } from '../../shared/plantaLabels.js'
import { cardaDelivery,deliveryRange } from '../../shared/cardaDelivery.js'

const text = v => String(v ?? '').trim()
const num = v => v == null || text(v) === '' || !Number.isFinite(Number(v)) ? null : Number(v)
const total = (rs, key) => { const valid = rs.map(r => num(r[key])).filter(v => v !== null); return valid.length ? valid.reduce((a,b) => a+b,0) : null }
const weighted = (rs, key, weight) => {
  const valid = rs.filter(r => num(r[key]) !== null && num(r[weight]) > 0)
  return valid.length ? valid.reduce((s,r) => s+Number(r[key])*Number(r[weight]),0)/total(valid,weight) : null
}
export function panoramaOptions(input = {}) {
  const today = plantDay(), end = input.end ?? shiftDay(today,-1)
  if (!validDay(end) || end >= today) throw new Error('Selecciona un día cerrado, hasta ayer.')
  return { end, start: shiftDay(end,-6), today, expectedTensorDay: shiftDay(end,1) }
}
export function panoramaQueries(o) {
  const n = col => sqlParseNumberIntl(`btrim("${col}"::text)`)
  const date = `CASE WHEN btrim(data_producao) ~ '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2}($| )' THEN to_date(split_part(btrim(data_producao),' ',1),'DD/MM/YY') ELSE ${sqlParseDate('btrim(data_producao)')} END`
  const cardas = buildQueries(o.end)
  const queries={
    oe: { text: `WITH source AS (SELECT ${date} AS day,btrim(maquina) AS machine,btrim(lado) AS side,btrim(turno) AS shift,
      btrim("LOTE PRODUC") AS lot,btrim("TÍTULO") AS title,"DESC ITEM" AS description,btrim(item) AS item,
      ${n('PROD INFORMADA')} AS kg,${n('CORT NAT')} AS cuts,${n('EFIC CALCULADA')} AS efficiency,${n('tempo')} AS hours,${n('rpm')} AS rpm,
      ${n('alfa')} AS alpha,${n('CCp C+')} AS ccp,${n('CCm C-')} AS ccm,${n('JP (P+)')} AS jp,${n('JM (P-)')} AS jm
      FROM tb_produccion_oe WHERE btrim(filial)='05') SELECT *,day::text AS day FROM source WHERE day BETWEEN $1::date AND $2::date`, values:[o.start,o.end] },
    uster: { text: `SELECT e.testnr,e.maquina AS machine,e.lote AS lot,e.titulo_nominal AS title,e.fecha_ensayo::date::text AS day,p.obs,p.pasador,
      AVG(t.cvm_percent) AS cvm,COUNT(t.cvm_percent)::int AS cvm_count,AVG(t.neps_200_km) AS neps,COUNT(t.neps_200_km)::int AS neps_count
      FROM vw_uster_ensayos e JOIN tb_uster_par p USING(testnr) LEFT JOIN tb_uster_tbl t USING(testnr)
      WHERE e.fecha_ensayo::date=$1::date GROUP BY e.testnr,e.maquina,e.lote,e.titulo_nominal,e.fecha_ensayo::date,p.obs,p.pasador`,values:[o.end] },
    tensor: { text: `SELECT e.testnr,e.uster_testnr,e.fecha_ensayo::date::text AS day,
      AVG(t.tenacidad) AS tenacity,COUNT(t.tenacidad)::int AS tenacity_count,AVG(t.elongacion) AS elongation,COUNT(t.elongacion)::int AS elongation_count
      FROM vw_tensorapid_ensayos e JOIN vw_uster_ensayos u ON u.testnr=e.uster_testnr LEFT JOIN tb_tensorapid_tbl t ON t.testnr=e.testnr
      WHERE u.fecha_ensayo::date=$1::date AND e.fecha_ensayo::date BETWEEN $1::date AND $2::date
      GROUP BY e.testnr,e.uster_testnr,e.fecha_ensayo::date`,values:[o.end,o.today] },
    cardasProduction: { text:cardas.cardas.sql,values:cardas.cardas.values },
    cardasLab: { text:cardas.cardasLab.sql,values:cardas.cardasLab.values },
  }
  queries.usterHistory={text:queries.uster.text.replace('WHERE e.fecha_ensayo::date=$1::date','WHERE e.fecha_ensayo::date BETWEEN $1::date AND $2::date'),values:[shiftDay(o.end,-28),shiftDay(o.end,-1)]}
  return queries
}
export function oeIdentity(value) {
  const raw=text(value).toUpperCase(), match=raw.match(/^0*(\d{1,2})\s*(LP|LIM?|U)?$/)
  const info=machineInfo(match ? match[1] : raw,'oe')
  return { machine:info.recognized && info.sector==='oe' ? info.number : null, side:match?.[2] === 'LP' ? 'A' : /^LI/.test(match?.[2]||'') ? 'B' : match?.[2] === 'U' ? 'U' : '' }
}
export function lotIdentity(value) {
  const raw=text(value), match=raw.match(/^[A-Za-z]+[-\s]+(\d+)(?:[-\s]|$)/)
  const numeric=match?.[1] || (/^\d+$/.test(raw)?raw:null)
  return numeric ? numeric.replace(/^0+(?=\d)/,'') : null
}
const titleIdentity = v => { const raw=text(v).split('/')[0].replace(',','.'); return /^\d+(\.\d+)?$/.test(raw) && Number(raw)>0 ? Number(raw) : null }
const yarnKind = v => /FLAM[EÉ]|FANTAS|\bFANTA\s+SUAVE\b/i.test(text(v)) ? 'Flame' : /NEC|LISO|NORMAL/i.test(text(v)) ? 'Liso' : 'Sin clasificar'
const route = v => /^(si|sí|s)$/i.test(text(v)) ? 'Con pasador' : /^(no|n)$/i.test(text(v)) ? 'Directo' : null
const unique = values => [...new Set(values.filter(v => v != null && v !== ''))]
const combined=(rs,a,b)=>total(rs.map(r=>({value:num(r[a])===null&&num(r[b])===null?null:(num(r[a])??0)+(num(r[b])??0)})),'value')
function operational(rs){
  const valid=rs.filter(r=>num(r.kg)>0&&num(r.cuts)!==null&&Number(r.cuts)>=0)
  return {hours:total(rs.filter(r=>num(r.hours)>=0),'hours'),kg:total(rs.filter(r=>num(r.kg)>=0),'kg'),cuts:total(valid,'cuts'),cutsKg:total(valid,'kg')>0?total(valid,'cuts')/total(valid,'kg'):null,
    efficiency:weighted(rs.filter(r=>num(r.efficiency)>=0&&num(r.efficiency)<=100),'efficiency','hours'),rpm:weighted(rs,'rpm','hours'),alpha:weighted(rs,'alpha','hours'),cc:combined(rs,'ccp','ccm'),joins:combined(rs,'jp','jm')}
}
const assaySettings=r=>text(r.obs).replace(/\s+/g,' ').toUpperCase()
function flameReference(g,assays,history,o){
  if(g.kind!=='Flame'||!g.machine||!g.title||!assays.length)return null
  const start=shiftDay(o.end,-28),end=shiftDay(o.end,-1)
  const matching=history.filter(r=>r.machine===g.machine&&r.title===g.title&&r.kind==='Flame'&&r.day>=start&&r.day<=end&&num(r.cvm)>0&&num(r.cvm_count)>0&&assays.some(a=>a.side===r.side&&route(a.pasador)===route(r.pasador)&&assaySettings(a)===assaySettings(r)))
  const values=matching.map(r=>Number(r.cvm)).sort((a,b)=>a-b),middle=Math.floor(values.length/2)
  return values.length?{median:values.length%2?values[middle]:(values[middle-1]+values[middle])/2,sampleCount:values.length,start,end,provisional:true,assays:matching.map(r=>({testnr:r.testnr,day:r.day,cvm:Number(r.cvm)}))}:null
}
function preparationContext(sources,shifts,feeding,day){
  const routeKnown=['Con pasador','Directo'].includes(feeding)
  const labs=(sources.cardasLab?.rows||[]).filter(r=>{
    const timing=productiveShift(r.epoch)
    return routeKnown&&timing?.day===day&&shifts.includes(timing.shift)&&num(r.samples)>0&&
      (feeding==='Con pasador'?/MANUAR|PASADOR|DRAW FRAME/i.test(r.machine_family||''):/RIETER/i.test(r.machine_family||''))
  })
  // Same PAR source as the control matrix, scoped by family and productive shift.
  const rates=(sources.cardasLab?.error?[]:sources.cardasLab?.rows||[]).filter(r=>{
    const timing=productiveShift(r.epoch)
    return routeKnown&&timing?.day===day&&shifts.includes(timing.shift)&&num(r.samples)>0&&(feeding==='Con pasador'?/TR[UÜ]TZSCHLER/i.test(r.machine_family||''):/RIETER/i.test(r.machine_family||''))
  }).map(r=>cardaDelivery(r.machine_family,r.obs)).filter(v=>v!==null)
  return {cardaKgH:rates.length?rates.reduce((a,b)=>a+b,0)/rates.length:null,cardaDelivery:{...deliveryRange(rates),source:'PAR'},preparationSamples:routeKnown&&!sources.cardasLab?.error?labs.length:null,
    preparationEvidence:labs.map(r=>({testnr:`${r.source_prefix}_${r.testnr}`,family:r.machine_family,machine:r.maschnr,shift:productiveShift(r.epoch).shift,cvm:num(r.cvm)}))}
}

export function buildPanorama(sources,o) {
  const rows=k=>sources[k]?.rows||[], warnings=[]
  for(const [key,value] of Object.entries(sources)) if(value.error) warnings.push(`No se pudo consultar ${key === 'oe' ? 'producción OPEN END' : key === 'uster' ? 'Uster' : key === 'usterHistory' ? 'histórico Uster' : key === 'tensor' ? 'Tensorápido' : key === 'cardasProduction' ? 'producción de cardas' : 'laboratorio de cardas y manuares'}.`)
  const production=rows('oe'), daily=new Map()
  for(const r of production) {
    if(!(num(r.kg)>0) || num(r.cuts)===null || Number(r.cuts)<0)continue
    const identity=oeIdentity(r.machine), side=text(r.side).toUpperCase()
    if(!identity.machine)continue
    const key=JSON.stringify([r.day,identity.machine,side])
    if(!daily.has(key))daily.set(key,{fecha:r.day,maquina:String(identity.machine),lado:side,lots:new Set(),cortes_nat:0,prod_kg:0})
    const d=daily.get(key);d.cortes_nat+=Number(r.cuts);d.prod_kg+=Number(r.kg);if(lotIdentity(r.lot))d.lots.add(lotIdentity(r.lot))
  }
  const evolution=analizarEvolucionOE([...daily.values()].map(r=>({...r,lote:[...r.lots].join(', ')})),{inicio:o.start,fin:o.end})
  const dates=Array.from({length:7},(_,i)=>shiftDay(o.start,i))
  const matrix={fechas:dates,filas:[...evolution].sort((a,b)=>Number(a.maquina)-Number(b.maquina)||a.lado.localeCompare(b.lado)).map(r=>({key:r.key,etiqueta:`${Number(r.maquina)}${['A','B'].includes(r.lado)?r.lado:''}`,lectura:r.lectura,celdas:dates.map(fecha=>({fecha,dato:r.serie.find(d=>d.fecha===fecha)||null}))}))}
  const groups=new Map()
  for(const r of production.filter(r=>r.day===o.end)) {
    const identity=oeIdentity(r.machine), side=text(r.side).toUpperCase(),lot=lotIdentity(r.lot),title=titleIdentity(r.title),kind=yarnKind(r.description)
    const key=JSON.stringify([identity.machine||text(r.machine),side,lot||text(r.lot),title||text(r.title),kind])
    if(!groups.has(key))groups.set(key,{key,machine:identity.machine,rawMachine:text(r.machine),side,lot,title,kind,records:[]})
    groups.get(key).records.push(r)
  }
  const normalizeAssay=r=>({...r,...oeIdentity(r.machine),lot:lotIdentity(r.lot),title:titleIdentity(r.title),kind:yarnKind(r.obs)})
  const lab=rows('uster').map(normalizeAssay),history=(sources.usterHistory?.error?[]:rows('usterHistory')).map(normalizeAssay)
  const detail=[...groups.values()].map(g=>{
    const candidates=g.machine&&g.lot&&g.title ? lab.filter(r=>r.machine===g.machine&&r.lot===g.lot&&r.title===g.title&&r.kind===g.kind) : []
    const exact=candidates.filter(r=>r.side&&r.side===g.side), machineOnly=candidates.filter(r=>!r.side)
    const assays=exact.length?exact:machineOnly
    const ids=new Set(assays.map(r=>r.testnr)),tensor=rows('tensor').filter(r=>ids.has(r.uster_testnr))
    const routes=unique(assays.map(r=>route(r.pasador)))
    const feeding=routes.length>1?'Ruta contradictoria':routes[0]||'Sin ruta registrada'
    const shifts=unique(g.records.map(r=>r.shift)).sort()
    return {...g,records:undefined,label:g.machine?`OE ${g.machine}${g.side ? ' · '+g.side : ''}`:`Equipo ${g.rawMachine}`,
      shifts,items:unique(g.records.map(r=>r.item)),...operational(g.records),route:feeding,
      ...preparationContext(sources,shifts,feeding,o.end),
      turnRows:shifts.map(shift=>{
        const all=production.filter(r=>r.day===o.end&&r.shift===shift&&text(r.side).toUpperCase()===g.side&&(g.machine?oeIdentity(r.machine).machine===g.machine:text(r.machine)===g.rawMachine))
        const titles=unique(all.map(r=>titleIdentity(r.title)))
        return {shift,...operational(g.records.filter(r=>r.shift===shift)),shiftSummary:{...operational(all),titles,titleChange:titles.length>1},...preparationContext(sources,[shift],feeding,o.end)}
      }),
      flameReference:flameReference(g,assays,history,o),
      scope:exact.length?'OE y lado':assays.length?'OE sin lado identificado':'Sin ensayo coincidente',
      cvm:weighted(assays,'cvm','cvm_count'),neps:weighted(assays,'neps','neps_count'),tenacity:weighted(tensor,'tenacity','tenacity_count'),elongation:weighted(tensor,'elongation','elongation_count'),
      tensorStatus:sources.tensor?.error?'No disponible':tensor.some(r=>num(r.tenacity_count)>0||num(r.elongation_count)>0)?'Disponible':o.expectedTensorDay>=o.today?'Pendiente':'Sin ensayo',
      usterStatus:sources.uster?.error?'No disponible':assays.length?'Disponible':'Sin ensayo',
      usterEvidence:assays.map(r=>({testnr:r.testnr,day:r.day,side:r.side||null,pasador:route(r.pasador),cvm:num(r.cvm),neps:num(r.neps)})),
      tensorEvidence:tensor.map(r=>({testnr:r.testnr,usterTestnr:r.uster_testnr,day:r.day,tenacity:num(r.tenacity),elongation:num(r.elongation)})),
    }
  }).sort((a,b)=>(a.machine??Infinity)-(b.machine??Infinity)||a.side.localeCompare(b.side)||(a.title??0)-(b.title??0))
  const cardas=buildCardasOverview(o.end,rows('cardasProduction'),rows('cardasLab'),{productionError:!!sources.cardasProduction?.error,labError:!!sources.cardasLab?.error})
  return {options:o,matrix,evolution,detail,cardas,warnings,generatedAt:new Date().toISOString()}
}
