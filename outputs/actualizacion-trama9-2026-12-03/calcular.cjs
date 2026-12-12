const fs=require('fs'),path=require('path'),assert=require('assert');
const [rawC,rawD,rawP,rawO,rawU,rawT,rawH,F]=JSON.parse(fs.readFileSync(path.join(__dirname,'datos.json')));
const cut='2026-12-03',day=v=>/^\d{2}\/\d{2}\/\d{4}/.test(v||'')?v.slice(6,10)+'-'+v.slice(3,5)+'-'+v.slice(0,2):String(v||'').slice(0,10);
const num=v=>v==null||String(v).trim()===''?null:Number(String(v).replace(/\./g,'').replace(',','.'));
const sum=(a,f)=>a.reduce((s,r)=>s+(f(r)||0),0);
const grp=(a,f)=>{const m=new Map();for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([k,v])=>({k,v}))};
const uniq=a=>[...new Set(a)],avg=(a,k)=>{const v=a.filter(r=>r[k]!==null&&r[k]!==undefined);return v.length?sum(v,r=>+r[k])/v.length:null};
const C=rawC.filter(r=>day(r.DAT_PROD)<=cut),D=rawD.filter(r=>day(r.DATA_PROD)<=cut),P=rawP.filter(r=>day(r.DT_BASE_PRODUCAO)<=cut),O=rawO.filter(r=>day(r.data_producao)<=cut),U=rawU.filter(r=>day(r.time_stamp)<=cut),T=rawT.filter(r=>day(r.assay_at)<=cut),H=rawH.filter(r=>day(r.DATA_MOVIMENTO)<=cut);
const defs=new Set('205,206,207,208,210,211,212,213,214,215,219,220,221,222,223,224,225,226,229,230'.split(','));
const titles=new Map(grp(C,r=>r.ARTIGO).map(({k,v})=>[k,uniq(v.map(r=>r.TRAMA))]));
const widths=new Map(grp(F,r=>r['ARTIGO CODIGO'].trim()).map(({k,v})=>[k,uniq(v.map(r=>num(r.LARGURA)).filter(v=>v>0))]));
const area=a=>sum(a,r=>{const w=widths.get(r.ARTIGO?.trim());return num(r.METRAGEM)*(w?.length===1?w[0]:num(r.LARGURA))/100});
const title=r=>titles.get(r.ARTIGO)?.length===1?titles.get(r.ARTIGO)[0]:null;
const stat=a=>{const meters=sum(a,r=>num(r.METRAGEM)),second=sum(a,r=>r.QUALIDADE==='SEGUNDA'&&r.GRP_DEF==='FIACAO'?num(r.METRAGEM):0);return{rows:a.length,meters,second,pct:meters?100*second/meters:null,firstMeters:sum(a,r=>r.QUALIDADE==='PRIMEIRA'?num(r.METRAGEM):0)}};
const monthly=grp(C,r=>day(r.DAT_PROD).slice(0,7)).map(({k,v})=>{
 const ds=D.filter(r=>day(r.DATA_PROD).startsWith(k)&&r.QUALIDADE==='1'&&defs.has(r.COD_DEF));
 const met=(tr)=>{const cv=v.filter(r=>r.TRAMA===tr),dv=ds.filter(r=>title(r)===tr),pts=sum(dv,r=>+r.puntos),a=area(cv.filter(r=>r.QUALIDADE==='PRIMEIRA'));return{...stat(cv),points:pts,area:a,pts100:a?100*pts/a:null}};
 return{month:k,...stat(v),pointsFiacaoPlant:sum(ds,r=>+r.puntos),nine:met('9/1 OE'),seven:met('7/1 OE'),lastDate:v.map(r=>day(r.DAT_PROD)).sort().at(-1)};
}).sort((a,b)=>a.month.localeCompare(b.month));
const nov=C.filter(r=>day(r.DAT_PROD).startsWith('2026-11'));
const defectNov=grp(nov.filter(r=>r.TRAMA==='9/1 OE'&&r.QUALIDADE==='SEGUNDA'&&r.GRP_DEF==='FIACAO'),r=>r.COD_DE+'|'+r.DEFEITO).map(({k,v})=>({key:k,meters:sum(v,r=>num(r.METRAGEM))})).sort((a,b)=>b.meters-a.meters);
const articles=grp(nov.filter(r=>r.TRAMA==='9/1 OE'),r=>r.ARTIGO).map(({k,v})=>({article:k,name:uniq(v.map(r=>r['NM MERC'])).join(', '),...stat(v)}));
const phase=d=>d>='2026-11-01'&&d<='2026-11-13'?'01-13/11':d>='2026-11-14'&&d<='2026-11-19'?'14-19/11':d>='2026-11-20'&&d<='2026-11-30'?'20-30/11 sin confirmacion de lote':d>='2026-12-01'?'Diciembre sin confirmacion de lote':'Octubre';
const prod=P.filter(r=>r.SELETOR==='TECELAGEM'&&['7/1 OE','9/1 OE'].includes(r['TRAMA REDUZIDA 1'])&&day(r.DT_BASE_PRODUCAO)>='2026-11-01');
const perf=a=>{const b=a.filter(r=>num(r.PONTOS_LIDOS)>0&&num(r['PARADA TEC TRAMA'])!==null),e=a.filter(r=>num(r.PONTOS_LIDOS)!==null&&num(r['PONTOS_100%'])>0);const picks=sum(b,r=>num(r.PONTOS_LIDOS)),target=sum(e,r=>num(r['PONTOS_100%']));return{records:a.length,meters:sum(a,r=>num(r.METRAGEM)),stops:sum(b,r=>num(r['PARADA TEC TRAMA'])),picks,rate:picks?100*sum(b,r=>num(r['PARADA TEC TRAMA']))/picks:null,actual:sum(e,r=>num(r.PONTOS_LIDOS)),target,efficiency:target?100*sum(e,r=>num(r.PONTOS_LIDOS))/target:null}};
const phases=grp(prod,r=>r['TRAMA REDUZIDA 1']+'|'+phase(day(r.DT_BASE_PRODUCAO))).map(({k,v})=>({key:k,from:v.map(r=>day(r.DT_BASE_PRODUCAO)).sort()[0],to:v.map(r=>day(r.DT_BASE_PRODUCAO)).sort().at(-1),...perf(v)}));
const daily=grp(prod,r=>day(r.DT_BASE_PRODUCAO)+'|'+r['TRAMA REDUZIDA 1']).map(({k,v})=>({key:k,...perf(v)})).sort((a,b)=>a.key.localeCompare(b.key));
// Cohorts use complete weaving windows and all review dates available by the cut.
const cq=grp(C.filter(r=>r.TRAMA==='9/1 OE'),r=>{
 const s=day(r['DT INI TEC']),e=day(r['DT FIM TEC']);if(!s||!e||e<s)return 'Sin ventana valida';
 if(s>='2026-11-01'&&e<='2026-11-13')return '01-13/11 ventana integra';
 if(s>='2026-11-14'&&e<='2026-11-19')return '14-19/11 ventana integra';
 if(s>='2026-11-20'&&e<='2026-11-30')return '20-30/11 ventana integra lote desconocido';
 if(s>='2026-12-01')return 'Diciembre ventana integra lote desconocido';
 return 'Fuera o cruzada';
}).filter(r=>!['Fuera o cruzada','Sin ventana valida'].includes(r.k)).map(({k,v})=>({key:k,...stat(v),reviewFrom:v.map(r=>day(r.DAT_PROD)).sort()[0],reviewTo:v.map(r=>day(r.DAT_PROD)).sort().at(-1),endDates:uniq(v.map(r=>day(r['DT FIM TEC']))).sort(),byArticle:grp(v,r=>r.ARTIGO).map(({k,v})=>({article:k,...stat(v)}))}));
const labs=[];for(const [instrument,rows,field,machine]of [['Uster',U,'nomcount','maschnr'],['Tensorapid',T,'ne_titulo','maschnr']]){
 const selected=rows.filter(r=>[7,9].includes(+r[field])&&!/FLAME/i.test(r.obs||r.comment_text||'')&&/HD-14[1234]-+26/.test(r.lote||''));
 for(const {k,v}of grp(selected,r=>r.lote.replace(/--+/g,'-')+'|'+r[field]+'|'+String(r[machine]).replace(/^OR/,'').replace(/^0+/,''))){labs.push({instrument,key:k,n:v.length,from:v.map(r=>day(instrument==='Uster'?r.time_stamp:r.assay_at)).sort()[0],to:v.map(r=>day(instrument==='Uster'?r.time_stamp:r.assay_at)).sort().at(-1),...Object.fromEntries((instrument==='Uster'?['titulo','cvm','grue50','neps140','neps200']:['tenacidad','elongacion','trabajo','fuerza']).map(f=>[f,avg(v,f)]))});}
}
const newAssays=U.filter(r=>[7,9].includes(+r.nomcount)&&day(r.time_stamp)>'2026-11-20').map(r=>({id:r.testnr,date:day(r.time_stamp),title:r.nomcount,machine:r.maschnr,lot:r.lote,ne:r.titulo,cvm:r.cvm,neps:r.neps140,obs:r.obs}));
const oe=grp(O.filter(r=>[7,9].includes(+r['TÍTULO'])&&+r['LOTE PRODUC']>=141),r=>r['LOTE PRODUC']+'|'+r['TÍTULO']+'|'+r.maquina).map(({k,v})=>({key:k,from:v.map(r=>day(r.data_producao)).sort()[0],to:v.map(r=>day(r.data_producao)).sort().at(-1),kg:sum(v,r=>num(r['PROD INFORMADA'])),nat:sum(v,r=>num(r['CORT NAT'])),mo:sum(v,r=>num(r.mo)),maxMO:Math.max(...v.map(r=>num(r.mo)||0))}));
const fibers=grp(H.filter(r=>+r.LOTE_FIAC>=141&&r.UM==='KG'&&num(r.PESO)>0),r=>String(+r.LOTE_FIAC)).map(({k,v})=>({lot:k,kg:sum(v,r=>num(r.PESO)),from:v.map(r=>day(r.DATA_MOVIMENTO)).sort()[0],to:v.map(r=>day(r.DATA_MOVIMENTO)).sort().at(-1),mixtures:uniq(v.map(r=>String(+r.MISTURA))),...Object.fromEntries(['SF','UI','STR','UHML','ELG'].map(f=>{const a=v.filter(r=>num(r[f])>0);return[f,sum(a,r=>num(r[f])*num(r.PESO))/sum(a,r=>num(r.PESO))]}))}));
const adjusted=[];for(const tr of ['7/1 OE','9/1 OE']){const a=prod.filter(r=>r['TRAMA REDUZIDA 1']===tr&&day(r.DT_BASE_PRODUCAO)<='2026-11-13'),b=prod.filter(r=>r['TRAMA REDUZIDA 1']===tr&&day(r.DT_BASE_PRODUCAO)>='2026-11-14'&&day(r.DT_BASE_PRODUCAO)<='2026-11-19'),am=new Map(grp(a,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v])),bm=new Map(grp(b,r=>r.ARTIGO+'|'+r.MAQUINA).map(x=>[x.k,x.v]));let count=0,weights=0,pre=0,post=0;for(const[k,v]of am){if(!bm.has(k))continue;const aa=perf(v),bb=perf(bm.get(k));if(aa.picks<1000||bb.picks<1000)continue;const w=Math.min(aa.picks,bb.picks);weights+=w;pre+=aa.rate*w;post+=bb.rate*w;count++;}adjusted.push({title:tr,pairs:count,before:pre/weights,after:post/weights,changePct:100*(post/pre-1)})}
const loom=grp(prod.filter(r=>r['TRAMA REDUZIDA 1']==='9/1 OE'),r=>r.MAQUINA+'|'+r.ARTIGO+'|'+phase(day(r.DT_BASE_PRODUCAO))).map(({k,v})=>({key:k,...perf(v)})).filter(r=>r.picks>=1000);
const coverage=[['Calidad',C,'DAT_PROD'],['Defectos',D,'DATA_PROD'],['Tejeduria',prod,'DT_BASE_PRODUCAO'],['Open End',O,'data_producao'],['Uster',U,'time_stamp'],['Tensorapid',T,'assay_at'],['Fibra',H,'DATA_MOVIMENTO']].map(([source,a,key])=>({source,rows:a.length,from:a.map(r=>day(r[key])).sort()[0],to:a.map(r=>day(r[key])).sort().at(-1)}));
const previous=JSON.parse(fs.readFileSync(path.join(__dirname,'../analisis-fiacao-2026/resumen.json'))).monthly.find(r=>r.mes==='2026-11');
const novNow=monthly.find(r=>r.month==='2026-11');
const result={cut,coverage,monthly,defectNov,articles,phases,daily,cohorts:cq,labs,newAssays,oe,fibers,adjusted,loom,previous:{cut:'2026-11-20',november:previous},deltaReviewedNov:{meters:novNow.nine.meters-previous.trama9.metros,second:novNow.nine.second-previous.trama9.segunda_fiacao}};
fs.writeFileSync(path.join(__dirname,'analisis.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({coverage,monthly:monthly.slice(-3),defectNov,articles,phases,cohorts:cq,deltaReviewedNov:result.deltaReviewedNov,newAssays:newAssays.filter(r=>+r.title===9),oe:oe.filter(r=>r.key.split('|')[1]==='9'),adjusted},null,2));
