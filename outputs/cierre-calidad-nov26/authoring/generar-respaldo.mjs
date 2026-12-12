import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Workbook,SpreadsheetFile} from '@oai/artifact-tool';
const here=path.dirname(fileURLToPath(import.meta.url));
const out=path.dirname(here);
const d=JSON.parse(await fs.readFile(path.join(out,'analisis-cierre.json'),'utf8'));
const a=d.meses['11'],o=d.meses['10'];
const wb=Workbook.create();
const summary=wb.worksheets.add('Resumen');
const degraded=wb.worksheets.add('Degradacion');
const first=wb.worksheets.add('Primera');
const lots=wb.worksheets.add('Partidas');
const names=Object.fromEntries(a.sectores.map(s=>[s.key,s.nombre]));
const navy='#17324D',pale='#F2F5F8';
function base(sh,title,source,lastcol,lastrow){
  sh.showGridLines=false;
  sh.getRange(`A1:${lastcol}${lastrow}`).format.font={name:'Arial',size:10,color:'#1F2937'};
  sh.getRange(`A1:${lastcol}${lastrow}`).format.verticalAlignment='center';
  sh.getRange(`A1:${lastcol}${lastrow}`).format.rowHeight=23;
  sh.getRange('A2').values=[[title]];
  sh.getRange('A2').format.font={name:'Arial',size:16,bold:true};
  sh.getRange('A3').values=[[source]];
  sh.getRange('A3').format.font={italic:true,color:'#586574',size:10};
  sh.getRange(`A1:${lastcol}${lastrow}`).format.columnWidth=18;
}
function header(sh,range){
  sh.getRange(range).format={fill:navy,font:{name:'Arial',size:10,bold:true,color:'#FFFFFF'},wrapText:true,rowHeight:36,horizontalAlignment:'center',verticalAlignment:'center'};
}
function body(sh,start,end,lastcol){
  for(let row=start;row<=end;row+=2)sh.getRange(`A${row}:${lastcol}${row}`).format.fill=pale;
  sh.freezePanes.freezeRows(start-1);
}
const date=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date(d.extraccion));
const rowsD=[];const rowsP=[];
for(const [key,m] of [['10',o],['11',a]]){
  for(const r of m.top_degradacion)rowsD.push([`2026-${key}`,names[r.sector],r.codigo,r.defecto,r.metros,null]);
  for(const r of m.top_puntos)rowsP.push([`2026-${key}`,r.codigo,r.defecto,r.puntos,null]);
}
const dend=5+rowsD.length,pend=5+rowsP.length;
base(degraded,'Metros de segunda y retazo',`Fuente: tb_calidad EMP=STC, agrupada por mes, sector y defecto. Extracción ${date} ART.`,'F',dend);
degraded.getRange('A5:F5').values=[['Mes productivo','Sector','Código','Defecto de origen','Metros degradados','% degradación mes']];
degraded.getRange(`A6:F${dend}`).values=rowsD;
degraded.getRange(`F6:F${dend}`).formulas=rowsD.map((_,i)=>[`=E${i+6}/SUMIF($A$6:$A$${dend},A${i+6},$E$6:$E$${dend})`]);
header(degraded,'A5:F5');body(degraded,6,dend,'F');
degraded.getRange(`D1:D${dend}`).format.columnWidth=45;
degraded.getRange(`E6:E${dend}`).setNumberFormat('#,##0.00');degraded.getRange(`F6:F${dend}`).setNumberFormat('0.00%');
degraded.tables.add(`A5:F${dend}`,true,'MetrosDegradados');

base(first,'Puntos de defecto en primera calidad',`Fuente: tb_defectos FILIAL=05 y QUALIDADE=1, agrupada por mes y defecto. Extracción ${date} ART.`,'E',pend);
first.getRange('A5:E5').values=[['Mes productivo','Código','Defecto de origen','Puntos primera','% puntos mes']];
first.getRange(`A6:E${pend}`).values=rowsP;
first.getRange(`E6:E${pend}`).formulas=rowsP.map((_,i)=>[`=D${i+6}/SUMIF($A$6:$A$${pend},A${i+6},$D$6:$D$${pend})`]);
header(first,'A5:E5');body(first,6,pend,'E');
first.getRange(`C1:C${pend}`).format.columnWidth=48;first.getRange(`D6:D${pend}`).setNumberFormat('#,##0');first.getRange(`E6:E${pend}`).setNumberFormat('0.00%');
first.tables.add(`A5:E${pend}`,true,'PuntosPrimera');

