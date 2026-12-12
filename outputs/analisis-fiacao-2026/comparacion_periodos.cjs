const fs=require('fs'),path=require('path');
const [F,P]=JSON.parse(fs.readFileSync(path.join(__dirname,'comparar_fuentes.json')));
const num=v=>v==null||String(v).trim()===''?null:Number(String(v).replace(/\./g,'').replace(',','.'));
const day=v=>v.slice(6,10)+'-'+v.slice(3,5)+'-'+v.slice(0,2);
const sum=(a,f)=>a.reduce((s,r)=>s+(f(r)||0),0);
const groups=(a,f)=>{const m=new Map();for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([k,v])=>({k,v}))};
const metric=rr=>{const r=rr.filter(x=>num(x.PONTOS_LIDOS)>0&&num(x['PARADA TEC TRAMA'])!==null),e=rr.filter(x=>num(x.PONTOS_LIDOS)!==null&&num(x['PONTOS_100%'])>0);return{stops:sum(r,r=>num(r['PARADA TEC TRAMA'])),picks:sum(r,r=>num(r.PONTOS_LIDOS)),rate:100*sum(r,r=>num(r['PARADA TEC TRAMA']))/sum(r,r=>num(r.PONTOS_LIDOS)),efficiency:100*sum(e,r=>num(r.PONTOS_LIDOS))/sum(e,r=>num(r['PONTOS_100%']))}};
const period=r=>day(r.DT_BASE_PRODUCAO)<'2026-11-14'?'01-13/11':'14-19/11';
const metrics=groups(P,r=>r['TRAMA REDUZIDA 1']+'|'+period(r)).map(({k,v})=>({key:k,...metric(v)}));
const comparison=[];
for(const title of ['7/1 OE','9/1 OE']){
 const rr=P.filter(r=>r['TRAMA REDUZIDA 1']===title),before=new Map(groups(rr.filter(r=>period(r)==='01-13/11'),r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v])),after=new Map(groups(rr.filter(r=>period(r)==='14-19/11'),r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v]));
 let weightedBefore=0,weightedAfter=0,weight=0;const pairs=[];
 for(const [k,a]of before){const b=after.get(k);if(!b)continue;const aa=metric(a),bb=metric(b);if(aa.picks<1000||bb.picks<1000)continue;const w=Math.min(aa.picks,bb.picks);weight+=w;weightedBefore+=aa.rate*w;weightedAfter+=bb.rate*w;pairs.push({k,before:aa.rate,after:bb.rate,weight:w})}
 comparison.push({title,pairs:pairs.length,before:weightedBefore/weight,after:weightedAfter/weight,changePct:100*(weightedAfter/weightedBefore-1),details:pairs});
}
const out={metrics,comparison,notes:'01-13 y 14-19 delimitados por anotacion de ingreso del 14/11. No prueban consumo exclusivo ni intervencion aislada. Ponderacion por minimo de pasadas de cada par articulo-telar, al menos un millon de pasadas en cada periodo.'};
fs.writeFileSync(path.join(__dirname,'comparacion_periodos.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({metrics,comparison:comparison.map(({details,...r})=>r)},null,2));
