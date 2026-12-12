from pathlib import Path
import json, math
from PIL import Image,ImageDraw,ImageFont
from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.opc.constants import RELATIONSHIP_TYPE as RT

R=Path(__file__).parent;A=json.loads((R/'analisis.json').read_text(encoding='utf-8'));V=json.loads((R/'verificar.json').read_text(encoding='utf-8'))
OUT=R/'Informe_Desempeno_Trama_9_Actualizado_2026-12-03.docx'
for row in V[0]:
    key=row['mes'][3:]+'-'+row['mes'][:2];m=next(x for x in A['monthly'] if x['month']==key)
    assert abs(m['nine']['meters']-float(row['metros']))<1e-5
    assert m['nine']['second']==float(row['segunda'])
for row in V[1]:
    key=row['mes'][3:]+'-'+row['mes'][:2];m=next(x for x in A['monthly'] if x['month']==key)
    assert m['pointsFiacaoPlant']==float(row['puntos'])
def n(x,d=2):return '—' if x is None else f'{x:,.{d}f}'.replace(',','@').replace('.',',').replace('@','.')
months=[m for m in A['monthly'] if m['month']<'2026-12'];nov=next(m for m in months if m['month']=='2026-11')
def ff(size,b=False):return ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf' if b else 'C:/Windows/Fonts/segoeui.ttf',size)
def text(d,xy,t,s=25,c='#222222',anchor=None,b=False):d.text(xy,str(t),font=ff(s,b),fill=c,anchor=anchor)
def annual():
 im=Image.new('RGB',(1400,440),'white');d=ImageDraw.Draw(im);L,RR,T,B=90,40,30,75;w=1400-L-RR;h=440-T-B;Y=lambda v:T+h-h*v/6;X=lambda i:L+i*w/10
 for z in [0,2,4,6]:d.line((L,Y(z),1400-RR,Y(z)),fill='#DDDDDD',width=2);text(d,(L-12,Y(z)),str(z)+'%',anchor='rm')
 for key,c in [('nine','#3568A8'),('seven','#777777')]:
  pts=[(X(i),Y(m[key]['pct'])) for i,m in enumerate(months)];d.line(pts,fill=c,width=5)
  for x,y in pts:d.ellipse((x-5,y-5,x+5,y+5),fill=c)
 for i,m in enumerate(months):text(d,(X(i),440-B+12),['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov'][i],23,anchor='mt')
 text(d,(X(10)-15,Y(nov['nine']['pct'])-10),n(nov['nine']['pct'])+'%',25,anchor='rb',b=True)
 text(d,(100,430),'Trama 9/1',24,'#3568A8',anchor='ls');text(d,(430,430),'Trama 7/1',24,'#666666',anchor='ls');im.save(R/'evolucion.png')
def combined():
 im=Image.new('RGB',(1400,610),'white');d=ImageDraw.Draw(im);L,RR,T,B=95,105,115,70;w=1400-L-RR;h=610-T-B
 days=[]
 import datetime
 day=datetime.date(2026,11,1)
 while day<=datetime.date(2026,12,1):days.append(str(day));day+=datetime.timedelta(days=1)
 cell=w/len(days);X=lambda i:L+(i+.5)*cell;YE=lambda v:T+h-h*v/100;YR=lambda v:T+h-h*v/8
 for label,i,j,c in [('141 de OE 08',0,13,'#9255A5'),('142 registrado',13,19,'#2E8B79'),('Lote sin confirmar',19,31,'#929292')]:
  d.rectangle((L+i*cell,T-18,L+j*cell,T-10),fill=c);text(d,(L+(i+j)*cell/2,28),label,27,anchor='mt',b=True)
 text(d,(L+13*cell,72),'14/11',22,anchor='mt');text(d,(L+19*cell,72),'20/11',22,anchor='mt')
 for q in range(5):
  y=YE(q*25);d.line((L,y,1400-RR,y),fill='#DDDDDD',width=2);text(d,(L-13,y),q*25,24,anchor='rm');text(d,(1400-RR+15,y),q*2,24,anchor='lm')
 text(d,(4,T-3),'Efic. %',23,anchor='lb');text(d,(1398,T-3),'Rot./100 mil',23,anchor='rb')
 data={r['key'].split('|')[0]:r for r in A['daily'] if r['key'].endswith('|9/1 OE')};seg=[]
 for i,day in enumerate(days):
  r=data.get(day);c='#9255A5' if i<13 else '#2E8B79' if i<19 else '#A8A8A8'
  if r and r['efficiency'] is not None:d.rectangle((X(i)-cell*.32,YE(r['efficiency']),X(i)+cell*.32,T+h),fill=c)
  if r and r['rate'] is not None:seg.append((X(i),YR(r['rate'])))
  else:
   if len(seg)>1:d.line(seg,fill='#202020',width=4)
   seg=[]
  if i%5==0:text(d,(X(i),610-B+12),day[8:10]+'/'+day[5:7],23,anchor='mt')
 if len(seg)>1:d.line(seg,fill='#202020',width=4)
 for i,day in enumerate(days):
  r=data.get(day)
  if r and r['rate'] is not None:x,y=X(i),YR(r['rate']);d.ellipse((x-5,y-5,x+5,y+5),fill='#202020')
 for i in [13,19]:
  xx=L+i*cell
  for yy in range(T,T+h,12):d.line((xx,yy,xx,min(yy+6,T+h)),fill='#777777',width=2)
 im.save(R/'desempeno_diario.png')
