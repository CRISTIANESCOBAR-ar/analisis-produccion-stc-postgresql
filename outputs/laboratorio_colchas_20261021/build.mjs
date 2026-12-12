import fs from 'node:fs/promises';
import {Workbook,SpreadsheetFile} from 'file:///C:/Users/crist/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs';
const dir='C:/stc-produccion-v2/outputs/laboratorio_colchas_20261021';
const d=JSON.parse(await fs.readFile(dir+'/extraccion.json','utf8'));const wb=Workbook.create();
function sheet(name,headers,rows){const s=wb.worksheets.add(name);s.showGridLines=false;s.getRangeByIndexes(0,0,1,headers.length).values=[headers];if(rows.length)s.getRangeByIndexes(1,0,rows.length,headers.length).values=rows;s.getUsedRange().format.font.name='Arial';s.getUsedRange().format.font.size=10;s.getUsedRange().format.rowHeight=21;s.getUsedRange().format.columnWidth=15;const h=s.getRangeByIndexes(0,0,1,headers.length);h.format.horizontalAlignment='center';h.format.fill='#223D61';h.format.font.color='#FFFFFF';h.format.font.bold=true;h.format.wrapText=true;h.format.rowHeight=38;s.freezePanes.freezeRows(1);return s;}
const lots={5520:'115 / 116',5594:'129',5629:'135 / 138',5633:'138 / 139',5427:'102 / 104',5587:'129',5608:'131 / 132',5616:'133'};
const hvi={5520:[4.787,71.339,11.552],5594:[4.781,66.825,6.899],5629:[4.511,67.858,7.500],5633:[4.372,67.833,7.648],5427:[4.188,69.939,8.042],5587:[4.781,66.825,6.899],5608:[4.409,67.277,7.724],5616:[4.670,65.900,7.800]};
const summary=sheet('Resumen',['Artículo','Rolada','Lotes hilo','Históricos n','N y vel>0 n','Índigo media g/l','Índigo mín g/l','Índigo máx g/l','Hidro media g/l','pH medio','Segregados n','Índigo segreg. g/l','MIC orientativo','Rd orientativo','+b orientativo'],d.summary.map(s=>[s.article,s.rolada,lots[s.rolada],s.n,s.n_selected,s.stats['Conc. Indigo (g/l)'].mean,s.stats['Conc. Indigo (g/l)'].min,s.stats['Conc. Indigo (g/l)'].max,s.stats['Conc. Hidro (g/l)'].mean,s.stats.pH.mean,s.seg_n,s.seg_indigo,...hvi[s.rolada]]));summary.getRange('F2:O9').setNumberFormat('0.00');summary.getRange('K2:K9').setNumberFormat('0');
const notes=[
'Promedios aritméticos por medición; sin ponderación por metros, tiempo o kilos.',
'Criterio provisional del resumen: Evento literal N y velocidad numérica mayor que cero; no equivale a confirmar estabilidad.',
'Los segregados son la selección del archivo original, con criterio no documentado. No se suman a los históricos.',
'10 pares de concentraciones de 5587 están como texto numérico: se interpretaron para calcular; se conserva el original en Histórico.',
'5520: potencial -7645 mV en Datos históricos!L143. Se conserva y señala; no se estima una corrección.',
'5594: fechas 10/06/2026 y 09/08/2026. Contrastar con producción (09–10/08/2026); no se corrigieron.',
'5633: fechas 25, 27, 28 y 29/09/2026. Validar cronología y correspondencia con los rollos.',
'NUUK no contiene mbar. LUCY A sí: verificar qué representa antes de compararlo con exprimido u otra presión.',
'Las hojas no contienen tono medido: faltan L*, a*, b* y/o fuerza de color de cada muestra de colcha.',
'Para vincular el baño al tono se necesita identificar rolada, partida/rollo, plegador y metros o tramo de cada muestra.',
'HVI y lotes: análisis previo del 16/10/2026. Perfiles orientativos; no son mediciones del rollo y no incorporan cambios posteriores.',
'HVI: MAT dudoso en lote102; lote104 incluye secuencias posteriores; lote133 representado por un solo MIST. Ver informe previo.',
'Patrones declarados en los archivos: LUCY A 5389 y NUUK 5448. No se incorporan como muestras de las ocho roladas.',
'Fuentes: los dos XLSX del usuario, hojas históricas y Datos segregados. Archivo, hoja y fila constan en cada registro.',
'HVI: outputs/tono_ocho_roladas_20261016/Analisis_HVI_NUUK_LUCY_A.md y Calculos_y_trazabilidad.json.'
];summary.getRange('A12').values=[['Criterios y observaciones']];summary.getRange('A12').format.font.bold=true;notes.forEach((n,i)=>summary.getRange(`A${14+i}`).values=[[n]]);
const keys=['Articulo','Rolada','Urdimbre','Color','Fecha','Hora','N° Plegador','Evento','Velocidad','Conc. Hidro (g/l)','Conc. Indigo (g/l)','mbar','pH','mV','Archivo','Hoja','Fila'];
const raw=sheet('Histórico',keys.concat(['En resumen','Revisión']),d.records.map(r=>[...keys.map(k=>(k==='Fecha'&&r[k]?new Date(r[k]+'Z'):r[k]??null)),r.Evento==='N'&&Number(r.Velocidad)>0?'Sí':'No',r.mV===-7645?'Verificar potencial original':r.Rolada===5594?'Verificar fecha original':null]));
const sk=['Articulo','Rolada','N° Plegador','Evento','Velocidad','Conc. Hidro (g/l)','Conc. Indigo (g/l)','mbar','pH','mV','Archivo','Hoja','Fila'];const seg=sheet('Segregados',sk,d.segregados.map(r=>sk.map(k=>r[k]??null)));
raw.getRange('E2:E327').setNumberFormat('dd/mm/yyyy');raw.getRange('E:E').format.columnWidth=16;raw.getRange('F:F').format.columnWidth=14;raw.getRange('O:O').format.columnWidth=48;raw.getRange('P:P').format.columnWidth=22;raw.getRange('S:S').format.columnWidth=32;seg.getRange('K:K').format.columnWidth=48;seg.getRange('L:L').format.columnWidth=22;
raw.getRange(`N2:N${d.records.length+1}`).conditionalFormats.add('cellIs',{operator:'lessThan',formula:-1500,format:{fill:'#FCE4D6',font:{color:'#9C0006',bold:true}}});
await wb.recalculate();await (await SpreadsheetFile.exportXlsx(wb)).save(dir+'/Laboratorio_8_roladas_colchas.xlsx');
for(const [s,range] of [['Resumen','A1:L9'],['Histórico','A1:N10'],['Segregados','A1:J10']]){const p=await wb.render({sheetName:s,range,scale:1,format:'png'});await fs.writeFile(dir+'/'+s+'.png',new Uint8Array(await p.arrayBuffer()));}
console.log(JSON.stringify({records:d.records.length,segregados:d.segregados.length,summary:d.summary.length}));console.log((await wb.inspect({kind:'region',sheetId:'Resumen',range:'A1:L9',maxChars:1800,tableMaxCols:12,tableMaxRows:9})).ndjson);

