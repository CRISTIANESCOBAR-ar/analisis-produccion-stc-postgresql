const fs=require('fs'),path=require('path'),assert=require('assert');
const [f,p,o]=JSON.parse(fs.readFileSync(path.join(__dirname,'fifo_fuentes.json')));
const opening=JSON.parse(fs.readFileSync(path.join(__dirname,'stock_inicial_2026-10-01.json')));
const num=v=>v==null||String(v).trim()===''?null:Number(String(v).replace(/\./g,'').replace(',','.'));
const dt=v=>String(v).slice(6,10)+'-'+String(v).slice(3,5)+'-'+String(v).slice(0,2);
const add=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+86400000*n).toISOString().slice(0,10);
const sum=(a,fn)=>a.reduce((s,r)=>s+(fn(r)||0),0);
const groups=(a,fn)=>{const m=new Map();for(const r of a){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([k,v])=>({k,v}))};
const map=new Map(groups(f,r=>r['ARTIGO CODIGO']).map(({k,v})=>{assert.equal(new Set(v.map(r=>r['CONS.TR/m'])).size,1);return[k,v[0]]}));
const records=p.map((r,i)=>{const ficha=map.get(r.ARTIGO);assert(ficha,'Sin ficha '+r.ARTIGO);assert(num(ficha['CONS.TR/m'])>0);assert(!r['TRAMA REDUZIDA 2'],'Trama doble no modelada');return {...r,id:i,day:dt(r.DT_BASE_PRODUCAO),meters:num(r.METRAGEM),kg:num(r.METRAGEM)*num(ficha['CONS.TR/m'])/1000,picks:num(r.PONTOS_LIDOS),stops:num(r['PARADA TEC TRAMA']),g_m:num(ficha['CONS.TR/m']),name:ficha['NOME DE MERCADO']}});
const production=o.map(r=>({day:dt(r.data_producao),machine:r.maquina,lot:String(Number(r['LOTE PRODUC'])),kg:num(r['PROD INFORMADA'])})).filter(r=>r.kg>0);
function run(loss=0,lag=1){
 const queue=opening.filas.filter(r=>r.titulo==='9/1 D').map(r=>({key:r.lotes[0].split('-')[1]+'|050408',remaining:r.stock_kg,initial:r.stock_kg,day:'2026-10-01',opening:true}));
 const daily=[],allocated=[],inputs=groups(production,r=>r.day+'|'+r.lot+'|'+r.machine).map(({v})=>({key:v[0].lot+'|'+v[0].machine,day:add(v[0].day,lag),kg:sum(v,r=>r.kg)})).sort((a,b)=>a.day.localeCompare(b.day)||a.key.localeCompare(b.key));
 let idx=0;
 for(let day='2026-10-01';day<='2026-11-20';day=add(day,1)){
  let inKg=0;while(idx<inputs.length&&inputs[idx].day<=day){const x=inputs[idx++];queue.push({key:x.key,remaining:x.kg,initial:x.kg,day:x.day});inKg+=x.kg;}
  const rows=records.filter(r=>r.day===day),demand=sum(rows,r=>r.kg)*(1+loss),parts={};let pending=demand;
  for(const stock of queue){if(stock.remaining<=1e-8)continue;const take=Math.min(pending,stock.remaining);if(take<=0)break;stock.remaining-=take;pending-=take;parts[stock.key]=(parts[stock.key]||0)+take;}
  if(pending>1e-8)parts.SIN_STOCK=pending;
  const keys=Object.keys(parts).filter(k=>parts[k]>1e-8),pure=keys.length===1&&keys[0]!=='SIN_STOCK';
  daily.push({day,inKg,demand,parts,pure,key:pure?keys[0]:null,missing:pending,stock:sum(queue,r=>r.remaining),meters:sum(rows,r=>r.meters),picks:sum(rows,r=>r.picks),stops:sum(rows,r=>r.stops),rate:sum(rows,r=>r.picks)>0?100*sum(rows,r=>r.stops)/sum(rows,r=>r.picks):null});
  for(const row of rows)allocated.push({...row,parts:Object.fromEntries(Object.entries(parts).map(([k,v])=>[k,demand?v/demand:0])),pure,key:pure?keys[0]:null});
 }
 assert(Math.abs(sum(queue,r=>r.initial)-sum(daily,r=>r.demand-r.missing)-sum(queue,r=>r.remaining))<1e-5,'Balance no concilia');
 const lotSummary=groups(daily.filter(r=>r.demand>0),r=>r.key||'TRANSICION').map(({k,v})=>({key:k,from:v[0].day,to:v.at(-1).day,days:v.length,meters:sum(v,r=>r.meters),picks:sum(v,r=>r.picks),stops:sum(v,r=>r.stops),rate:100*sum(v,r=>r.stops)/sum(v,r=>r.picks)}));
 const poolSummary=groups(Object.keys(Object.assign({},...daily.map(d=>d.parts))).map(key=>({key})),r=>r.key).map(({k})=>({key:k,consumed:sum(daily,r=>r.parts[k]),first:daily.find(r=>r.parts[k]>1e-8)?.day,last:daily.filter(r=>r.parts[k]>1e-8).at(-1)?.day,remaining:sum(queue.filter(r=>r.key===k),r=>r.remaining)}));
 return {loss,lag,daily,allocated,lotSummary,poolSummary,stock:sum(queue,r=>r.remaining),missing:sum(daily,r=>r.missing),consumed:sum(daily,r=>r.demand),received:sum(queue,r=>r.initial)-18038,pendingProduction:sum(inputs.slice(idx),r=>r.kg)};
}
const requestedLoss=Number(process.argv[2]||0);
assert(requestedLoss>=0&&requestedLoss<=0.5,'Consumo adicional fuera de rango');
const base=run(requestedLoss);
function compareLots(rows,before='141',after='142'){
 const selected=rows.map(r=>{const lots=[...new Set(Object.keys(r.parts).filter(k=>r.parts[k]>1e-8).map(k=>k.split('|')[0]))];return {...r,lot:lots.length===1?lots[0]:null}}).filter(r=>r.picks>0);
 const aa=selected.filter(r=>r.lot===before),bb=selected.filter(r=>r.lot===after);
 const ga=new Map(groups(aa,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v])),gb=new Map(groups(bb,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v]));
 let weight=0,pre=0,post=0,pairs=0;
 for(const [k,av]of ga){const bv=gb.get(k);if(!bv)continue;const ap=sum(av,r=>r.picks),bp=sum(bv,r=>r.picks);if(ap<1000||bp<1000)continue;const w=Math.min(ap,bp);weight+=w;pre+=w*100*sum(av,r=>r.stops)/ap;post+=w*100*sum(bv,r=>r.stops)/bp;pairs++;}
 return {before,after,pairs,weight,beforeRate:pre/weight,afterRate:post/weight,changePct:(post/pre-1)*100,rawBefore:100*sum(aa,r=>r.stops)/sum(aa,r=>r.picks),rawAfter:100*sum(bb,r=>r.stops)/sum(bb,r=>r.picks)};
}
const scenarios=[];for(const loss of [0,.03,.05,.10])for(const lag of [0,1,2]){const r=run(loss,lag);scenarios.push({loss,lag,stock:r.stock,missing:r.missing,pools:r.poolSummary,lotSummary:r.lotSummary,comparison141_142:compareLots(r.allocated)});}
const cohort=groups(base.allocated.filter(r=>r.pure&&r.picks>0),r=>r.key+'|'+r.ARTIGO).map(({k,v})=>({k,rows:v.length,meters:sum(v,r=>r.meters),picks:sum(v,r=>r.picks),stops:sum(v,r=>r.stops),rate:100*sum(v,r=>r.stops)/sum(v,r=>r.picks)}));
const standardized=[];
const keys=base.lotSummary.map(r=>r.key).filter(k=>k!=='TRANSICION');
for(let i=1;i<keys.length;i++){
 const before=keys[i-1],after=keys[i];
 const aa=base.allocated.filter(r=>r.key===before&&r.pure&&r.picks>0),bb=base.allocated.filter(r=>r.key===after&&r.pure&&r.picks>0);
 const ga=new Map(groups(aa,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v]));
 const gb=new Map(groups(bb,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v]));
 let weights=0,pre=0,post=0;const pairs=[];
 for(const [k,av] of ga){const bv=gb.get(k);if(!bv)continue;const ap=sum(av,r=>r.picks),bp=sum(bv,r=>r.picks);if(ap<1000||bp<1000)continue;const w=Math.min(ap,bp),ar=100*sum(av,r=>r.stops)/ap,br=100*sum(bv,r=>r.stops)/bp;weights+=w;pre+=w*ar;post+=w*br;pairs.push({k,beforeRate:ar,afterRate:br,beforePicks:ap,afterPicks:bp,weight:w});}
 standardized.push({before,after,pairs:pairs.length,weight:weights,beforeRate:pre/weights,afterRate:post/weights,changePct:(post/pre-1)*100,detail:pairs});
}
const stable=records.map(r=>{const keys=[];for(const s of scenarios){const d=s.lotSummary;const pure=s.pools.filter(x=>r.day>=x.first&&r.day<=x.last);keys.push(pure.length===1?pure[0].key:'TRANSICION');}return {...r,stable:keys.every(k=>k===keys[0])&&keys[0]!=='TRANSICION',key:keys[0]}});
const stableSummary=groups(stable.filter(r=>r.stable&&r.picks>0),r=>r.key).map(({k,v})=>({key:k,from:v.map(r=>r.day).sort()[0],to:v.map(r=>r.day).sort().at(-1),picks:sum(v,r=>r.picks),stops:sum(v,r=>r.stops),rate:100*sum(v,r=>r.stops)/sum(v,r=>r.picks)}));
const out={assumptions:{opening:'Primeras horas del 01/10 antes de movimientos; sin ajuste horario inicial',method:'FIFO global diario por partida de entrada (lote y máquina), consumos teóricos por metros crudos × CONS.TR/m /1000; misma mezcla diaria asignada a telares; días con dos orígenes excluidos de comparación principal',baseLoss:requestedLoss,baseAvailabilityLagDays:1,scenarios:'Pérdidas 0%,3%,5%,10%; disponibilidad a 0,1,2 días de fecha productiva. Sensibilidad, no intervalos estadísticos ni pérdidas medidas.'},coverage:{rows:records.length,articles:[...new Set(records.map(r=>r.ARTIGO))],inputProductionKg:sum(production,r=>r.kg),consumptionTheoreticalKg:sum(records,r=>r.kg),meters:sum(records,r=>r.meters)},base,scenarios,cohort,standardized,stableSummary};
fs.writeFileSync(path.join(__dirname,process.argv[3]||'fifo_resultado.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({coverage:out.coverage,base:{stock:base.stock,missing:base.missing,consumed:base.consumed,received:base.received,pools:base.poolSummary,lotSummary:base.lotSummary},cohort,standardized:standardized.map(({detail,...r})=>r),stableSummary,scenarioTransitions:scenarios.map(r=>({loss:r.loss,lag:r.lag,pools:r.pools.map(x=>({key:x.key,first:x.first,last:x.last})),missing:r.missing}))},null,2));