annual();combined()

doc=Document(R/'../analisis-fiacao-2026/Informe_Calidad_Hilanderia_2026.docx')
for el in list(doc._element.body):
 if el.tag!=qn('w:sectPr'):doc._element.body.remove(el)
doc.core_properties.title='Desempeño de trama 9 actualizado al 3 de diciembre de 2026'
footer=doc.sections[0].footer.paragraphs[0]
for el in list(footer._p):footer._p.remove(el)
footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
run=footer.add_run('Hilandería, actualización 3 diciembre 2026, página ');run.font.size=Pt(8)
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
def p(t,b=False):z=doc.add_paragraph();z.add_run(t).bold=b;return z
def h(t):return doc.add_heading(t,1)
def page():doc.add_page_break()
def table(headers,rows,widths,size=9.5):
 t=doc.add_table(rows=1,cols=len(headers));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
 for idx,row in enumerate([headers]+rows):
  cells=t.rows[0].cells if idx==0 else t.add_row().cells
  for i,(cell,value) in enumerate(zip(cells,row)):
   cell.width=Cm(widths[i]);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER;pr=cell._tc.get_or_add_tcPr();b=OxmlElement('w:tcBorders')
   for edge in ['top','left','bottom','right']:
    x=OxmlElement('w:'+edge);x.set(qn('w:val'),'single');x.set(qn('w:sz'),'4');x.set(qn('w:color'),'D9D9D9');b.append(x)
   pr.append(b);mar=OxmlElement('w:tcMar')
   for edge in ['top','left','bottom','right']:
    x=OxmlElement('w:'+edge);x.set(qn('w:w'),'70');x.set(qn('w:type'),'dxa');mar.append(x)
   pr.append(mar)
   if idx==0:x=OxmlElement('w:shd');x.set(qn('w:fill'),'DCE8F2');pr.append(x)
   par=cell.paragraphs[0];par.paragraph_format.space_after=Pt(0);par.paragraph_format.line_spacing=1.05;par.alignment=WD_ALIGN_PARAGRAPH.LEFT if i==0 else WD_ALIGN_PARAGRAPH.CENTER;rr=par.add_run(str(value));rr.font.size=Pt(size);rr.bold=idx==0
  tr=cells[0]._tc.getparent().get_or_add_trPr();tr.append(OxmlElement('w:cantSplit'))
  if idx==0:tr.append(OxmlElement('w:tblHeader'))
 for col,w in zip(t.columns,widths):col.width=Cm(w)
 gap=doc.add_paragraph();gap.paragraph_format.space_after=Pt(1)
 return t
def pic(f):doc.add_picture(str(R/f),width=Cm(17.6))
def cap(t):z=p(t);[setattr(r.font,'size',Pt(9)) for r in z.runs]
def source(t):z=p(t);[setattr(r.font,'size',Pt(8.5)) for r in z.runs]
def lab(inst,lot,title=9,machine='8'):return next(r for r in A['labs'] if r['instrument']==inst and r['key']==f'HD-{lot}-26|{title}|{machine}')

