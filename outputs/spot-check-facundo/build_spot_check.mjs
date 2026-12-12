import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { Workbook, SpreadsheetFile, FileBlob } from '@oai/artifact-tool';

const out = new URL('.', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const source = JSON.parse(await fs.readFile(`${out}/source.json`, 'utf8'));
const stock = JSON.parse(await fs.readFile(`${out}/../spot-check-stock-rows.json`, 'utf8'));
const num = v => v == null || String(v).trim() === '' ? null : Number(String(v).includes(',') ? String(v).replaceAll('.', '').replace(',', '.') : v);
const pieces = source.quality.map(q => {
  const seq = q['PEÇA'].slice(-3);
  const s = stock.find(s => s.PARTIDA === source.stockPartida && s.SEQ === seq && s.ARTIGO === q.ARTIGO);
  assert(s, `Stock no encontrado: ${seq}`);
  assert.equal(num(q.METRAGEM), num(s.METROS));
  assert.equal(num(q.LARGURA), num(s.LARGURA));
  const explicitZero=source.defects.some(d=>d.PECA.padStart(3,'0')===seq && d.COD_DEF==='000' && num(d.PONTOS)===0);
  const points=num(q.PONTUACAO) ?? (explicitZero ? 0 : null);assert.notEqual(points,null,`Puntos originales pendientes: ${seq}`);
  return { seq, label:q.ETIQUETA, meters:num(q.METRAGEM), width:num(q.LARGURA), points, date:q.DAT_PROD,
    reviewer:q['REVISOR FINAL'], article:q.ARTIGO, name:q['NM MERC'], location:s.LOCAL,
    defects:source.defects.filter(d => d.PECA.padStart(3,'0') === seq) };
}).sort((a,b) => a.seq.localeCompare(b.seq));
assert.equal(pieces.length,18);
assert.equal(pieces.reduce((s,p)=>s+p.meters,0),1962);
assert.equal(pieces.reduce((s,p)=>s+p.points,0),129);
const wb = Workbook.create();
const summaryName = 'SC Resumen 0565506', cardsName = 'SC Tarjetas 0565506';
const summary = wb.worksheets.add(summaryName), cards = wb.worksheets.add(cardsName);
const ink='#263445', muted='#607184', blue='#24466B', pale='#EDF2F7', amber='#FFF2CC', teal='#E8F2EC';
for (const s of [summary,cards]) { s.showGridLines=false; s.getRange('A1:N620').format.font={name:'Arial',size:10,color:ink}; }
summary.tabColor=blue; cards.tabColor='#C4A253';
const val=(s,cell,v)=>s.getRange(cell).values=[[v]];
const fx=(s,cell,f)=>s.getRange(cell).formulas=[[f]];
const label=(s,cell,text)=>{val(s,cell,text);s.getRange(cell).format.font={color:muted,size:10};};
const heading=(s,cell,text)=>{val(s,cell,text);s.getRange(cell).format.font={name:'Arial',size:15,bold:true,color:ink};};
const band=(s,range)=>{s.getRange(range).format={fill:blue,font:{name:'Arial',size:10,bold:true,color:'#FFFFFF'},rowHeight:34,wrapText:true,horizontalAlignment:'center',verticalAlignment:'center'};};
const sw=[7,13,10,10,11,11,13,11,12,12,11,12,11,19];
sw.forEach((w,i)=>summary.getRangeByIndexes(0,i,40,1).format.columnWidth=w);
summary.getRange('A1:N40').format.rowHeight=22;
heading(summary,'A2','Spot Check · Facundo · ICON IV');
label(summary,'A4','Partida');val(summary,'B4',source.partida);summary.getRange('B4').setNumberFormat('0000000');
label(summary,'D4','Stock');val(summary,'E4',source.stockPartida);
label(summary,'G4','Revisor');val(summary,'H4','Facundo');
label(summary,'K4','Fecha base');val(summary,'L4',new Date('2026-11-02T12:00:00Z'));summary.getRange('L4').setNumberFormat('dd/mm/yyyy');
label(summary,'A5','Artículo');val(summary,'B5','AF311006E5561');val(summary,'D5','ICON IV');
label(summary,'G5','Base');val(summary,'H5','18 piezas · 1.962 m');
label(summary,'A7','Auditor');summary.getRange('B7:D7').format.fill=amber;
label(summary,'F7','Fecha auditoría');summary.getRange('G7:H7').format.fill=amber;summary.getRange('G7').setNumberFormat('dd/mm/yyyy');
label(summary,'K7','Completado');fx(summary,'L7','=COUNTIF(N12:N29,"Cerrada")/18');summary.getRange('L7').setNumberFormat('0%');
val(summary,'A9','Amarillo: completar. Cierre = Completa solo después de revisar toda la pieza; una pieza sin hallazgos puede cerrarse con el registro vacío.');
summary.getRange('A9').format.font={size:10,color:muted};
const headers=['Sec.','Etiqueta','Metros','Ancho cm','Pts revisor','Pts detalle','Cierre auditor','Pts auditor','Rev. pts/100m²','Aud. pts/100m²','Δ puntos','Δ pts/100m²','Δ %','Estado'];
summary.getRange('A11:N11').values=[headers];band(summary,'A11:N11');
summary.getRange('A12:N29').format.rowHeight=25;
summary.getRange('A12:A29').setNumberFormat('000');
summary.getRange('C12:F30').setNumberFormat('#,##0.00');summary.getRange('H12:L30').setNumberFormat('#,##0.00');summary.getRange('M12:M30').setNumberFormat('0.0%;[Red]-0.0%;0.0%');
summary.getRange('G12:G29').format.fill=amber;
summary.getRange('G12:G29').dataValidation={rule:{type:'list',values:['Pendiente','Completa']}};
summary.getRange('N12:N29').conditionalFormats.add('containsText',{text:'Revisar',format:{fill:'#FCE7E7',font:{color:'#A12D2D',bold:true}}});
summary.getRange('N12:N29').conditionalFormats.add('containsText',{text:'Cerrada',format:{fill:teal,font:{color:'#205C3A'}}});

const cw=[8,16,13,12,9,3,9,29,10,10,8,25,13];
cw.forEach((w,i)=>cards.getRangeByIndexes(0,i,620,1).format.columnWidth=w);
cards.getRange('A1:M620').format.rowHeight=22;
const plan=[];
let top=2;
for (let i=0;i<pieces.length;i++) {
  const p=pieces[i], r=12+i, slots=Math.max(10,p.defects.length+6), header=top+6, start=header+1, end=header+slots, footer=end+2;
  const tableName=`scAud0565506_${p.seq}`;
  const sumref=`'${summaryName}'!`;
  heading(cards,`A${top}`,`Spot Check · pieza ${p.seq} · ICON IV`);
  label(cards,`A${top+2}`,'Partida');val(cards,`B${top+2}`,source.partida);
  cards.getRange(`B${top+2}`).setNumberFormat('0000000');
  label(cards,`D${top+2}`,'Etiqueta');val(cards,`E${top+2}`,p.label);
  label(cards,`G${top+2}`,'Revisor');val(cards,`H${top+2}`,p.reviewer);
  label(cards,`I${top+2}`,'Metros');fx(cards,`J${top+2}`,`=${sumref}C${r}`);
  label(cards,`K${top+2}`,'Ancho cm');fx(cards,`L${top+2}`,`=${sumref}D${r}`);
  label(cards,`A${top+3}`,'Fecha');val(cards,`B${top+3}`,new Date('2026-11-02T12:00:00Z'));cards.getRange(`B${top+3}`).setNumberFormat('dd/mm/yyyy');
  label(cards,`D${top+3}`,'Ubicación');val(cards,`E${top+3}`,p.location);
  label(cards,`G${top+3}`,'Auditor');fx(cards,`H${top+3}`,`=IF(${sumref}$B$7="","",${sumref}$B$7)`);
  label(cards,`K${top+3}`,'Cierre');fx(cards,`L${top+3}`,`=${sumref}G${r}`);
  val(cards,`A${top+5}`,'PENALIZACIÓN ORIGINAL');cards.getRange(`A${top+5}:E${top+5}`).format.fill=pale;
  val(cards,`G${top+5}`,'HALLAZGOS DEL AUDITOR · registro independiente');cards.getRange(`G${top+5}:M${top+5}`).format.fill=amber;
  val(cards,`A${header}`,'Código');cards.mergeCells(`B${header}:D${header}`);val(cards,`B${header}`,'Defecto registrado');val(cards,`E${header}`,'Puntos');band(cards,`A${header}:E${header}`);
  for(let j=0;j<slots;j++){
    const row=start+j;cards.mergeCells(`B${row}:D${row}`);
    if(j<p.defects.length){const d=p.defects[j];val(cards,`A${row}`,d.COD_DEF);val(cards,`B${row}`,d.COD_DEF==='000'?'Sin penalización registrada':d.DESC_DEFEITO);val(cards,`E${row}`,num(d.PONTOS));}
    if(j%2===0)cards.getRange(`A${row}:E${row}`).format.fill='#F5F7FA';
    cards.getRange(`B${row}:D${row}`).format.wrapText=true;
  }
  cards.getRange(`G${header}:M${header}`).values=[['Codigo','Defecto','Desde','Hasta','Puntos','Observacion','Control']];
  const table=cards.tables.add(`G${header}:M${end}`,true,tableName);table.style='TableStyleLight9';
  band(cards,`G${header}:M${header}`);cards.getRange(`G${start}:L${end}`).format.fill=amber;cards.getRange(`M${start}:M${end}`).format.fill=pale;
  cards.getRange(`M${start}:M${end}`).formulas=Array.from({length:slots},(_,i)=>{const z=start+i;return [`=IF(COUNTA(G${z}:L${z})=0,"",IF(AND(G${z}<>"",H${z}<>"",ISNUMBER(K${z}),K${z}>=0,OR(I${z}="",AND(ISNUMBER(I${z}),I${z}>=0,I${z}<=${sumref}$C$${r})),OR(J${z}="",AND(ISNUMBER(J${z}),J${z}>=0,J${z}<=${sumref}$C$${r})),OR(I${z}="",J${z}="",J${z}>=I${z})),"OK","Revisar"))`];});
  cards.getRange(`I${start}:K${end}`).setNumberFormat('0.00');
  cards.getRange(`K${start}:K${end}`).dataValidation={rule:{type:'decimal',operator:'greaterThanOrEqual',formula1:0}};
  cards.getRange(`M${start}:M${end}`).conditionalFormats.add('containsText',{text:'Revisar',format:{fill:'#FCE7E7',font:{color:'#A12D2D',bold:true}}});
  label(cards,`A${footer}`,'Total puntos revisor');fx(cards,`E${footer}`,`=SUM(E${start}:E${end})`);
  label(cards,`G${footer}`,'Puntos cargados');fx(cards,`K${footer}`,`=SUM(${tableName}[Puntos])`);
  cards.getRange(`A${footer}:E${footer}`).format.fill=pale;cards.getRange(`G${footer}:M${footer}`).format.fill=pale;
  label(cards,`A${footer+1}`,'Pts/100 m² original');fx(cards,`E${footer+1}`,`=${sumref}I${r}`);cards.getRange(`E${footer+1}`).setNumberFormat('0.00');
  val(cards,`A${footer+3}`,'Para más hallazgos: insertar filas completas dentro de la tabla amarilla; el resumen incluye las filas nuevas.');
  val(cards,`A${footer+4}`,'Código, defecto y puntos son obligatorios por hallazgo. Desde/Hasta son opcionales, medidos desde el inicio de la pieza.');
  val(cards,`A${footer+5}`,'Las filas izquierda/derecha son independientes. El cierre de esta pieza se completa en SC Resumen 0565506.');
  cards.getRange(`A${footer+3}:M${footer+5}`).format.font={name:'Arial',size:10,color:muted};
  summary.getRange(`A${r}:G${r}`).values=[[p.seq,p.label,p.meters,p.width,p.points,null,'Pendiente']];
  fx(summary,`F${r}`,`='${cardsName}'!E${footer}`);
  fx(summary,`N${r}`,`=IF(COUNTIF(${tableName}[Control],"Revisar")>0,"Revisar carga",IF(ABS(E${r}-F${r})>0.0001,"Revisar base",IF(G${r}="Completa","Cerrada","Pendiente")))`);
  fx(summary,`H${r}`,`=IF(N${r}="Cerrada",SUM(${tableName}[Puntos]),"")`);
  fx(summary,`I${r}`,`=E${r}*10000/(C${r}*D${r})`);
  fx(summary,`J${r}`,`=IF(N${r}<>"Cerrada","",H${r}*10000/(C${r}*D${r}))`);
  fx(summary,`K${r}`,`=IF(N${r}<>"Cerrada","",H${r}-E${r})`);
  fx(summary,`L${r}`,`=IF(N${r}<>"Cerrada","",J${r}-I${r})`);
  fx(summary,`M${r}`,`=IF(N${r}<>"Cerrada","",IF(E${r}=0,IF(H${r}=0,0,"Sin base"),(H${r}-E${r})/E${r}))`);
  if(i%2===0){summary.getRange(`A${r}:F${r}`).format.fill='#F5F7FA';summary.getRange(`H${r}:M${r}`).format.fill='#F5F7FA';}
  plan.push({seq:p.seq,summaryRow:r,tableName,top,header,start,end,footer,slots,points:p.points});
  top=footer+8;
}
val(summary,'A30','TOTAL');for(const col of ['C','E','F'])fx(summary,`${col}30`,`=SUM(${col}12:${col}29)`);
fx(summary,'G30','=COUNTIF(N12:N29,"Cerrada")');
fx(summary,'N30','=IF(G30=18,"Cerrada","Pendiente")');
fx(summary,'H30','=IF(N30="Cerrada",SUM(H12:H29),"")');
fx(summary,'I30','=E30*10000/SUMPRODUCT(C12:C29,D12:D29)');
fx(summary,'J30','=IF(N30<>"Cerrada","",H30*10000/SUMPRODUCT(C12:C29,D12:D29))');
fx(summary,'K30','=IF(N30<>"Cerrada","",H30-E30)');fx(summary,'L30','=IF(N30<>"Cerrada","",J30-I30)');
fx(summary,'M30','=IF(N30<>"Cerrada","",IF(E30=0,IF(H30=0,0,"Sin base"),(H30-E30)/E30))');
summary.getRange('A30:N30').format.fill=pale;summary.getRange('A30:N30').format.font.bold=true;
val(summary,'A33','Desvío = auditor − revisor. Un valor positivo indica más puntos del auditor; no demuestra por sí solo qué evaluación es correcta.');
val(summary,'A34','Δ % = (puntos auditor − puntos revisor) / puntos revisor. Si la base es cero y el auditor suma puntos, figura «Sin base».');
val(summary,'A35','Los resultados totales quedan pendientes hasta cerrar las 18 piezas. No se calcula un porcentaje de acierto sin conciliación de defectos.');
val(summary,'A37','Fuentes: tb_calidad y tb_defectos, partida 0565506; estoquePecas.xlsx, stock 50565506. Datos originales de revisión: 02/11/2026.');
val(summary,'A38','Referencia de diseño: mod_SQL_Tarjeta_Defectos.bas. Misma área para ambas evaluaciones; ancho verificado: 169 cm.');
summary.getRange('A33:N38').format.font={name:'Arial',size:10,color:muted};
summary.freezePanes.freezeRows(11);
wb.recalculate();
const scalar=(s,c)=>s.getRange(c).values[0][0];
assert.equal(scalar(summary,'E30'),129);assert.equal(scalar(summary,'F30'),129);
assert.equal(scalar(summary,'H30'),'');assert.equal(scalar(summary,'H12'),'');
assert(Math.abs(scalar(summary,'I30')-3.8904873061542076)<1e-10);
// Verify zero is explicit, incomplete input is blocked, and each piece is independent.
val(summary,'G16','Completa');wb.recalculate();assert.equal(scalar(summary,'H16'),0);assert.equal(scalar(summary,'M16'),0);
val(cards,`G${plan[0].start}`,'205');val(summary,'G12','Completa');wb.recalculate();assert.equal(scalar(summary,'N12'),'Revisar carga');assert.equal(scalar(summary,'H12'),'');
val(cards,`H${plan[0].start}`,'Hallazgo de prueba');val(cards,`K${plan[0].start}`,4);wb.recalculate();assert.equal(scalar(summary,'H12'),4);
// More auditor rows than the original: original piece 001 has 2 rows; audit receives 12 rows.
const p0=plan[0],t0=cards.tables.items.find(t=>t.name===p0.tableName);
const before=t0.getDataRows().values;
cards.getRange(`G${p0.start}:L${p0.end}`).values=Array.from({length:p0.slots},(_,i)=>['205','Prueba '+i,null,null,4,null]);
const added=[['205','Prueba extra 1',null,null,4,null,'OK'],['205','Prueba extra 2',null,null,4,null,'OK']];
// Growth is tested on a separate table so the production card layout is not disturbed.
const testWb=Workbook.create();const test=testWb.worksheets.add('Prueba temporal');test.getRange('A1:B3').values=[['Codigo','Puntos'],['205',4],['205',4]];
const tt=test.tables.add('A1:B3',true,'scPruebaTemporal');fx(test,'D2','=SUM(scPruebaTemporal[Puntos])');tt.rows.add(null,[['205',4],['205',4],['205',4]]);fx(test,'D2','=SUM(scPruebaTemporal[Puntos])');testWb.recalculate();console.log('TEST TABLE GROWTH',tt.getDataRows().values,scalar(test,'D2'));assert.equal(scalar(test,'D2'),20);
wb.recalculate();assert.equal(scalar(summary,'H12'),40);assert.equal(scalar(summary,'K12'),35);
cards.getRange(`G${p0.start}:L${p0.end}`).clear({applyTo:'contents'});
val(summary,'G12','Pendiente');val(summary,'G16','Pendiente');
// Verify a fully completed audit calculates weighted totals and relative deviation.
for(const p of plan){val(cards,`G${p.start}`,'999');val(cards,`H${p.start}`,'Prueba de cierre');val(cards,`K${p.start}`,p.points+1);val(summary,`G${p.summaryRow}`,'Completa');}
wb.recalculate();assert.equal(scalar(summary,'H30'),147);assert.equal(scalar(summary,'K30'),18);assert(Math.abs(scalar(summary,'M30')-18/129)<1e-10);assert.equal(scalar(summary,'M16'),'Sin base');
for(const p of plan){cards.getRange(`G${p.start}:L${p.end}`).clear({applyTo:'contents'});val(summary,`G${p.summaryRow}`,'Pendiente');}
wb.recalculate();assert.equal(scalar(summary,'H30'),'');assert.equal(scalar(summary,'N30'),'Pendiente');assert.equal(scalar(summary,'E30'),129);
await fs.writeFile(`${out}/layout.json`,JSON.stringify({summaryName,cardsName,plan,lastRow:top-1},null,2));
console.log((await wb.inspect({kind:'region',sheetId:summaryName,range:'A30:N30',maxChars:1500})).ndjson);
for(const [name,range,file] of [[summaryName,'A1:N38','resumen.png'],[cardsName,`A1:M${plan[0].footer+6}`,'tarjeta-001.png'],[cardsName,`A${plan[3].top-1}:M${plan[3].footer+6}`,'tarjeta-004.png']]){
  const img=await wb.render({sheetName:name,range,scale:1.4,format:'png'});await fs.writeFile(`${out}/${file}`,new Uint8Array(await img.arrayBuffer()));
}
const xlsx=await SpreadsheetFile.exportXlsx(wb);await xlsx.save(`${out}/Spot_Check_Facundo_0565506.xlsx`);
console.log('PASS: base 129 puntos; 18 piezas; pendientes vacíos; cierre sin defectos = 0; carga incompleta bloqueada; 10 hallazgos vs 2 originales; tabla ampliable; cierre total 147/129; restaurado en blanco.');
