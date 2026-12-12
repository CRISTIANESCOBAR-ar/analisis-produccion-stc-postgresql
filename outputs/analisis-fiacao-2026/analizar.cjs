const fs=require('fs'),path=require('path');
const [c,d,p,o,u,t,h,f]=JSON.parse(fs.readFileSync(path.join(__dirname,'datos.json')));
const num=v=>v==null||String(v).trim()===''?null:Number(String(v).trim().replace(/\./g,'').replace(',','.'));
const fecha=v=>{const s=String(v||'');return /^\d{2}\/\d{2}\/\d{4}/.test(s)?s.slice(6,10)+'-'+s.slice(3,5)+'-'+s.slice(0,2):s.slice(0,10)};
const sum=(a,fn)=>a.reduce((s,r)=>s+(fn(r)||0),0);
const groups=(a,fn)=>{const m=new Map();for(const r of a){const k=fn(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([k,v])=>({k,v}));};
const uniq=a=>[...new Set(a)];
const defs=new Set('205,206,207,208,210,211,212,213,214,215,219,220,221,222,223,224,225,226,229,230'.split(','));
const cut='2026-11-20';
const C=c.filter(r=>fecha(r.DAT_PROD)<=cut),D=d.filter(r=>fecha(r.DATA_PROD)<=cut),P=p.filter(r=>fecha(r.DT_BASE_PRODUCAO)<=cut);
const fmap=new Map(groups(f,r=>r['ARTIGO CODIGO'].trim()).map(({k,v})=>[k,{n:v.length,width:uniq(v.map(r=>num(r.LARGURA))).filter(x=>x>0)}]));
const ck=r=>[r.PARTIDA?.trim(),r['PEÇA']?.trim().slice(-3),r.ETIQUETA?.trim(),r.ARTIGO,r.DAT_PROD,{PRIMEIRA:'1',SEGUNDA:'2',RETALHO:'3'}[r.QUALIDADE]].join('|');
const dk=r=>[r.PARTIDA?.trim(),r.PECA?.trim(),r.ETIQUETA?.trim(),r.ARTIGO,r.DATA_PROD,r.QUALIDADE].join('|');
const cm=new Map(groups(C,ck).map(({k,v})=>[k,v]));
const stats=a=>{const meters=sum(a,r=>num(r.METRAGEM)),seg=sum(a,r=>r.QUALIDADE==='SEGUNDA'&&r.GRP_DEF==='FIACAO'?num(r.METRAGEM):0);return {filas:a.length,metros:meters,segunda_fiacao:seg,pct:100*seg/meters};};
const monthly=groups(C,r=>fecha(r.DAT_PROD).slice(0,7)).map(({k,v})=>({mes:k,...stats(v),trama9:stats(v.filter(r=>r.TRAMA==='9/1 OE'))})).sort((a,b)=>a.mes.localeCompare(b.mes));
const matched=[],unmatched=[];for(const r of D){const a=cm.get(dk(r));if(a?.length&&uniq(a.map(x=>x.TRAMA)).length===1)matched.push({...r,c:a[0]});else unmatched.push({...r,matches:a?.length||0});}
const points=groups(matched.filter(r=>r.QUALIDADE==='1'&&defs.has(r.COD_DEF)),r=>fecha(r.DATA_PROD).slice(0,7)).map(({k,v})=>{
 const ca=C.filter(r=>fecha(r.DAT_PROD).slice(0,7)===k&&r.QUALIDADE==='PRIMEIRA');
 const area=ar=>sum(ar,r=>{const w=fmap.get(r.ARTIGO?.trim())?.width;return num(r.METRAGEM)*(w?.length===1?w[0]:num(r.LARGURA))/100});
 const nine=v.filter(r=>r.c.TRAMA==='9/1 OE');return {mes:k,puntos:sum(v,r=>Number(r.puntos)),area:area(ca),pts100:100*sum(v,r=>Number(r.puntos))/area(ca),puntos9:sum(nine,r=>Number(r.puntos)),area9:area(ca.filter(r=>r.TRAMA==='9/1 OE')),pts100_9:100*sum(nine,r=>Number(r.puntos))/area(ca.filter(r=>r.TRAMA==='9/1 OE'))};}).sort((a,b)=>a.mes.localeCompare(b.mes));
const secondDefs=groups(C.filter(r=>r.GRP_DEF==='FIACAO'&&r.QUALIDADE==='SEGUNDA'&&r.TRAMA==='9/1 OE'),r=>fecha(r.DAT_PROD).slice(0,7)+'|'+r.COD_DE+'|'+r.DEFEITO).map(({k,v})=>({k,metros:sum(v,r=>num(r.METRAGEM))}));
const oe=groups(o,r=>fecha(r.data_producao).slice(0,7)+'|'+r.maquina+'|'+r['LOTE PRODUC']+'|'+r['TÍTULO']+'|'+r['DESC ITEM']).map(({k,v})=>({k,filas:v.length,desde:uniq(v.map(r=>fecha(r.data_producao))).sort()[0],hasta:uniq(v.map(r=>fecha(r.data_producao))).sort().at(-1),kg:sum(v,r=>num(r['PROD INFORMADA'])),cortes:sum(v,r=>num(r['CORT NAT'])),mo:sum(v,r=>num(r.mo)),s:sum(v,r=>num(r.s)),l:sum(v,r=>num(r.l)),n:sum(v,r=>num(r.n)),max_cortes:Math.max(...v.map(r=>num(r['CORT NAT'])||0)),max_mo:Math.max(...v.map(r=>num(r.mo)||0))}));
const prod=groups(P.filter(r=>r.SELETOR==='TECELAGEM'),r=>fecha(r.DT_BASE_PRODUCAO).slice(0,7)+'|'+r['TRAMA REDUZIDA 1']).map(({k,v})=>({k,filas:v.length,metros:sum(v,r=>num(r.METRAGEM)),rupturas:sum(v,r=>num(r.RUPTURAS)),parada_trama:sum(v,r=>num(r['PARADA TEC TRAMA'])),batidas:sum(v,r=>num(r.BATIDAS)),lotes:uniq(v.map(r=>r['LOTE FIACAO'])),maquinas_fiacao:uniq(v.map(r=>r['MAQ FIACAO']))}));
const resumen={cobertura:[['calidad',C,'DAT_PROD'],['defectos',D,'DATA_PROD'],['produccion',P,'DT_BASE_PRODUCAO'],['oe',o,'data_producao'],['uster',u,'time_stamp'],['tensorapid',t,'assay_at'],['fibra',h,'DATA_MOVIMENTO']].map(([tabla,a,key])=>({tabla,n:a.length,min:a.map(r=>fecha(r[key])).sort()[0],max:a.map(r=>fecha(r[key])).sort().at(-1)})),quality_keys:{duplicados:groups(C,ck).filter(r=>r.v.length>1).length,defectos_matched:matched.length,defectos_unmatched:unmatched.length,puntos_unmatched:sum(unmatched,r=>Number(r.puntos)),ejemplos_unmatched:unmatched.slice(0,3)},monthly,points,secondDefs,oe,prod,prod_examples:P.filter(r=>r.SELETOR==='TECELAGEM').slice(-3),top_nov9:groups(C.filter(r=>r.TRAMA==='9/1 OE'&&r.GRP_DEF==='FIACAO'&&r.QUALIDADE==='SEGUNDA'&&fecha(r.DAT_PROD).startsWith('2026-11')),r=>r.ARTIGO+'|'+r['NM MERC']).map(({k,v})=>({k,...stats(C.filter(r=>r.ARTIGO===v[0].ARTIGO&&fecha(r.DAT_PROD).startsWith('2026-11')))})),uster9:u.filter(r=>Number(r.nomcount)===9&&!/FLAME/i.test(r.obs||'')),tensor9:t.filter(r=>Number(r.ne_titulo)===9&&!/FLAME/i.test(r.comment_text||'')),fiber_lotes:uniq(h.map(r=>r.LOTE_FIAC)),fiber_examples:h.slice(-2)};
fs.writeFileSync(path.join(__dirname,'resumen.json'),JSON.stringify(resumen,null,2));
console.log(JSON.stringify({cobertura:resumen.cobertura,keys:resumen.quality_keys,monthly,points,top_nov9:resumen.top_nov9,prod_examples:resumen.prod_examples},null,2));
module.exports={C,D,P,o,u,t,h,f,num,fecha,sum,groups,uniq,defs,matched,fmap,resumen};