doc.add_paragraph('Actualización del desempeño de trama 9',style='Title')
p('Evolución anual y revisión del episodio de noviembre',True)
p('Actualización al 3 de diciembre de 2026. Noviembre cubre hasta el día 30 en las fuentes de calidad y tejeduría.')
p('El episodio de noviembre se confirma, pero el porcentaje mensual baja al incorporar la revisión tardía: 8.979 m de segunda FIAÇÃO sobre 169.045 m de telas con trama 9/1, un 5,31%. El 7,93% del informe anterior correspondía al corte parcial del 20/11. La tasa final disponible sigue siendo 2,40 veces la de octubre.')
p('El desempeño mejora después del cambio registrado de suministro: las roturas pasan de 4,14 por 100.000 pasadas entre el 1 y el 13/11 a 2,48 entre el 14 y el 19/11, y 2,19 entre el 20 y el 30/11. La segunda de ventanas completas de tejido de CAPRI también cae. La mejora está observada; su atribución a un lote después del 19/11 requiere confirmar las entregas.')
pic('evolucion.png');cap('Figura 1. Segunda atribuida a FIAÇÃO sobre la revisión de cada título. Enero inicia el 15/01. Diciembre todavía no tiene revisión 9/1 disponible.')
table(['Defecto FIAÇÃO de noviembre en 9/1','m de segunda','Participación'],[[r['key'].replace('|',' '),n(r['meters'],0),n(100*r['meters']/nov['nine']['second'])+'%'] for r in A['defectNov']],[10,3.6,4],10)
table(['Artículo 9/1','m revisados','m segunda FIAÇÃO','Tasa'],[[r['name'],n(r['meters'],0),n(r['second'],0),n(r['pct'])+'%'] for r in A['articles']],[7.5,3.3,3.8,3],9.5)

page();h('Evolución mensual y efecto de la nueva revisión')
table(['Mes','m revisados 9/1','m segunda FIAÇÃO 9/1','Tasa 9/1 %','Pts por 100 m² 9/1','Tasa 7/1 %'],[[r['month'][5:],n(r['nine']['meters'],0),n(r['nine']['second'],0),n(r['nine']['pct']),n(r['nine']['pts100']),n(r['seven']['pct'])] for r in months],[1.1,3.5,3.8,3,3.5,2.7],9.5)
table(['Corte de noviembre','m revisados 9/1','m segunda FIAÇÃO','Tasa'],[['Al 20/11','111.093','8.815','7,93%'],['Hasta 30/11','169.045','8.979','5,31%'],['Diferencia entre cortes','57.952','164','0,28% sobre el incremento']],[5.5,4,4.1,4],9.5)
p('La reducción del porcentaje mensual no borra el material degradado: se agregaron 57.952 m de revisión con 164 m adicionales de segunda FIAÇÃO. Esa diferencia entre cortes mezcla fechas de tejido y no es, por sí sola, una tasa de un lote específico.')
p('La tasa FIAÇÃO de toda la planta en noviembre queda en 1,07% frente a la meta interna documentada de 0,15%. El 5,31% corresponde solo al universo con trama 9/1. Los puntos de primera de ese universo quedan en 2,25 pts/100 m²; excluyen los rollos degradados y no deben interpretarse como una medida equivalente de segunda.')
p('Como referencia, 7/1 termina noviembre con 0,53% de segunda FIAÇÃO y 2,09 pts/100 m². La diferencia fuerte continúa concentrada en la degradación de tela 9/1, especialmente por los códigos 221 y 226.')
source('Fuentes: tb_calidad, tb_defectos y tb_fichas, consulta de solo lectura del 03/12/2026. La tabla usa todos los metros revisados de cada título como denominador. Noviembre cubre el calendario hasta el día 30; la actualización no certifica por sí sola el cierre administrativo de las importaciones.')

