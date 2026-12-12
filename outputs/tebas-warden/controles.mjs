import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('outputs/tebas-warden/historicos.json'));
const n=v=>v==null||v===''?null:Number(String(v).includes(',')?String(v).replaceAll('.','').replace(',','.'):v);
const day=s=>String(s).slice(6,10)+'-'+String(s).slice(3,5)+'-'+String(s).slice(0,2);
const p=d.produccion.filter(r=>r.SELETOR==='TECELAGEM'&&r.R!=='R'&&day(r.DT_BASE_PRODUCAO)>='2024-11-17'&&day(r.DT_BASE_PRODUCAO)<='2025-06-23');
const sum=(rs,k)=>rs.reduce((s,r)=>s+(n(r[k])||0),0);
const stat=rs=>({records:rs.length,hours:sum(rs,'TEMPO LEIT MIN')/60,finishedMetersH:sum(rs,'METRAGEM ENCOLH')/(sum(rs,'TEMPO LEIT MIN')/60),eff:100*sum(rs,'PONTOS_LIDOS')/sum(rs,'PONTOS_100%')});
const codes=['PI311004G5920','AI311102G5561'];const sets=codes.map(c=>new Set(p.filter(r=>r.ARTIGO===c).map(r=>r.MAQUINA+'|'+day(r.DT_BASE_PRODUCAO).slice(0,7))));const cells=new Set([...sets[0]].filter(k=>sets[1].has(k)));
const check={cells:cells.size,articles:{}};
for(const c of codes){const rs=p.filter(r=>r.ARTIGO===c);const q=d.calidad.filter(r=>r.ARTIGO===c&&r.REPROCESSO!=='R'&&day(r.DAT_PROD)>='2025-01-27'&&day(r.DAT_PROD)<='2025-06-28');const area=q.reduce((s,r)=>s+n(r.METRAGEM)*n(r.LARGURA)/100,0);
check.articles[c]={matchedLoomMonths:stat(rs.filter(r=>cells.has(r.MAQUINA+'|'+day(r.DT_BASE_PRODUCAO).slice(0,7)))),withoutOver100:stat(rs.filter(r=>n(r.PONTOS_LIDOS)<=n(r['PONTOS_100%']))),qualityAll:{records:q.length,meters:sum(q,'METRAGEM'),gsm:sum(q,'PESO LIQUIDO')*1000/area,width:q.reduce((s,r)=>s+n(r.METRAGEM)*n(r.LARGURA),0)/sum(q,'METRAGEM')}};}
const t=p.filter(r=>r.ARTIGO===codes[0]);const cellsT=[...cells].map(k=>({k,rs:t.filter(r=>r.MAQUINA+'|'+day(r.DT_BASE_PRODUCAO).slice(0,7)===k)}));const totalH=sum(cellsT.flatMap(x=>x.rs),'TEMPO LEIT MIN');
check.sameLoomMonthSameWeights=codes.map(c=>({code:c,mH:cellsT.reduce((s,x)=>{const rs=p.filter(r=>r.ARTIGO===c&&r.MAQUINA+'|'+day(r.DT_BASE_PRODUCAO).slice(0,7)===x.k);return s+stat(rs).finishedMetersH*sum(x.rs,'TEMPO LEIT MIN')/totalH},0)}));
fs.writeFileSync('outputs/tebas-warden/controles.json',JSON.stringify(check,null,2));console.log(JSON.stringify(check,null,2));
