import { sqlParseDate, sqlParseNumberIntl } from './metricasAnalisisService.mjs'
const finite = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)
export function validDay(day) {
 return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day+'T12:00:00Z')) && new Date(day+'T12:00:00Z').toISOString().slice(0,10)===day
}
export const telarListSql = 'SELECT DISTINCT btrim("MAQUINA") AS machine FROM tb_produccion WHERE btrim("SELETOR")=\'TECELAGEM\' AND btrim("FILIAL")=\'05\' AND nullif(btrim("MAQUINA"),\'\') IS NOT NULL ORDER BY machine'
export function telarHistoryQuery(machine) {
 const n = column => sqlParseNumberIntl('btrim("'+column+'"::text)')
 return { sql: 'WITH fichas AS MATERIALIZED (SELECT btrim("ARTIGO CODIGO") AS code,jsonb_agg(DISTINCT btrim("NOME DE MERCADO")) FILTER(WHERE nullif(btrim("NOME DE MERCADO"),\'\') IS NOT NULL) AS names FROM tb_fichas GROUP BY btrim("ARTIGO CODIGO")) SELECT btrim("PARTIDA") AS partida,btrim("ARTIGO") AS article,COALESCE(fichas.names,jsonb_build_array()) AS article_names,'+
  sqlParseDate('btrim("DT_BASE_PRODUCAO")')+'::text AS day,btrim("TURNO") AS shift,"DT_INICIO" AS start_date,"HORA_INICIO" AS start_time,"DT_FINAL" AS end_date,"HORA_FINAL" AS end_time,'+
  n('METRAGEM')+' AS meters,'+n('METRAGEM ENCOLH')+' AS shrunk_meters,'+n('PONTOS_LIDOS')+' AS picks,'+n('PONTOS_100%')+' AS theoretical,'+n('PARADA TEC TRAMA')+' AS weft_stops,'+n('PARADA TEC URDUME')+' AS warp_stops FROM tb_produccion p LEFT JOIN fichas ON fichas.code=btrim(p."ARTIGO") WHERE btrim("SELETOR")=\'TECELAGEM\' AND btrim("FILIAL")=\'05\' AND btrim("MAQUINA")=$1', values:[machine] }
}
// UTC is used only for calendar arithmetic; strings represent the plant's local clock.
export function localStamp(date,time) {
 const raw=String(date??'').trim().split(' ')[0], match=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
 const day=match ? match[3]+'-'+match[2]+'-'+match[1] : raw
 const clock=String(time??'').trim().match(/^(\d{1,2}):([0-5]\d)(?::([0-5]\d))?$/)
 if(!validDay(day)||!clock||Number(clock[1])>23)return null
 return Date.parse(day+'T'+clock[1].padStart(2,'0')+':'+clock[2]+':'+(clock[3]||'00')+'Z')
}
const stampText = value => value===null ? null : new Date(value).toISOString().slice(0,19).replace('T',' ')
const sum = (rows,key) => {const values=rows.map(r=>finite(r[key])).filter(v=>v!==null);return values.length ? values.reduce((a,b)=>a+b,0) : null}
const rate = (numerator,denominator,scale=1) => numerator!==null&&denominator>0 ? numerator/denominator*scale : null
function summarize(records) {
 const efficient=records.filter(r=>finite(r.meters)>0&&finite(r.picks)!==null&&finite(r.picks)>=0&&finite(r.theoretical)>0)
 const exposure=records.filter(r=>finite(r.picks)>0)
 return {meters:sum(records,'meters'),shrunkMeters:sum(records,'shrunk_meters'),
  efficiency:rate(sum(efficient,'picks'),sum(efficient,'theoretical'),100),
  rt105:rate(sum(exposure,'weft_stops'),sum(exposure,'picks'),100),ru105:rate(sum(exposure,'warp_stops'),sum(exposure,'picks'),100),
  records:records.length,omittedZero:records.filter(r=>finite(r.meters)===0).length,
  missingEfficiency:records.filter(r=>finite(r.meters)!==0&&!efficient.includes(r)).length}
}
function shiftDetails(records) {
 const groups=new Map()
 for(const record of records){const key=JSON.stringify([record.day,record.shift||'']);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(record)}
 return [...groups.values()].map(rs=>{
  const begins=rs.map(r=>r.begin).filter(v=>v!==null),finishes=rs.map(r=>r.finish).filter(v=>v!==null)
  const timed=rs.filter(r=>r.begin!==null&&r.finish!==null)
  const hours=timed.length?timed.reduce((n,r)=>n+(r.finish-r.begin)/3600000,0):null
  return {day:rs[0].day,shift:rs[0].shift||'',hours,start:begins.length?stampText(Math.min(...begins)):null,end:finishes.length?stampText(Math.max(...finishes)):null,
   ...summarize(rs),picksThousands:sum(rs,'picks'),theoreticalThousands:sum(rs,'theoretical'),weftStops:sum(rs,'weft_stops'),warpStops:sum(rs,'warp_stops'),
   invalidTimes:rs.filter(r=>r.begin===null||r.finish===null).length}
 }).sort((a,b)=>{if(a.start===null||b.start===null)return Number(a.start===null)-Number(b.start===null)||(a.day||'').localeCompare(b.day||'')||a.shift.localeCompare(b.shift);return a.start.localeCompare(b.start)||a.shift.localeCompare(b.shift)})
}
export function buildPartidasTelar(raw,{machine,start,end}) {
 const rows=raw.map(r=>{
  const originalBegin=localStamp(r.start_date,r.start_time),originalFinish=localStamp(r.end_date,r.end_time)
  let begin=originalBegin,finish=originalFinish
  // Shift C uses the productive day's date even for segments after midnight.
  // Only move dates still equal to that base day; actual next-day dates stay intact.
  if(String(r.shift??'').trim().toUpperCase()==='C'&&validDay(r.day)){
   const onBase=value=>value!==null&&new Date(value).toISOString().slice(0,10)===r.day
   if(onBase(begin)&&new Date(begin).toISOString().slice(11,19)<'06:00:00')begin+=86400000
   if(onBase(finish)&&new Date(finish).toISOString().slice(11,19)<='06:00:00')finish+=86400000
  }
  if(begin!==null&&finish!==null&&finish<begin&&new Date(begin).toISOString().slice(0,10)===new Date(finish).toISOString().slice(0,10))finish+=86400000
  const rolled=begin!==originalBegin||finish!==originalFinish
  if(begin!==null&&finish!==null&&finish<begin)finish=null
  return {...r,partida:String(r.partida??'').trim(),begin,finish,rolled}
 })
 const selected=new Set(rows.filter(r=>r.partida&&r.day>=start&&r.day<=end&&finite(r.meters)>0).map(r=>r.partida))
 // Only intervening production of another partida is evidence of a possible return.
 // Idle shifts and missing calendar intervals alone never generate this warning.
 const batches=new Map()
 for(const r of rows.filter(r=>r.partida&&r.begin!==null&&finite(r.meters)>0)){
  if(!batches.has(r.begin))batches.set(r.begin,new Set())
  batches.get(r.begin).add(r.partida)
 }
 const seen=new Set(),returns=new Map();let previous=new Set()
 for(const [time,partidas]of [...batches].sort((a,b)=>a[0]-b[0])){
  for(const partida of partidas){if(seen.has(partida)&&!previous.has(partida)){
   if(!returns.has(partida))returns.set(partida,[])
   returns.get(partida).push({at:stampText(time),after:[...previous]})
  }seen.add(partida)}
  previous=partidas
 }
 const result=[...selected].map(partida=>{
  const records=rows.filter(r=>r.partida===partida),begins=records.map(r=>r.begin).filter(v=>v!==null),finishes=records.map(r=>r.finish).filter(v=>v!==null)
  const articleNames=Object.fromEntries([...new Set(records.map(r=>r.article).filter(Boolean))].map(article=>[article,[...new Set(records.filter(r=>r.article===article).flatMap(r=>Array.isArray(r.article_names)?r.article_names:[]))].sort()]))
  return {partida,articleNames,articles:[...new Set(records.map(r=>r.article).filter(Boolean))].sort(),
   start:begins.length?stampText(Math.min(...begins)):null,end:finishes.length?stampText(Math.max(...finishes)):null,
   ...summarize(records),shifts:shiftDetails(records),
   invalidTimes:records.filter(r=>r.begin===null||r.finish===null).length,midnightCorrections:records.filter(r=>r.rolled).length,
   returns:returns.get(partida)||[],beforeRange:records.some(r=>r.day<start),afterRange:records.some(r=>r.day>end)}
 }).sort((a,b)=>(b.start||'').localeCompare(a.start||'')||a.partida.localeCompare(b.partida))
 return {machine,start,end,rows:result,omittedZero:result.reduce((n,r)=>n+r.omittedZero,0),returnWarnings:result.filter(r=>r.returns.length).length,unidentifiedActivity:rows.filter(r=>!r.partida&&r.day>=start&&r.day<=end&&finite(r.meters)>0).length}
}
