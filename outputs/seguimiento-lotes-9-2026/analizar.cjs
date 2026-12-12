const fs=require('fs'),path=require('path'),assert=require('assert');
const [rawU,rawT,rawO]=require('./datos.json');
const n=v=>v==null||String(v).trim()===''?null:Number(String(v).replaceAll('.','').replace(',','.'));
const date=v=>/^\d{2}\/\d{2}\/\d{4}/.test(v||'')?v.slice(6,10)+'-'+v.slice(3,5)+'-'+v.slice(0,2):String(v||'').slice(0,10);
const lot=v=>{const m=String(v||'').match(/HD-\s*(\d+)\s*-+\s*26/i);return m?String(+m[1]):null;};
const machine=v=>String(v||'').replace(/\D/g,'').replace(/^0+/,'');
const group=(a,f)=>{const m=new Map;for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m];};
const sum=(a,f)=>a.reduce((s,r)=>s+(f(r)||0),0);
const avg=(a,k)=>{const v=a.filter(r=>r[k]!=null&&Number.isFinite(+r[k]));return v.length?sum(v,r=>+r[k])/v.length:null;};
const range=(a,k)=>({from:a.map(r=>date(r[k])).sort()[0],to:a.map(r=>date(r[k])).sort().at(-1)});
const U=rawU.filter(r=>lot(r.lote)&&date(r.time_stamp)<='2026-12-04'&&!/FLAME/i.test(r.obs||''));
const T=rawT.filter(r=>lot(r.lote)&&date(r.assay_at)<='2026-12-04'&&!/FLAME/i.test(r.comment_text||''));
const O=rawO.filter(r=>n(r['PROD INFORMADA'])>0);
const keys=new Set([...U.map(r=>lot(r.lote)+'|'+machine(r.maschnr)),...T.map(r=>lot(r.lote)+'|'+machine(r.maschnr)),...O.map(r=>String(+r['LOTE PRODUC'])+'|'+machine(r.maquina.slice(-2)))]);
const summary=[...keys].map(key=>{const [l,m]=key.split('|'),u=U.filter(r=>lot(r.lote)===l&&machine(r.maschnr)===m),t=T.filter(r=>lot(r.lote)===l&&machine(r.maschnr)===m),o=O.filter(r=>String(+r['LOTE PRODUC'])===l&&machine(r.maquina.slice(-2))===m);const kg=sum(o,r=>n(r['PROD INFORMADA'])),oc=o.filter(r=>n(r['CORT NAT'])!==null),kgNat=sum(oc,r=>n(r['PROD INFORMADA'])),cuts=sum(oc,r=>n(r['CORT NAT'])),moRows=o.filter(r=>n(r.mo)!==null),mo=sum(moRows,r=>n(r.mo));return {key,lot:l,machine:m,title:'9/1 OE',uster:{assays:u.length,registeredRows:sum(u,r=>+r.n),dates:range(u,'time_stamp'),...Object.fromEntries(['titulo','cvm','pilosidad','delg50','grue50','neps140','neps200'].map(k=>[k,avg(u,k)])),maxRegisteredCVm:u.length?Math.max(...u.map(r=>+r.max_cvm)):null},tensorapid:{assays:t.length,registeredRows:sum(t,r=>+r.n),dates:range(t,'assay_at'),...Object.fromEntries(['tenacidad','elongacion','fuerza','trabajo'].map(k=>[k,avg(t,k)])),minRegisteredTenacity:t.length?Math.min(...t.map(r=>+r.ten_min)):null,conditions:[...new Set(t.map(r=>JSON.stringify({length_mm:r.length_mm,speed_mm_min:r.speed_mm_min,pretension_cn:r.pretension_cn})))].map(r=>JSON.parse(r))},oe:{records:o.length,dates:range(o,'data_producao'),kg,cuts,cutsPerKg:kgNat?cuts/kgNat:null,coverageNatPct:kg?100*kgNat/kg:null,mo,moPerKg:kg?mo/kg:null,otherChannels:Object.fromEntries(['n','s','l','t','CP V+ SL+','CM V- SL-','CCp C+','CCm C-','JP (P+)','JM (P-)'].map(k=>[k,sum(o,r=>n(r[k]))]))}};}).sort((a,b)=>+a.lot-+b.lot||+a.oe-+b.oe);
const dailyO=group(O,r=>String(+r['LOTE PRODUC'])+'|'+machine(r.maquina.slice(-2))+'|'+date(r.data_producao)).map(([key,a])=>{const b=a.filter(r=>n(r['CORT NAT'])!==null),kg=sum(b,r=>n(r['PROD INFORMADA'])),cuts=sum(b,r=>n(r['CORT NAT']));return{key,kg,cuts,cutsPerKg:kg?cuts/kg:null,mo:sum(a,r=>n(r.mo))};}).sort((a,b)=>a.key.localeCompare(b.key));
const perAssay=[...U.map(r=>({instrument:'Uster',lot:lot(r.lote),oe:machine(r.maschnr),date:date(r.time_stamp),...r})),...T.map(r=>({instrument:'Tensorapid',lot:lot(r.lote),oe:machine(r.maschnr),date:date(r.assay_at),...r}))].sort((a,b)=>a.date.localeCompare(b.date));
const recent=summary.filter(r=>+r.lot>=140);
for(const r of recent)assert(!r.oe.kg||Math.abs(r.oe.coverageNatPct-100)<1e-8,'Missing NAT coverage');
const flags=[];
for(const r of recent){const u=perAssay.filter(x=>x.instrument==='Uster'&&x.lot===r.lot&&x.oe===r.machine),t=perAssay.filter(x=>x.instrument==='Tensorapid'&&x.lot===r.lot&&x.oe===r.machine);if(u.length)flags.push({key:r.key,instrument:'Uster',highestCVm:u.reduce((a,b)=>+a.cvm>+b.cvm?a:b),highestNeps140:u.reduce((a,b)=>+a.neps140>+b.neps140?a:b)});if(t.length)flags.push({key:r.key,instrument:'Tensorapid',lowestTenacity:t.reduce((a,b)=>+a.tenacidad<+b.tenacidad?a:b),lowestElongation:t.reduce((a,b)=>+a.elongacion<+b.elongacion?a:b)});}
const result={cut:'2026-12-04',title:'9/1 OE',method:{lab:'Promedio simple de medias por ensayo; conservar cantidad de ensayos y registros. No promediar titulos o maquinas distintos.',cuts:'Suma CORT NAT / suma kg solo de filas con produccion positiva y CORT NAT informado. MO y canales del purgador se presentan por separado; no sumar a NAT sin validar definiciones.',work:'Unidad del trabajo no confirmada; se conserva el valor de origen sin asignar unidad.',alerts:'Valores extremos descriptivos; no son limites de especificacion ni diagnostico causal.',traceability:'Lote142 OE08 confirmado por usuario para TYSON y consumo corriente; lote143 OE08 solo prueba CAPRI0567617 telar74.'},coverage:{uster:range(U,'time_stamp'),tensorapid:range(T,'assay_at'),oe:range(O,'data_producao')},summary,recent,dailyO,perAssay,flags};
// Retain the approved energy adjustment when the corresponding OE source still reconciles.
const energyFile=path.join(__dirname,'../oe142-vs143-2026-12-10/seguimiento_actualizado.json');
if(fs.existsSync(energyFile)){
 const approved=JSON.parse(fs.readFileSync(energyFile));
 result.energyAdjustmentUpdatedAt=approved.cut;
 result.energyAdjustmentConfig=approved.config;
 result.method.energy='Eficiencia informada y ajustada estimada por TEARES401, sin reemplazar el dato original. Recalcular si cambia la fuente OE.';
 result.method.traceability='142 OE08 hasta cambio durante05/12;143 OE08 desde ese dia sinhora exacta;05/12 ysegmentos cruzados como transicion. Prueba previa143:CAPRI0567617 telar74.';
 for(const collection of [result.summary,result.recent])for(const row of collection){
  const source=approved.lots.find(r=>row.key===String(r.lot)+'|8');if(!source)continue;
  const matches=Math.abs(row.oe.kg-source.kg)<1e-6&&row.oe.cuts===source.channels['CORT NAT'].count&&row.oe.mo===source.channels.mo.count&&row.oe.records===source.records&&row.oe.dates.from===source.from&&row.oe.dates.to===source.to;
  if(matches){row.oe.efficiency=source.efficiency;row.oe.energyAdjustmentCut=approved.cut;}
  else row.oe.energyAdjustmentStatus='Pendiente recalculo: cambio la fuente OE respecto de la base del ajuste aprobado';
 }
}
fs.writeFileSync(path.join(__dirname,'seguimiento.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({coverage:result.coverage,recent,dailyO:dailyO.filter(r=>r.key.startsWith('142|8|')||r.key.startsWith('143|8|'))},null,2));
