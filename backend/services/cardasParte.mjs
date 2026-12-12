import { manuarSpeed } from '../../shared/manuarSpeed.js'
import { cardaDelivery,deliveryRange } from '../../shared/cardaDelivery.js'
const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
const isDrawFrame = family => /MANUAR|PASADOR|DRAW FRAME/i.test(family)
export function cardaId(value) {
  const raw=String(value??'').trim()
  if(/^0502[0-9]{2}$/.test(raw))return String(Number(raw.slice(-2)))
  return /^[0-9]{1,3}$/.test(raw)?String(Number(raw)):null
}
export function productiveShift(epoch) {
  const value=number(epoch)
  if(value===null)return null
  const date=new Date(value*(String(Math.trunc(value)).length>=13?1:1000))
  if(Number.isNaN(date.getTime()))return null
  const local=new Date(date.getTime()-3*3600000), hour=local.getUTCHours()
  const shifted=new Date(local.getTime()-6*3600000)
  return {day:shifted.toISOString().slice(0,10),shift:hour<6||hour>=22?'C':hour<14?'A':'B',observedDate:local.toISOString().slice(0,10),time:local.toISOString().slice(11,16),epoch:date.getTime()}
}
export function cardasLabQuery(day) {
  // Timestamp conversion is explicit and independent of PostgreSQL/session timezone.
  const stamp=`CASE WHEN btrim(p.time_stamp) ~ '^[0-9]{10}$' THEN to_timestamp(p.time_stamp::double precision)
    WHEN btrim(p.time_stamp) ~ '^[0-9]{13}$' THEN to_timestamp(p.time_stamp::double precision/1000)
    WHEN btrim(p.time_stamp) ~ '^[0-9]{2}/[0-9]{2}/[0-9]{4} ' THEN to_timestamp(p.time_stamp,'DD/MM/YYYY HH24:MI:SS') AT TIME ZONE current_setting('TIMEZONE') AT TIME ZONE 'America/Argentina/Buenos_Aires'
    ELSE NULL END`
  return {sql:`WITH headers AS (SELECT p.*,${stamp} AS observed FROM tb_uster_carda_par p)
    SELECT p.testnr,p.source_prefix,p.maschnr,p.machine_family,p.nomcount,p.lote,p.laborant,p.obs,EXTRACT(EPOCH FROM p.observed)::double precision AS epoch,
      t.*,v.title_count,v.title_avg,v.title_stddev,v.title_values,
      CASE WHEN v.title_avg>0 AND v.title_count=3 THEN v.title_stddev/v.title_avg*100 END AS title_cv
    FROM headers p
    LEFT JOIN LATERAL (SELECT COUNT(*)::int AS samples,AVG(u_percent) AS u,AVG(cvm_percent) AS cvm,
      AVG(cvm_1m_percent) AS cvm1,AVG(cvm_3m_percent) AS cvm3,AVG(cvm_10m_percent) AS cvm10,
      AVG(titulo_machine) AS title_uster,AVG(titulo_rel_perc) AS title_rel
      FROM tb_uster_carda_tbl t WHERE btrim(t.source_prefix)=btrim(p.source_prefix) AND btrim(t.testnr)=btrim(p.testnr)) t ON true
    LEFT JOIN LATERAL (SELECT COUNT(titulo)::int AS title_count,AVG(titulo) AS title_avg,STDDEV_SAMP(titulo) AS title_stddev,JSONB_AGG(titulo ORDER BY repno) AS title_values
      FROM tb_uster_carda_titulo_tbl v WHERE btrim(v.source_prefix)=btrim(p.source_prefix) AND btrim(v.testnr)=btrim(p.testnr)) v ON true
    WHERE ((p.observed AT TIME ZONE 'America/Argentina/Buenos_Aires')-INTERVAL '6 hours')::date=$1::date
    ORDER BY p.observed,p.source_prefix,p.testnr`,values:[day]}
}
export function buildCardasOverview(day,production,lab,{productionError=false,labError=false}={}) {
  const trials=lab.map(r=>{
    const timing=productiveShift(r.epoch),carda=cardaId(r.maschnr)
    if(!timing||timing.day!==day||!carda||!r.source_prefix||!r.testnr)return null
    return {...timing,carda,id:`${String(r.source_prefix).trim()}_${String(r.testnr).trim()}`,family:String(r.machine_family||'Familia sin informar').trim(),nominal:number(r.nomcount),lot:r.lote,laboratorista:String(r.laborant??'').trim() || null,
      metrics:Object.fromEntries(['u','cvm','cvm1','cvm3','cvm10','title_uster','title_rel'].map(k=>[k,number(r[k])])),
      titleCount:Number(r.title_count||0),titleMeasurements:Array.isArray(r.title_values)?r.title_values.map(number):[],titleStddev:Number(r.title_count)===3?number(r.title_stddev):null,titleAvg:Number(r.title_count)===3?number(r.title_avg):null,titleCv:Number(r.title_count)===3?number(r.title_cv):null,
      titleDeviation:Number(r.title_count)===3&&number(r.nomcount)>0&&number(r.title_avg)!==null?(Number(r.title_avg)/Number(r.nomcount)-1)*100:null,
      speedMmin:manuarSpeed(r.machine_family,r.obs),deliveryKgH:cardaDelivery(r.machine_family,r.obs),sampleCount:Number(r.samples||0),additional:/control adicional/i.test(r.obs||'')}
  }).filter(Boolean)
  const families=new Map()
  for(const trial of trials){if(isDrawFrame(trial.family))continue;if(!families.has(trial.carda))families.set(trial.carda,new Set());families.get(trial.carda).add(trial.family)}
  const prod=production.map(r=>{const carda=cardaId(r.maquina);if(!carda||!['A','B','C'].includes(r.turno))return null;const known=families.get(carda);return {...r,carda,nominal:number(r.titulo),family:known?.size===1?[...known][0]:known?.size>1?'Familia por confirmar':'Familia sin ensayo en el día'}}).filter(Boolean)
  const groups=new Map()
  function ensure(family,nominal){const key=JSON.stringify([family,nominal]);if(!groups.has(key))groups.set(key,{key,family,nominal,machines:new Set(),shifts:new Map()});return groups.get(key)}
  function shiftGroup(g,shift){if(!g.shifts.has(shift))g.shifts.set(shift,{shift,production:[],trials:[]});return g.shifts.get(shift)}
  for(const row of prod){const g=ensure(row.family,row.nominal);g.machines.add(row.carda);shiftGroup(g,row.turno).production.push(row)}
  for(const row of trials){const g=ensure(row.family,row.nominal);g.machines.add(row.carda);shiftGroup(g,row.shift).trials.push(row)}
  const matrices=[...groups.values()].sort((a,b)=>a.family.localeCompare(b.family)||(a.nominal??0)-(b.nominal??0)).map(g=>({key:g.key,family:g.family,isDrawFrame:isDrawFrame(g.family),nominal:g.nominal,machines:[...g.machines].sort((a,b)=>Number(a)-Number(b)),
    shifts:[...g.shifts.values()].sort((a,b)=>a.shift.localeCompare(b.shift)).map(s=>{
      const deliveries=Object.fromEntries([...g.machines].sort((a,b)=>Number(a)-Number(b)).map(id=>{const rs=s.trials.filter(r=>r.carda===id&&r.sampleCount>0);return [id,{...deliveryRange(rs.map(r=>r.deliveryKgH)),records:rs.length,missing:rs.filter(r=>!(r.deliveryKgH>0)).length,source:'PAR'}]}))
      const byMachine=Object.fromEntries([...g.machines].sort((a,b)=>Number(a)-Number(b)).map(id=>[id,s.trials.filter(r=>r.carda===id).sort((a,b)=>a.epoch-b.epoch||a.id.localeCompare(b.id))]))
      const count=Math.max(0,...Object.values(byMachine).map(rs=>rs.length))
      const rounds=Array.from({length:count},(_,i)=>{const cells=Object.fromEntries([...g.machines].sort((a,b)=>Number(a)-Number(b)).map(id=>[id,byMachine[id][i]||null]));const times=Object.values(cells).filter(Boolean).sort((a,b)=>a.epoch-b.epoch).map(r=>r.time);return {index:i,label:i?'Reensayo por ajuste':'Recorrida inicial',time:times.length?(times[0]===times.at(-1)?times[0]:`${times[0]}–${times.at(-1)}`):'',cells}})
      return {shift:s.shift,deliveries,rounds}
    })}))
  return {day,productionError,labError,defaultCvmLimit:4,matrices,trialCount:trials.length,missingTitles:trials.filter(t=>t.titleCount!==3).length,
    unassignedTrials:lab.length-trials.length,unassignedProduction:production.length-prod.length}
}
