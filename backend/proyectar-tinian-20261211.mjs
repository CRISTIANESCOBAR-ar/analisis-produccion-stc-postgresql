import fs from 'node:fs';import {parse} from 'csv-parse/sync';
const base='C:/STC/CSV/';
function read(f){const a=parse(fs.readFileSync(base+f,'utf8'),{bom:true,skip_empty_lines:true,relax_column_count:true});const h=a.shift();return a.map(r=>Object.fromEntries(h.map((k,i)=>[h.indexOf(k)===i?k:k+'_'+i,r[i]||''])))}
const n=x=>{let s=String(x??'').trim();if(s.includes(','))s=s.replaceAll('.','').replace(',','.');return Number(s)||0};
function stamp(day,time,shift,end=false){const [d,m,y]=day.split('/');let t=Date.parse(`${y}-${m}-${d}T${time}:00-03:00`);if(shift==='C'&&(time<'06:00'||end&&time==='06:00'))t+=86400000;return t}
const current=read('rpsPosicaoEstoquePRD.csv').filter(r=>r.PROCESSO==='TECELAGEM'&&r.DESC_NM_MERC==='TINIAN');
const production=read('rptProducaoMaquina.csv').filter(r=>r.SELETOR==='TECELAGEM'&&r.ARTIGO==='AI210705C5561');
const stops=read('rptParadaMaquinaPRD.csv').filter(r=>r.MOTIVO==='401'&&r.PROCESSO==='TEARES').map(r=>({...r,start:stamp(r.DATA_BASE,r.HORA_INICIO,r.TURNO),end:stamp(r.DATA_BASE,r.HORA_FINAL,r.TURNO,true)}));
const at=Date.parse('2026-12-11T06:00:00-03:00'),fmt=t=>new Date(t).toLocaleString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
const results=[];const audit=[];
for(const c of current){const machine=c.MAQUINA.padStart(6,'0'),rs=production.filter(r=>r.MAQUINA===machine);let picks=0,theory=0,adjusted=0,energy=0,minutes=0,omitted=[];
for(const r of rs){const p=n(r.PONTOS_LIDOS),t=n(r['PONTOS_100%']),mins=n(r['TEMPO LEIT MIN']);if(t<=0||mins<=0||p>t){omitted.push({day:r.DT_BASE_PRODUCAO,shift:r.TURNO,p,t});continue}
const start=stamp(r.DT_INICIO,r.HORA_INICIO,r.TURNO),end=stamp(r.DT_FINAL,r.HORA_FINAL,r.TURNO,true);const intervals=stops.filter(s=>s.MAQUINA===machine).map(s=>[Math.max(start,s.start),Math.min(end,s.end)]).filter(([a,b])=>b>a).sort((a,b)=>a[0]-b[0]);let overlaps=0,last=-Infinity;for(const[a,b]of intervals){overlaps+=Math.max(0,b-Math.max(a,last));last=Math.max(last,b)}const e=overlaps/60000;
picks+=p;theory+=t;adjusted+=t*(1-e/mins);energy+=e;minutes+=mins;audit.push({machine,day:r.DT_BASE_PRODUCAO,shift:r.TURNO,partida:r.PARTIDA,picks:p,theory:t,minutes:mins,energy:e,adjusted:t*(1-e/mins)});}
const eff=picks/adjusted,raw=picks/theory,rate=n(c.RPM)*60/(n(c.BATIDAS)*100)*eff;const remain=n(c.MT_A_BATER),load=n(c.MT_PREVISTA);const finish=at+remain/rate*3600000,start=finish+80*60000,next=start+load/rate*3600000;const currentRows=rs.filter(r=>r.PARTIDA===c.PARTIDA);const sum=currentRows.reduce((s,r)=>s+n(r.METRAGEM),0);
results.push({telar:Number(c.MAQUINA.slice(-2)),partida:c.PARTIDA,remaining:remain,reload:load,rpm:n(c.RPM),records:rs.length,valid:rs.length-omitted.length,omitted,picks,theory,adjusted,energy,minutes,rawEfficiency:raw*100,effectiveEfficiency:eff*100,metersHour:rate,finish:fmt(finish),reloadStart:fmt(start),reloadFinish:fmt(next),reloadHours:load/rate,snapshotProduced:n(c.MT_DISPONIV),historyProduced:sum,viewStored:`${c['DATA FINAL TECEL']} ${c.HORA_FINAL_TECEL_V2}`,conservativeFinish:fmt(at+(remain+load)/(n(c.RPM)*60/(n(c.BATIDAS)*100)*raw)*3600000+80*60000)});
}
fs.mkdirSync('outputs/tinian-recarga-2026-12-11',{recursive:true});fs.writeFileSync('outputs/tinian-recarga-2026-12-11/calculo.json',JSON.stringify({base:fmt(at),period:'01/12/2026–10/12/2026 (turno C hasta 11/12 06:00)',results,audit},null,2));console.log(JSON.stringify(results,null,2));