const rowsL=a.partidas.map(r=>[names[r.sector],r.partida,r.articulo,r.codigo,r.defecto,r.metros]);const lend=5+rowsL.length;
base(lots,'Partidas y artículos degradados noviembre 2026',`Fuente: tb_calidad EMP=STC. Combinación de sector, partida, artículo y defecto. Extracción ${date} ART.`,'F',lend);
lots.getRange('A5:F5').values=[['Sector','Partida','Artículo','Código','Defecto de origen','Metros degradados']];
// La fuente usa identificadores de siete dígitos; el formato también preserva
// su lectura en el renderizador, que interpreta cadenas numéricas al pintar.
lots.getRange(`B6:B${lend}`).setNumberFormat('0000000');
lots.getRange(`A6:F${lend}`).values=rowsL;header(lots,'A5:F5');body(lots,6,lend,'F');
lots.getRange(`C1:C${lend}`).format.columnWidth=24;lots.getRange(`E1:E${lend}`).format.columnWidth=45;lots.getRange(`F6:F${lend}`).setNumberFormat('#,##0.00');
lots.tables.add(`A5:F${lend}`,true,'PartidasDegradadas');

base(summary,'Cierre de calidad noviembre 2026',`Datos reales. Extracción ${date} ART. Metros lineales; tasas sobre total revisado de planta.`,'L',35);
summary.tabColor=navy;
summary.getRange('A5:C5').values=[['Indicador','2026-10','2026-11']];header(summary,'A5:C5');
summary.getRange('A6:C16').values=[
['Primera calidad m',o.calidades.PRIMEIRA,a.calidades.PRIMEIRA],
['Segunda calidad m',o.calidades.SEGUNDA,a.calidades.SEGUNDA],
['Retazo m',o.calidades.RETALHO,a.calidades.RETALHO],
['Total revisado m',null,null],['Primera calidad %',null,null],['Meta mínima primera',.955,.955],['Desvío primera pp',null,null],
[null,null,null],['Área primera m²',o.area_primera_m2,a.area_primera_m2],['Puntos primera',null,null],['Puntos por 100 m²',null,null]];
for(const col of ['B','C']){
 summary.getRange(`${col}9:${col}10`).formulas=[[`=SUM(${col}6:${col}8)`],[`=${col}6/${col}9`]];
 summary.getRange(`${col}12`).formulas=[[`=(${col}10-${col}11)*100`]];
 summary.getRange(`${col}15:${col}16`).formulas=[[`=SUMIF(Primera!$A$6:$A$${pend},${col}$5,Primera!$D$6:$D$${pend})`],[`=${col}15/${col}14*100`]];
}
summary.getRange('B6:C16').setNumberFormat('#,##0.00');summary.getRange('B15:C15').setNumberFormat('#,##0');summary.getRange('B10:C11').setNumberFormat('0.00%');summary.getRange('B12:C12').setNumberFormat('+0.00;-0.00;0.00');
summary.getRange('E6').values=[['Fuentes y definición']];summary.getRange('E6').format.font={bold:true};
summary.getRange('E7:E11').values=[['tb_calidad EMP=STC. Fechas DAT_PROD.'],['tb_defectos FILIAL=05. Fechas DATA_PROD.'],['Área primera: metros × ancho de ficha en cm / 100.'],['Metas: resumen de Calidad por sectores del sistema.'],['Sin eliminación automática de etiquetas o eventos repetidos.']];
summary.getRange('E13').values=[['Primera cae 0,85 pp frente a octubre; Hilandería y Acabamiento exceden sus metas.']];
summary.getRange('A19:L19').values=[['Sector','Meta máxima','Octubre m','Noviembre m','Octubre %','Noviembre %','Cambio pp','Desvío meta pp','Exceso relativo','Permitido m','Exceso m','Estado']];header(summary,'A19:L19');
const ordered=[...a.sectores].sort((x,y)=>y.exceso_m-x.exceso_m);
for(let i=0;i<ordered.length;i++){
 const s=ordered[i],r=20+i;
 summary.getRange(`A${r}:B${r}`).values=[[s.nombre,s.meta/100]];
 summary.getRange(`C${r}:L${r}`).formulas=[[
 `=SUMIFS(Degradacion!$E$6:$E$${dend},Degradacion!$A$6:$A$${dend},$B$5,Degradacion!$B$6:$B$${dend},A${r})`,
 `=SUMIFS(Degradacion!$E$6:$E$${dend},Degradacion!$A$6:$A$${dend},$C$5,Degradacion!$B$6:$B$${dend},A${r})`,
 `=C${r}/$B$9`,`=D${r}/$C$9`,`=(F${r}-E${r})*100`,`=(F${r}-B${r})*100`,`=MAX(0,F${r}/B${r}-1)`,`=$C$9*B${r}`,`=MAX(0,D${r}-J${r})`,`=IF(F${r}>B${r},"Excede","Cumple")`]];
}
summary.getRange('B20:B24').setNumberFormat('0.00%');summary.getRange('E20:F24').setNumberFormat('0.00%');summary.getRange('I20:I24').setNumberFormat('0.00%');
for(const rg of ['C20:D24','J20:K24'])summary.getRange(rg).setNumberFormat('#,##0.00');
summary.getRange('G20:H24').setNumberFormat('+0.00;-0.00;0.00');
summary.getRange('A26').values=[['Exceso sectorial m']];summary.getRange('K26').formulas=[['=SUM(K20:K24)']];summary.getRange('K26').setNumberFormat('#,##0.00');
summary.getRange('A28').values=[['Faltante global m']];summary.getRange('C28').formulas=[['=MAX(0,C9*C11-C6)']];summary.getRange('C28').setNumberFormat('#,##0.00');
summary.getRange('A30').values=[['Hilandería, Índigo, Tejeduría y Acabamiento: segunda calidad. General: retazo.']];
summary.getRange('A31').values=[['Exceso sectorial: suma de excesos positivos sin compensaciones. Faltante global: metros para alcanzar la meta de primera.']];
summary.getRange('A33').values=[['Controles: total y sectores conciliados; 0 filas completas idénticas en tb_calidad; ancho de ficha para el 100% de primera.']];
summary.getRange('A34').values=[['Respaldo estático de la extracción. Los cálculos recalculan al editar los datos y las metas; el orden de filas es el del cierre.']];
summary.getRange('A1:A35').format.columnWidth=26;summary.getRange('B1:L35').format.columnWidth=17;
summary.getRange('B20:K24').format.horizontalAlignment='right';summary.getRange('B6:C16').format.horizontalAlignment='right';
for(const row of [20,22,24])summary.getRange(`A${row}:L${row}`).format.fill=pale;
summary.getRange('A26:L26').format.font={bold:true};
summary.getRange('A20:L24').conditionalFormats.addCustom('$H20>0',{fill:'#FEECEC',font:{color:'#A12828'}});
summary.getRange('L20:L24').conditionalFormats.add('containsText',{text:'Cumple',format:{font:{color:'#246444',bold:true}}});
summary.getRange('L20:L24').conditionalFormats.add('containsText',{text:'Excede',format:{font:{color:'#A12828',bold:true}}});
summary.getRange('C12').conditionalFormats.add('cellIs',{operator:'lessThan',formula:0,format:{font:{color:'#A12828',bold:true}}});
wb.recalculate();
const validation=await wb.inspect({kind:'table',range:'Resumen!A19:L24',include:'values,formulas',tableMaxRows:6,tableMaxCols:12,maxChars:4500});
console.log(validation.ndjson);
const v=summary.getRange('C9:C12').values;
if(Math.abs(v[0][0]-a.total)>.005||Math.abs(v[1][0]-a.primera_pct/100)>1e-10)throw new Error('Totales no concilian');
const excess=summary.getRange('K26').values[0][0];if(Math.abs(excess-ordered.reduce((s,r)=>s+r.exceso_m,0))>.005)throw new Error('Exceso no concilia');
const errors=await wb.inspect({kind:'match',searchTerm:'#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!',options:{useRegex:true,maxResults:30},maxChars:1500});console.log(errors.ndjson);
// Cambiar una meta en memoria verifica que estado y exceso responden; se restaura antes de exportar.
const original=summary.getRange('B20').values[0][0];summary.getRange('B20').values=[[.02]];wb.recalculate();
if(summary.getRange('L20').values[0][0]!=='Cumple'||summary.getRange('K20').values[0][0]!==0)throw new Error('Estado no recalcula');
summary.getRange('B20').values=[[original]];wb.recalculate();
for(const [sheetName,range,file] of [['Resumen','A2:L34','excel-resumen.png'],['Degradacion','A5:F15','excel-degradacion.png'],['Primera','A5:E15','excel-primera.png'],['Partidas','A5:F15','excel-partidas.png']]){
 const preview=await wb.render({sheetName,range,scale:1.4,format:'png'});await fs.writeFile(path.join(out,file),new Uint8Array(await preview.arrayBuffer()));
}
const output=await SpreadsheetFile.exportXlsx(wb);await output.save(path.join(out,'Respaldo_Cierre_Calidad_Noviembre_2026.xlsx'));
console.log(JSON.stringify({archivo:'Respaldo_Cierre_Calidad_Noviembre_2026.xlsx',metrostotal:summary.getRange('C9').values,exceso:summary.getRange('K26').values,puntos100:summary.getRange('C16').values,partidas:rowsL.length}));
