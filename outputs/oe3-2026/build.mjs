import fs from 'node:fs/promises';
import {Workbook,SpreadsheetFile,FileBlob} from '@oai/artifact-tool';
const dir=new URL('.',import.meta.url);
const filtered=JSON.parse(await fs.readFile(new URL('source-titulo-12_5.json',dir),'utf8'));
const src=filtered.registros;
const fin=filtered.fin, groups=new Map();
for(const r of src){const key=[r.fecha,r.turno,r.lado].join('|');const g=groups.get(key)||{cortes:0,kg:0};if(r.kg>0){g.kg+=r.kg;g.cortes+=r.cortes;}groups.set(key,g);}
const rows=[], detail=[];
for(let dt=new Date('2026-01-01T00:00:00Z');dt.toISOString().slice(0,10)<=fin;dt.setUTCDate(dt.getUTCDate()+1)){
 const fecha=dt.toISOString().slice(0,10);
 for(const turno of ['A','B','C']){
 const a=groups.get(`${fecha}|${turno}|A`),b=groups.get(`${fecha}|${turno}|B`);
 rows.push([(dt.getTime()/86400000+25569),turno,a?.kg>0?a.cortes/a.kg:null,b?.kg>0?b.cortes/b.kg:null]);
 detail.push([(dt.getTime()/86400000+25569),turno,a?.kg>0?a.cortes:null,a?.kg>0?a.kg:null,b?.kg>0?b.cortes:null,b?.kg>0?b.kg:null]);
 }
}
const localPath=name=>new URL(name,dir).pathname.replace(/^\/([A-Za-z]:)/,'$1');
const wb=await SpreadsheetFile.importXlsx(await FileBlob.load(localPath('OE3_Cortes_por_kg_2026.xlsx')));const s=wb.worksheets.getItem('Cortes por turno');const d=wb.worksheets.getItem('Base de cálculo');
s.getRange('A1').values=[['Open End 3 · Cortes naturales/kg · Título 12,5']];
s.getRange('A2').values=[['Desde 01/01/2026 hasta '+fin.split('-').reverse().join('/')]];
s.getRange('A3').values=[['Vacío: sin producción o sin registro. Cero: hubo producción sin cortes.']];
s.getRange('A4').values=[['Fuente: producción OE. Tasa = suma de cortes naturales / suma de kg por día, turno y lado.']];
s.getRange('A6:D6').values=[['Fecha','Turno','Lado A · cortes/kg','Lado B · cortes/kg']];
s.getRange(`A7:D${rows.length+6}`).values=rows;
d.getRange('A1:F1').values=[['Fecha','Turno','Cortes naturales A','Producción A (kg)','Cortes naturales B','Producción B (kg)']];
d.getRange(`A2:F${detail.length+1}`).values=detail;
for(const [sh,start,n,col]of [[s,6,rows.length,4],[d,1,detail.length,6]]){
 sh.showGridLines=false;sh.getRangeByIndexes(0,0,n+start,col).format.font={name:'Arial',size:11};
 sh.getRangeByIndexes(start-1,0,1,col).format={fill:'#243746',font:{bold:true,color:'#FFFFFF'},rowHeight:30};
 sh.getRangeByIndexes(start,0,n,1).setNumberFormat('dd/mm/yyyy');
 sh.getRangeByIndexes(0,0,n+start,1).format.columnWidth=15;
 sh.getRangeByIndexes(0,1,n+start,1).format.columnWidth=10;
 sh.getRangeByIndexes(0,2,n+start,col-2).format.columnWidth=24;
 sh.freezePanes.freezeRows(start);
}
s.getRange('A1').format.font={size:16,bold:true,color:'#243746'};
s.getRange(`C7:D${rows.length+6}`).setNumberFormat('0.0000');
d.getRange(`C2:F${detail.length+1}`).setNumberFormat('#,##0.00');
wb.recalculate();
console.log((await wb.inspect({kind:'region',sheetId:s.id,range:'A6:D12',maxChars:1500,tableMaxRows:7})).ndjson);
const file=await SpreadsheetFile.exportXlsx(wb);await file.save(localPath('OE3_Cortes_por_kg_2026_Titulo_12_5.xlsx'));
try{const preview=await wb.render({sheetName:s.name,range:'A39:D48',scale:1,format:'png'});await fs.writeFile(new URL('preview-titulo.png',dir),new Uint8Array(await preview.arrayBuffer()));}catch(e){console.log('Preview:',e.message);}
console.log(JSON.stringify({filas:rows.length,hasta:fin,valoresA:rows.filter(r=>r[2]!==null).length,valoresB:rows.filter(r=>r[3]!==null).length,vacios:rows.reduce((n,r)=>n+Number(r[2]===null)+Number(r[3]===null),0)}));

