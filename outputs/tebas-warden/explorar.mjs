import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('outputs/tebas-warden/historicos.json'));
export const num=v=>{if(v==null||String(v).trim()==='')return null;let s=String(v).trim();if(s.includes(','))s=s.replaceAll('.','').replace(',','.');return Number.isFinite(+s)?+s:null};
export const day=s=>{const m=String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})/);return m?`${m[3]}-${m[2]}-${m[1]}`:String(s).slice(0,10)};
const freq=(rs,k)=>Object.entries(rs.reduce((a,r)=>(a[r[k]??'<NULL>']=(a[r[k]??'<NULL>']||0)+1,a),{})).sort((a,b)=>b[1]-a[1]);
for(const code of ['PI311004G5920','AI311102G5561']){
 const p=d.produccion.filter(r=>r.ARTIGO===code),q=d.calidad.filter(r=>r.ARTIGO===code);
 console.log('\n',code,'PROD',p.length,'QUAL',q.length);
 for(const k of ['SELETOR','R','COR','FILIAL','BATIDAS','TEMPO LEIT MIN','PARADA TEC TRAMA','MODELO TEAR','BASE URDUME'])console.log(k,freq(p,k).slice(0,12));
 for(const k of ['REPROCESSO','COR','QUALIDADE','EMP','LARGURA','GR/M2','PESO LIQUIDO'])console.log(k,freq(q,k).slice(0,12));
 for(const [table,rs,date]of [['p',p,'DT_BASE_PRODUCAO'],['q',q,'DAT_PROD']])console.log(table,'years',freq(rs.map(r=>({y:day(r[date]).slice(0,4)})),'y'),'range',[...rs.map(r=>day(r[date]))].sort().filter(Boolean).filter((r,i,a)=>i===0||i===a.length-1));
 const tags=new Map();for(const r of q){const key=r.ETIQUETA;tags.set(key,(tags.get(key)||0)+1)}console.log('tags',tags.size,'repeated',[...tags].filter(x=>x[1]>1).slice(0,8));
 const repeated=[...tags].find(x=>x[1]>1);if(repeated) console.log('repeat example',q.filter(r=>r.ETIQUETA===repeated[0]).map(r=>Object.fromEntries(['ETIQUETA','PEÇA','DAT_PROD','METRAGEM','PESO LIQUIDO','LARGURA','GR/M2','DEFEITO','QUALIDADE','REPROCESSO'].map(k=>[k,r[k]]))));
 console.log('p samples',p.filter(r=>r.SELETOR==='TECELAGEM').slice(-2));
}
