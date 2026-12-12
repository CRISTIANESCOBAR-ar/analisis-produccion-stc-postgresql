const fs=require('fs'),path=require('path'),assert=require('assert');
const [C,D,P,O,U,T,H,F]=JSON.parse(fs.readFileSync(path.join(__dirname,'datos.json')));
const num=v=>v==null||String(v).trim()===''?null:Number(String(v).replace(/\./g,'').replace(',','.'));
const day=v=>/^\d{2}\/\d{2}\/\d{4}/.test(v||'')?v.slice(6,10)+'-'+v.slice(3,5)+'-'+v.slice(0,2):String(v||'').slice(0,10);
const sum=(a,f)=>a.reduce((s,r)=>s+(f(r)||0),0);
const group=(a,f)=>{const m=new Map();for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return [...m].map(([k,v])=>({k,v}))};
const uniq=a=>[...new Set(a)];
const avg=(a,k)=>{const r=a.filter(x=>x[k]!==null&&x[k]!==undefined);return r.length?sum(r,x=>+x[k])/r.length:null};
const monthly=group(C.filter(r=>['7/1 OE','9/1 OE'].includes(r.TRAMA)),r=>day(r.DAT_PROD).slice(0,7)+'|'+r.TRAMA).map(({k,v})=>{const m=sum(v,r=>num(r.METRAGEM)),s=sum(v,r=>r.QUALIDADE==='SEGUNDA'&&r.GRP_DEF==='FIACAO'?num(r.METRAGEM):0);return{k,meters:m,segFiacao:s,pct:100*s/m}}).sort((a,b)=>a.k.localeCompare(b.k));
const oe=group(O.filter(r=>['7','9'].includes(r['TÍTULO'])&&[135,140,141,142].includes(+r['LOTE PRODUC'])),r=>Number(r['LOTE PRODUC'])+'|'+r['TÍTULO']+'|'+r.maquina).map(({k,v})=>{const kg=sum(v,r=>num(r['PROD INFORMADA']));return{k,from:v.map(r=>day(r.data_producao)).sort()[0],to:v.map(r=>day(r.data_producao)).sort().at(-1),kg,nat:sum(v,r=>num(r['CORT NAT'])),mo:sum(v,r=>num(r.mo)),natKg:sum(v,r=>num(r['CORT NAT']))/kg,moKg:sum(v,r=>num(r.mo))/kg,rpm:uniq(v.map(r=>r.rpm)),alfa:uniq(v.map(r=>r.alfa)),torsion:uniq(v.map(r=>r['TORCAO P METRO'])),cardRPM:uniq(v.map(r=>r['RPM CARD']))}}).sort((a,b)=>a.k.localeCompare(b.k));
const labs=[];
for(const [from,to,lot]of [['2026-10-06','2026-10-21',141],['2026-11-06','2026-11-13',142]])for(const title of [7,9]){
 const u=U.filter(r=>+r.nomcount===title&&new RegExp('HD-'+lot+'-+26').test(r.lote)&&!(/FLAME/i).test(r.obs||'')&&day(r.time_stamp)>=from&&day(r.time_stamp)<=to),t=T.filter(r=>+r.ne_titulo===title&&new RegExp('HD-'+lot+'-+26').test(r.lote)&&!(/FLAME/i).test(r.comment_text||'')&&day(r.assay_at)>=from&&day(r.assay_at)<=to);
 labs.push({from,to,lot,title,usterN:u.length,tensorN:t.length,uMachines:uniq(u.map(r=>r.maschnr)),tMachines:uniq(t.map(r=>r.maschnr)),cvm:avg(u,'cvm'),actualNe:avg(u,'titulo'),thick50:avg(u,'grue50'),neps140:avg(u,'neps140'),thin50:avg(u,'delg50'),tenacity:avg(t,'tenacidad'),elongation:avg(t,'elongacion'),force:avg(t,'fuerza'),work:avg(t,'trabajo'),comments:uniq(u.map(r=>r.obs))});
}
const titlesMap=new Map(group(C,r=>r.ARTIGO).map(({k,v})=>[k,uniq(v.map(r=>r.TRAMA))]));
const widthMap=new Map(group(F,r=>r['ARTIGO CODIGO']).map(({k,v})=>[k,uniq(v.map(r=>num(r.LARGURA)).filter(x=>x>0))]));
const area=a=>sum(a,r=>{const widths=widthMap.get(r.ARTIGO);return num(r.METRAGEM)*(widths?.length===1?widths[0]:num(r.LARGURA))/100});
const months=uniq(C.map(r=>day(r.DAT_PROD).slice(0,7))).sort();const points7=[];
for(const month of months){const rows=C.filter(r=>r.TRAMA==='7/1 OE'&&r.QUALIDADE==='PRIMEIRA'&&day(r.DAT_PROD).startsWith(month));const defect=D.filter(r=>titlesMap.get(r.ARTIGO)?.length===1&&titlesMap.get(r.ARTIGO)[0]==='7/1 OE'&&r.QUALIDADE==='1'&&day(r.DATA_PROD).startsWith(month)&&['205','206','207','208','210','211','212','213','214','215','219','220','221','222','223','224','225','226','229','230'].includes(r.COD_DEF));const pts=sum(defect,r=>+r.puntos);points7.push({month,points:pts,area:area(rows),pts100:100*pts/area(rows)})}
const nov7=C.filter(r=>r.TRAMA==='7/1 OE'&&day(r.DAT_PROD).startsWith('2026-11'));
const exceptional=group(nov7,r=>r.TEAR).map(({k,v})=>{const meters=sum(v,r=>num(r.METRAGEM)),seg=sum(v,r=>r.QUALIDADE==='SEGUNDA'&&r.GRP_DEF==='FIACAO'?num(r.METRAGEM):0);return{telar:k,meters,seg,pct:100*seg/meters,articles:uniq(v.map(r=>r['NM MERC']))}}).filter(r=>r.meters>=2000).sort((a,b)=>b.pct-a.pct);
const out={monthly,oe,labs,points7,exceptional,snapshot:'2026-11-20',weavingEvidence:'Planilla corregida por el usuario: 7/1 lote 142 todo noviembre; 9/1 lote 141 de OE 08 del 1 al 13 y lote 142 desde el 14. No se acredita que compartieran carga fisica individual.'};
fs.writeFileSync(path.join(__dirname,'analisis_7_1_profundo.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({monthly,oe,labs,points7,top7:exceptional.slice(0,6)},null,2));