page();h('Secuencia registrada y desempeño de tejeduría')
p('La planilla de Tejeduría, corregida por el usuario, identifica 9/1 lote 141 de OE 08 con círculo marrón del 1 al 13/11, y lote 142 con círculo naranja desde el 14/11. Los guiones indican continuidad en la planilla aportada, que llega al 19/11. Esta evidencia sustituye las fechas inferidas por FIFO dentro de ese período. La correspondencia física del círculo naranja con OE 08 sigue pendiente de confirmar.')
pic('desempeno_diario.png');cap('Figura 2. Barras de eficiencia y línea de roturas por 100.000 pasadas. Gris desde el 20/11: lote de consumo sin validación documental. Producción de un lote no equivale a su consumo en telar.')
ph=[r for r in A['phases'] if r['key'].startswith('9/1 OE|')]
table(['Período 9/1','Roturas por 100 mil','Eficiencia %','m tejidos'],[[r['key'].split('|')[1],n(r['rate']),n(r['efficiency']),n(r['meters'],0)] for r in sorted(ph,key=lambda r:r['from'])],[7.3,3.6,3.3,3.4],9.5)
p('Al comparar los mismos artículos y telares entre 1–13 y 14–19/11, las roturas bajan de 4,26 a 2,47, un 42,0%, en seis pares con al menos un millón de pasadas en cada etapa. El cálculo usa ponderación común por el mínimo de exposición de cada par. La comparación no controla cambios simultáneos de ajustes, velocidad u operación.')
p('La mejora posterior se sostiene hasta el 30/11 en el indicador agregado de roturas. El único día disponible de diciembre, 01/12, suma apenas 1.166 m de 9/1; no permite concluir una tendencia de diciembre.')

page();h('Calidad por fecha de tejido y alcance de la atribución')
table(['Ventana íntegra de tejido 9/1','m revisados','m segunda FIAÇÃO','Tasa'],[['01–13/11, dos artículos','60.081','5.345','8,90%'],['20–30/11, solo CAPRI','39.707','96','0,24%']],[7.6,3.3,3.8,2.9],10)
p('Ahora existe revisión de tejido más reciente. Las piezas de la cohorte tardía tienen inicio de tejido desde el 20/11 y fin registrado entre el 24 y el 27/11; se revisaron entre el 25 y el 30/11. La mejora respecto del episodio inicial ya no se observa únicamente en las roturas de telar.')
table(['Mismo artículo CAPRI','m revisados','m segunda FIAÇÃO','Tasa'],[['Tejido íntegro 01–13/11','53.022','4.596','8,67%'],['Tejido íntegro 20–30/11','39.707','96','0,24%']],[7.6,3.3,3.8,2.9],10)
p('Restringir a CAPRI evita confundir la mejora con la salida de WARDEN BLACK BLUE del universo. Aun así, se trata de cohortes observacionales: pueden cambiar telares, partidas y condiciones de marcha. Solo se incluyen ventanas completas; las piezas que cruzan los límites quedan fuera de esta comparación.')
p('No aparece todavía una cohorte 9/1 con ventana completa contenida entre el 14 y el 19/11. Por ello, no se publica una tasa de segunda exclusiva para el lote 142 a partir de esas fechas. Tampoco se adjudica la cohorte del 20–30/11 al 142 ni al 143 sin recuperar los ingresos reales posteriores al 19/11.')
h('Telar que mantiene prioridad de revisión')
p('CAPRI en el telar 035057 sigue como antecedente atípico del episodio: 15,68 roturas por 100.000 pasadas entre el 1 y el 13/11. La mejora del promedio de planta no acredita que ese telar haya sido corregido. Contrastar acumulador, freno, recorrido de hilo y condiciones de inserción con la disponibilidad real de actividad comparable.')
p('La prioridad de investigar el 141 de OE 08 para el episodio inicial se mantiene. Para explicar la mejora posterior, necesitamos documentar qué cambió en hilo, suministro y proceso, no solo observar que cayó la tasa.')

