import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('outputs/tebas-warden/resumen.json'));
for(const [code,a]of Object.entries(d.articles)){console.log(code,'common P',a.commonProduction,'common Q',a.commonQuality);console.log('months',a.productionByMonth.map(x=>[x.month,x.rows,x.rpm.toFixed(1),x.efficiency.toFixed(2),x.finishedMetersH.toFixed(2)]));}
const [t,w]=Object.values(d.articles);const shared=t.byLoom.filter(x=>w.byLoom.some(y=>y.loom===x.loom));console.log('shared looms',shared.map(x=>{const b=w.byLoom.find(y=>y.loom===x.loom);return {loom:x.loom,tHours:x.hours,wHours:b.hours,tRpm:x.rpm,wRpm:b.rpm,tEf:x.efficiency,wEf:b.efficiency,tM:x.finishedMetersH,wM:b.finishedMetersH}}));
