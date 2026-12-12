const fs=require('fs'),path=require('path'),assert=require('assert');
const x=JSON.parse(fs.readFileSync(path.join(__dirname,'fifo_resultado_10pct.json')));
const number=v=>v==null||String(v).trim()===''?null:Number(String(v).replace(/\./g,'').replace(',','.'));
const sum=(a,key)=>a.reduce((s,r)=>s+(r[key]||0),0);
const rows=x.base.allocated.map(r=>({d:r.day,a:r.ARTIGO,m:r.MAQUINA,p:r.picks,t:number(r['PONTOS_100%']),s:r.stops,kg:r.kg*1.1,meters:r.meters}));
assert.equal(rows.length,1878);assert(rows.every(r=>r.t===null||Number.isFinite(r.t)));
function aggregate(rs){const p=rs.filter(r=>r.p>0&&r.s!==null),ef=rs.filter(r=>r.p!==null&&r.p>=0&&r.t>0);return{picks:sum(p,'p'),stops:sum(p,'s'),rate:sum(p,'p')?sum(p,'s')/sum(p,'p')*100:null,actual:sum(ef,'p'),theoretical:sum(ef,'t'),efficiency:sum(ef,'t')?sum(ef,'p')/sum(ef,'t')*100:null,rows:rs.length,effExcluded:rs.length-ef.length};}
const daily=x.base.daily.map(r=>({d:r.day,parts:r.parts,kg:r.demand,stock:r.stock,...aggregate(rows.filter(x=>x.d===r.day))}));
assert(Math.abs(sum(rows,'kg')-x.base.consumed)<1e-6);
assert(Math.abs(18038+x.base.received-x.base.consumed-x.base.stock)<1e-6);
const labels={'135|050408':'135 · OE 08','140|050408':'140 · OE 08','141|050408':'141 · OE 08','142|050410':'142 · OE 10','142|050408':'142 · OE 08'};
const names=Object.fromEntries(x.base.allocated.map(r=>[r.ARTIGO,r.name]));
const data={daily,rows,labels,names,assumptions:{additional:0.1,releaseLagDays:1,openingKg:18038},summary:aggregate(rows)};
fs.writeFileSync(path.join(__dirname,'grafico_trama9_datos.json'),JSON.stringify(data));
const file=path.join(__dirname,'trama9-lotes-roturas-eficiencia.html');
const source=fs.readFileSync(file,'utf8');
fs.writeFileSync(file,source.replace(/<script type="application\/json" id="trama9-data">[\s\S]*?<\/script>/,'<script type="application/json" id="trama9-data">'+JSON.stringify(data).replace(/</g,'\\u003c')+'</script>'));
for(const a of [null,...Object.keys(names)]){const subset=a?rows.filter(r=>r.a===a):rows;const s=aggregate(subset);assert(s.efficiency===null||Number.isFinite(s.efficiency));}
console.log(JSON.stringify({summary:data.summary,dias:daily.length,transiciones:daily.filter(r=>Object.keys(r.parts).length>1).map(r=>r.d),kg:x.base.consumed,stock:x.base.stock,eficienciasFueraDeRango:daily.filter(r=>r.efficiency!==null&&(r.efficiency>100||r.efficiency<0)).map(r=>({d:r.d,e:r.efficiency})),size:fs.statSync(file).size}));
