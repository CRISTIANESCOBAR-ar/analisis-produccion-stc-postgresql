const fs=require('fs'),path=require('path'),assert=require('assert');
const {execFileSync}=require('child_process');
const base=__dirname;
for(const script of ['analizar.cjs','simular_ajuste_energia.cjs'])execFileSync(process.execPath,[path.join(base,script)],{stdio:'pipe'});
const comparison=require('./analisis.json'),energy=require('./ajuste_energia_estimado.json'),config=require('./ajuste_energia_config.json');
assert.equal(config.escenario_principal,'commonAll');
const updated=[comparison.before,comparison.after].map(row=>{
 const e=energy.byLot.find(r=>+r.lot===+row.lot);assert(e);
 assert(Math.abs(e.originalEfficiency-row.reportedEfficiencyHoursWeighted)<1e-8);
 const days=new Set(row.turns.map(r=>r.date+'|'+r.shift));
 const affected=energy.affectedRows.filter(r=>+r.lot===+row.lot);
 assert(affected.every(r=>days.has(r.date+'|'+r.shift)));
 assert.equal(e.recordedMinutes,row.hours*60);
 for(const s of Object.values(e.scenarios)){assert(s.adjustedEfficiency>=e.originalEfficiency);assert(s.adjustedEfficiency<=100);assert.equal(s.lostMinutes+s.availableMinutes,e.recordedMinutes);}
 return {...row,efficiency:{reported:e.originalEfficiency,adjustedEstimated:e.scenarios.commonAll.adjustedEfficiency,energyMinutesExcluded:e.scenarios.commonAll.lostMinutes,recordedMinutes:e.recordedMinutes,availableMinutes:e.scenarios.commonAll.availableMinutes,alternativeAdjustedEstimated:e.scenarios.majority80.adjustedEfficiency,alternativeEnergyMinutes:e.scenarios.majority80.lostMinutes,method:'TEARES401 - tramo comun a todos los telares',sourceType:'indirecta, supuesto aprobado por usuario',affectedRecords:affected}};
});
const result={cut:'2026-12-10',title:'9/1 OE',machine:'OE08',energyAdjustmentStatus:config.estado,config,lots:updated,energy,comparison,traceability:require('../transicion142-143-2026-12-10/confirmacion_usuario.json')};
fs.writeFileSync(path.join(base,'seguimiento_actualizado.json'),JSON.stringify(result,null,2));
// Update the existing lot-monitoring base while retaining its laboratory cut and observations.
const monitorFile=path.join(base,'../seguimiento-lotes-9-2026/seguimiento.json');
const monitor=JSON.parse(fs.readFileSync(monitorFile));
monitor.energyAdjustmentUpdatedAt='2026-12-10';
monitor.energyAdjustmentConfig=config;
monitor.method.energy='Eficiencia informada por tiempo y ajustada estimada por TEARES401. Base principal: tramo comun de todos los telares; sensibilidad>=80%.';
monitor.method.traceability='142 OE08 hasta cambio durante05/12;143 OE08 desde ese dia sinhora exacta;05/12 ysegmentos cruzados como transicion. Prueba previa143:CAPRI0567617 telar74.';
for(const collection of ['summary','recent'])for(const row of monitor[collection]||[]){const match=updated.find(r=>row.key===String(r.lot)+'|8');if(match){row.oe.efficiency=match.efficiency;row.oe.energyAdjustmentCut='2026-12-10';}}
fs.writeFileSync(monitorFile,JSON.stringify(monitor,null,2));
console.log(JSON.stringify({lots:updated.map(r=>({lot:r.lot,kg:r.kg,...r.efficiency,affectedRecords:undefined})),monitorUpdated:monitorFile},null,2));