page();h('Actualización de ensayos y señales de Hilandería')
table(['Lote 9/1 de OE 08','Ensayos Uster','Ne real','CVm %','Neps +140/km','Gruesos +50/km'],[[str(lot),lab('Uster',lot)['n'],n(lab('Uster',lot)['titulo'],3),n(lab('Uster',lot)['cvm']),n(lab('Uster',lot)['neps140'],1),n(lab('Uster',lot)['grue50'])] for lot in [141,142,143]],[3.5,2.5,2.5,2.5,3.4,3.2],9.5)
table(['Lote 9/1 de OE 08','Ensayos Tensorapid','Tenacidad cN/tex','Elongación %','Trabajo registrado'],[[str(lot),lab('Tensorapid',lot)['n'],n(lab('Tensorapid',lot)['tenacidad']),n(lab('Tensorapid',lot)['elongacion']),n(lab('Tensorapid',lot)['trabajo'])] for lot in [141,142,143]],[3.5,3.4,3.9,3.4,3.4],9.5)
p('El 143 agrega una señal que impide declarar el problema resuelto en Hilandería: cuatro ensayos Uster, del 20 al 24/11, promedian 448 neps +140/km; cuatro Tensorapid, del 21 al 25/11, promedian 13,01 cN/tex de tenacidad y trabajo registrado 16,88. Frente al 142, la tenacidad baja aproximadamente 8,7% y el trabajo 8,9%. La mejora del tejido reciente no demuestra que este hilo haya sido consumido ni validado.')
table(['Lote de fibra','SF %','UI %','STR g/tex','Mezclas incluidas'],[[r['lot'],n(r['SF']),n(r['UI']),n(r['STR']),', '.join(sorted(r['mixtures']))] for r in A['fibers']],[3.1,2.6,2.6,3.5,5.8],9.5)
p('HVI ponderado por peso de consumos MIST. El 143 actualizado incluye mezclas 259 a 262 hasta el 02/12: SF 12,14%, UI 79,23% y STR 27,25 g/tex, fuera de las referencias internas SF ≤11%, UI ≥80% y STR ≥28. Su promedio cambió al incorporarse más cargas; no es la misma población del corte anterior. Los promedios no identifican la carga que alimentó cada rotor.')
p('OE 08/143 produjo 15.762 kg de 9/1 entre el 20 y el 24/11. Registra 568 en MO y un máximo de 104 por registro, frente a 432 y 81 en el 142. Validar definición del contador y ajustes de purgado antes de interpretar tasas o atribuir moaré residual. No sumar NAT y canales como eventos independientes.')

page();h('Prioridades de corrección y próximos controles')
table(['Orden','Acción','Evidencia y criterio de validación'],[['1','Recuperar ingresos a telares desde el 20/11 y confirmar máquina del círculo naranja.','Separar 142 y 143; validar el origen del CAPRI con tasa 0,24%.'],['2','Mantener trazabilidad del episodio del 141 de OE 08.','Conservar muestras y espectrogramas; vincular 221/226 a partidas de la primera quincena.'],['3','Revisar el 143 antes de considerarlo validado en tejeduría.','Tenacidad 13,01 cN/tex, neps 448/km, HVI desfavorable y MO máximo 104.'],['4','Verificar componentes y ajustes físicos de OE 08.','Modelo del rotor 9/1 pendiente; contrastar tobera, guarnición, canal y purgado.'],['5','Confirmar corrección con el mismo artículo y telar.','Controlar roturas normalizadas, eficiencia y segunda por fecha de tejido; registrar cada intervención.']],[1.4,8.1,8.1],9.5)
h('Hallazgos anteriores que siguen vigentes')
p('Uster 06926 de OE 08/142, del 11/11, mantiene el desvío de título Ne 9,629 y el atípico de la posición 72. Debe verificarse muestra, calibración, alimentación y título gravimétrico. El modelo 40 XTC-BD está documentado en antecedentes del 7/1, incluido el lote 141 de OE 09, pero no identifica automáticamente el rotor usado para 9/1. Las observaciones de laboratorio no sustituyen la comprobación física de la receta.')
h('Cobertura y fuentes')
table(['Fuente','Última fecha disponible'],[[r['source'],r['to']] for r in A['coverage']],[10,7.6],9)
p('Fuentes: tb_calidad, tb_defectos, tb_produccion, tb_produccion_oe, tb_uster_par/tbl, tb_tensorapid_par/tbl, vw_calidad_fibra_efectiva y tb_fichas. Consultas de solo lectura del 03/12/2026. Metros de segunda y puntos mensuales conciliados mediante agregación SQL independiente. No hay revisión 9/1 de diciembre en el corte; ausencia de registros no equivale a cero defectos.')
source('Criterios: segunda FIAÇÃO sobre metros revisados; puntos solo en primera con ancho de ficha y respaldo de revisión. Roturas por 100.000 pasadas con contador y exposición válidos; eficiencia ponderada por pasadas teóricas. Ensayos excluyen FLAME, armonizan alias de máquina y guiones duplicados de lote; sus tamaños muestrales se informan por ensayo. La planilla de Tejeduría corregida prevalece sobre la simulación FIFO para los días que documenta.')
doc.save(OUT)
print(str(OUT));print('Conciliación SQL mensual 9/1 correcta. Documento guardado.')
