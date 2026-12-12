const fs = require('fs');
const path = require('path');
const dir = __dirname;
const read = name => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8').replace(/^\uFEFF/, ''));
const data = read('datos.json');
const fichas = read('fichas.json');
const input = `06:00|06:13|A|568112|2|STOMP II|673|38,2
06:13|06:41|A|567816|N|STOMP II|980|38,2
06:41|07:38|A|568109|N|STOMP II|2053|38,2
07:38|08:30|A|568107|N|STOMP II|2050|38,2
08:30|09:28|A|568121|N|STOMP II|2090|38,2
09:28|10:22|A|568008|N|LAREDO A|2016|36,9
10:22|11:08|A|568004|N|LAREDO A|1700|36,9
11:08|12:04|A|567914|N|LAREDO A|2044|36,9
12:04|12:58|A|568006|N|LAREDO A|2027|36,9
12:58|14:00|A|568302|1|LAREDO A|1000|36,6
14:00|14:40|B|568302|2|LAREDO A|800|36,6
14:50|15:50|B|568021|N|LAREDO A|2022|36,8
15:50|16:35|B|1568403|N|NUUK II|1722|36,8
16:35|17:38|B|568406|N|NUUK II|2000|36,8
17:38|18:32|B|568412|N|NUUK II|1948|36,8
18:32|19:33|B|568017|N|LAREDO A|2010|36,9
19:33|19:38|B|1568302|N|LAREDO A|135|30,5
19:38|20:35|B|568422|N|NUUK II|2011|36,8
20:35|21:00|B|568723|N|NUUK II|915|36,7
21:00|21:53|B|568413|N|NUUK II|1866|38,5
21:53|22:00|B|568722|1|NUUK II|800|38,5
22:00|22:16|C|568722|2|NUUK II|60|38,5
22:16|22:47|C|568720|N|NUUK II|1080|38,5`.split('\n').map(r => r.split('|'));
const articles = {'STOMP II':['YIC20950C5','561C',137], 'LAREDO A':['YI310848G5','561',146], 'NUUK II':['YIC20947P5','560',145]};
const num = x => Number(String(x).replace(',', '.'));
const fmt = x => String(x).replace('.', ',');
const esc = x => String(x ?? '').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const key = p => p.padStart(7,'0');
const groups = Object.groupBy(data.calidad, r=>r.PARTIDA);
const summaries = {};
const rolls = [];
for (const [p, rows] of Object.entries(groups)) {
  const ficha = fichas.find(f=>f['ARTIGO CODIGO'] === rows[0].ARTIGO);
  if (!ficha) throw Error('Sin ficha '+p);
  const byRoll = Object.groupBy(rows, r=>r.ETIQUETA);
  const counts = {};
  for (const [label, records] of Object.entries(byRoll)) {
    if (!label || label === 'null') throw Error('Sin etiqueta');
    const widths = [...new Set(records.map(r=>num(r.LARGURA)))];
    if (widths.length !== 1) throw Error('Ancho inconsistente '+label);
    const width = widths[0]; counts[width]=(counts[width]||0)+1;
    rolls.push({partida:p,etiqueta:label,pieza:records[0]['PEÇA'],ancho:width,minimo:num(ficha['LARGURA MIN']),metros:records.reduce((s,r)=>s+num(r.METRAGEM),0),fecha:records[0].DATA_REVISAO,hora:records.map(r=>r.HORA).sort()[0],horaFin:records.map(r=>r.HORA).sort().at(-1),direccion:[...new Set(records.map(r=>r['DESC DIREC']).filter(Boolean))].join('; '),telar:records[0].TEAR,reproceso:records[0].REPROCESSO||'',registros:records.length});
  }
  const rs=rolls.filter(r=>r.partida===p);
  summaries[p]={n:rs.length,counts,min:num(ficha['LARGURA MIN']),text:Object.entries(counts).sort((a,b)=>num(a[0])-num(b[0])).map(([w,n])=>`${n} × ${fmt(w)}`).join('; '),below:rs.filter(r=>r.ancho<r.minimo).length,metros:rs.reduce((s,r)=>s+r.metros,0)};
}
const headers=['Fecha Ini','Hora Ini','Fecha Fin','Hora Fin','Turno','Partida','PD','Artículo','Color','Nombre','Trama','Metros','Veloc','Ancho Integrada (cm)','Rollos revisados','Rollos × ancho revisión (cm)','Mínimo ficha (cm)','Rollos bajo mínimo','Metros revisión partida'];
const tableRows=input.map(([ini,fin,turn,p,pd,name,mts,vel])=>{
 const [art,color,w]=articles[name],s=summaries[key(p)];
 return ['08/12/26',ini,'08/12/26',fin,turn,p,pd,art,color,name,'167/96F BCO + 40D E:2.9 (STL) UNIFI',mts,vel,w,s.n,s.text,s.min,s.below,s.metros];
});
const table=(hs,rs,highlight=-1)=>`<div class="scroll"><table><thead><tr>${hs.map(h=>`<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rs.map(r=>`<tr class="${highlight>=0&&r[highlight]==='568422'?'alert':''}">${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const special=rolls.filter(r=>r.partida==='0568422').sort((a,b)=>a.hora.localeCompare(b.hora));
const allDetails=rolls.sort((a,b)=>input.findIndex(r=>key(r[3])===a.partida)-input.findIndex(r=>key(r[3])===b.partida)||a.fecha.localeCompare(b.fecha)||a.hora.localeCompare(b.hora));
const formatHora = h => h.slice(0,2)+':'+h.slice(2);
const intervalo = r => r.hora===r.horaFin ? formatHora(r.hora) : formatHora(r.hora)+'–'+formatHora(r.horaFin);
const detailHeaders=['Partida BD','Etiqueta','Pieza','Ancho cm','Mínimo cm','Metros revisión','Fecha revisión','HORA revisión (inicio–fin)','Direccionamiento','Telar','Reproceso','Registros agrupados'];
const detailRows=allDetails.map(r=>[r.partida,r.etiqueta,r.pieza,r.ancho,r.minimo,r.metros,r.fecha,intervalo(r),r.direccion,r.telar,r.reproceso,r.registros]);
const html=`<!doctype html><html lang="es"><meta charset="utf-8"><title>Anchos por rollo · Integrada · 08/12/2026</title><style>body{font:15px Arial,sans-serif;margin:30px;color:#172a3a}h1{font-size:25px}h2{margin-top:32px;font-size:20px}p,li{max-width:1050px;line-height:1.55}.scroll{overflow:auto;max-height:75vh;border:1px solid #ccd5df}table{border-collapse:collapse;font-size:13px;white-space:nowrap;width:100%}th,td{padding:9px 12px;border-bottom:1px solid #dde3e9;text-align:left}th{position:sticky;top:0;background:#e7edf3}tr:nth-child(even){background:#f5f7fa}tr.alert{background:#ffe0d9}b{font-weight:700}.note{color:#495e70}summary{cursor:pointer;padding:12px;background:#e7edf3}</style><h1>Anchos por rollo · Integrada · 8 de diciembre de 2026</h1><p><b>La partida 568422 presenta 10 de 14 rollos a 141 cm, por debajo del mínimo de NUUK II de 142 cm.</b> Los otros 4 rollos registran 143 cm. Los 10 rollos de 141 cm tienen el direccionamiento «LARGURA INFERIOR AO PADRAO»: 1.550 m de los 2.042 m registrados en revisión (75,9 %).</p><p>Las NUUK II previas registran 144–145 cm y la de reproceso 1568403, 145 cm. Tras las LAREDO A 568017 (146 cm) y 1568302 de reproceso (142 cm), la 568422 registra 141–143 cm. Las NUUK II posteriores quedan en 143–144 cm. La transición coincide con una caída adicional, pero los registros no prueban que el cambio de artículo la haya causado. No se dispone aquí de los ajustes reales de Integrada ni de un vínculo entre posición del rollo en la partida y orden de paso por la máquina.</p><h2>Secuencia original con anchos de revisión</h2><p class="note">Se conservan las 23 filas originales. «Rollos × ancho» significa cantidad de etiquetas únicas a cada ancho, en cm. En las partidas divididas 568302 y 568722 se repite el resultado de toda la partida: no se puede atribuir cada rollo al PD o al turno con estos datos. La 568112 también corresponde a una partida completa en revisión, mientras la secuencia muestra solamente el PD 2. Los metros de revisión y producción difieren; no se los trata como una conciliación exacta.</p>${table(headers,tableRows,5)}<h2>568422 · detalle en orden de revisión</h2><p>Ordenando la revisión por la columna HORA de tb_calidad, los primeros 10 rollos (09/12, 07:20–08:13) registran 141 cm; los siguientes 4 (08:19–08:54), 143 cm. Hay una recuperación parcial del ancho en el orden de revisión. Los últimos tres dígitos de PEÇA corresponden a la SEQ y no se utilizan para ordenar la revisión: según la aclaración operativa del usuario, dependen del paso por balanza y pueden alterarse por cambios en la cinta que transporta los rollos a la embaladora. Por ejemplo, la SEQ 011 aparece después de las SEQ 012 y 013 al ordenar por HORA. Para cada etiqueta con varios registros se muestra el intervalo entre la primera y la última HORA; el orden se establece por la primera HORA. Este orden identifica la evolución en revisión; el vínculo con el orden de paso por Integrada todavía requiere trazabilidad adicional.</p>${table(['Etiqueta','Pieza','Ancho cm','Metros','Fecha revisión','HORA revisión (inicio–fin)','Direccionamiento'],special.map(r=>[r.etiqueta,r.pieza,r.ancho,r.metros,r.fecha,intervalo(r),r.direccion]))}<h2>Límites de ficha</h2>${table(['Artículo + color','Mínimo cm','Objetivo cm','Máximo cm'],fichas.map(f=>[f['ARTIGO CODIGO'],f['LARGURA MIN'],f.LARGURA,f['LARGURA MAX']]))}<h2>Método y alcance</h2><p>Fuente: PostgreSQL local, consultas de solo lectura a tb_calidad y tb_fichas, extraídas el 11/12/2026. Se conservaron los prefijos de partida: 0568302 y 1568302 son partidas distintas. Se verificaron EMP=STC, artículo/color y fecha INTEGRADA=08/12/2026 para todos los registros. Se agruparon ${data.calidad.length} registros por partida y ETIQUETA, obteniendo ${rolls.length} rollos únicos; todas las filas de cada etiqueta coinciden en ancho. Los registros múltiples de una etiqueta desglosan metros/defectos y no se cuentan como varios rollos. Metros de revisión: suma de METRAGEM de esos registros.</p><p>El campo «Ancho» de la secuencia se conserva tal como fue aportado; no demuestra por sí solo el ajuste efectivo de la máquina. Los límites son los disponibles actualmente en tb_fichas, sin historial de vigencia comprobado. La 1568302 está por debajo del mínimo de LAREDO A pero no tiene direccionamiento por ancho en los registros consultados. Para confirmar la causa, hay que cruzar los cambios reales de ajuste y la orientación/orden de entrada de la 568422 con los rollos afectados, y comparar el ancho antes del acabado.</p><details><summary>Detalle de todos los rollos (${rolls.length})</summary>${table(detailHeaders,detailRows)}</details></html>`;
fs.writeFileSync(path.join(dir,'tabla-anchos.html'),html);
fs.writeFileSync(path.join(dir,'resumen.json'),JSON.stringify({fuentes:['tb_calidad','tb_fichas'],registros:data.calidad.length,rollos:rolls.length,partidas:summaries,rollosDetalle:allDetails},null,2));
for(const row of tableRows) console.log([row[1]+'–'+row[3],row[5],row[9],row[13],row[14],row[15],row[16],row[17]].join(' | '));
console.log('CHECK',JSON.stringify({filas:tableRows.length,partidas:Object.keys(summaries).length,rollos:rolls.length,registros:data.calidad.length,caso:summaries['0568422'],metrosBajo:special.filter(r=>r.ancho<r.minimo).reduce((s,r)=>s+r.metros,0),empleados:[...new Set(data.calidad.map(r=>r.EMP))],fechasIntegrada:[...new Set(data.calidad.map(r=>r.INTEGRADA))]}));
