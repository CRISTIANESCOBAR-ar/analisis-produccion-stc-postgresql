from pathlib import Path
import json
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
A=json.loads((HERE/'seguimiento_actualizado.json').read_text(encoding='utf-8'))
B,C=A['lots']
OUT=ROOT/'output/pdf/Informe_OE08_Lotes_142_143_Variables_2026-12-10.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
for name,f in [('Arial','arial.ttf'),('Arial-Bold','arialbd.ttf')]:pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+f))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial',boldItalic='Arial-Bold')
NAVY=colors.HexColor('#17324D');GREEN=colors.HexColor('#14745B');GRAY=colors.HexColor('#536270');LIGHT=colors.HexColor('#EFF4F7');PALE=colors.HexColor('#EAF5EE')
styles={
'title':ParagraphStyle('title',fontName='Arial-Bold',fontSize=23,leading=27,textColor=NAVY,spaceAfter=8),
'body':ParagraphStyle('body',fontName='Arial',fontSize=10,leading=13.8,textColor=NAVY,spaceAfter=7),
'small':ParagraphStyle('small',fontName='Arial',fontSize=8.2,leading=11,textColor=GRAY,spaceAfter=4),
'head':ParagraphStyle('head',fontName='Arial-Bold',fontSize=11.4,leading=15,textColor=NAVY,spaceBefore=10,spaceAfter=6),
'cell':ParagraphStyle('cell',fontName='Arial',fontSize=9.6,leading=12.5,textColor=NAVY),
'white':ParagraphStyle('white',fontName='Arial-Bold',fontSize=9.5,leading=12.5,textColor=colors.white),
'big':ParagraphStyle('big',fontName='Arial-Bold',fontSize=25,leading=30,textColor=GREEN,spaceAfter=4)}
def p(s,sty='body'):return Paragraph(s,styles[sty])
def f(v,d=2):return f'{v:,.{d}f}'.replace(',','_').replace('.',',').replace('_','.')
def table(rows,widths,highlight=None):
 t=Table([[p(v,'white' if i==0 else 'cell') for v in row] for i,row in enumerate(rows)],colWidths=widths)
 rules=[('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]
 if highlight is not None:rules.append(('BACKGROUND',(0,highlight),(-1,highlight),PALE))
 t.setStyle(TableStyle(rules));return t
eb,ec=B['efficiency'],C['efficiency']
story=[p('OE 08 | Lotes 142 y 143','title'),p('<b>Trama 9/1 · Cortes naturales y variables del purgador</b>'),p('Corte: 10/12/2026. Fabricación: lote 142 del 06 al 13/11; lote 143 del 20 al 24/11.','small'),Spacer(1,5)]
box=Table([[p('<b>Hallazgo principal:</b> el 143 presenta menos cortes naturales y mayor eficiencia, pero <b>el canal MO aumenta 71,6%</b> y hay un evento muy atípico en CM V-/SL-. La mejora operativa todavía no demuestra una mejora integral del hilo.')]],colWidths=[511])
box.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PALE),('LEFTPADDING',(0,0),(-1,-1),11),('RIGHTPADDING',(0,0),(-1,-1),11),('TOPPADDING',(0,0),(-1,-1),10),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
story += [box,p('Comparación de variables','head')]
rows=[['Indicador','Lote 142','Lote 143'],['Producción informada (kg)',f(B['kg'],1),f(C['kg'],1)],['Cortes naturales / 1.000 kg','62,28','54,62'],['Canal MO / 1.000 kg','<b>21,00</b>','<b>36,04</b>'],['Canal CM V-/SL- / 1.000 kg','0,39','15,92'],['Canal CCm C- / 1.000 kg','41,28','23,60'],['Eficiencia informada, ponderada por tiempo',f(eb['reported'])+'%',f(ec['reported'])+'%'],['Eficiencia ajustada estimada por energía',f(eb['adjustedEstimated'])+'%',f(ec['adjustedEstimated'])+'%']]
story += [table(rows,[295,108,108],3),p('Los contadores se normalizan por kilos producidos y se analizan por separado. No se suman canales para estimar un total sin validar sus definiciones y posibles superposiciones.','small')]
story += [p('Señales que orientan a hilandería','head'),p('<b>1. MO: aumento que merece seguimiento.</b> Se registran 432 eventos en el 142 y 568 en el 143, pese a la menor producción de este último. La tasa pasa de 21,00 a 36,04 por 1.000 kg. El aumento persiste al excluir el turno más atípico; no depende únicamente de ese evento.'),p('<b>2. CM V-/SL-: concentración en un único turno.</b> El <b>23/11, turno C</b>, contiene <b>250 de los 251 registros del lote 143 (99,6%)</b>, junto con 104 registros MO. Verificar carga del dato, receta del purgador e intervenciones de ese turno antes de interpretar el aumento como una condición sostenida.'),p('<b>3. Cortes naturales: mejora moderada a igual velocidad.</b> El agregado baja <b>12,3%</b>, pero el 142 tiene un turno registrado a 90.000 rpm. Comparando solo 80.000 rpm, la reducción es de <b>4,8%</b>. El <b>23/11, turno B</b>, concentra 287 cortes en 1.345,8 kg: <b>213,26 por 1.000 kg</b>, frente a 54,62 de promedio del 143.')]
story += [p('<b>Otros canales:</b> n, s y l suben levemente (+8,3%, +5,8% y +2,1%); t baja 31,2% y CCm C- baja 42,8%. El comportamiento de los canales es diferente: conviene contrastarlo con los parámetros de purga.','body')]
story += [p('Aclaración breve sobre energía','head'),p('Se descontaron <b>109 min del 142 y 39 min del 143</b>, usando los cortes de planta TEARES/401 que coincidieron con la producción OE y suponiendo que afectaron también a hilandería. La eficiencia ajustada es estimada y conserva el dato informado. Con el tramo de afectación mayoritaria del 11/11, el 142 llega a 76,98%.','small')]
story += [p('<b>Prioridad:</b> revisar el 23/11, turnos B y C, y seguir MO por turno junto con cortes naturales, receta del purgador y resultados del tejido. Mantener abierta la evaluación de calidad del lote 143.','body'),p('Fuentes: tb_produccion_oe y tb_paradas. Base: 13 registros con producción positiva del 142 y 10 del 143; cuatro registros de 0 kg del 142 excluidos. Ajuste energético incorporado al seguimiento.','small')]
def footer(c,doc):
 c.setStrokeColor(colors.HexColor('#D6DFE5'));c.line(42,35,553,35)
 c.setFont('Arial',8);c.setFillColor(GRAY);c.drawString(42,22,'HILANDERÍA · Seguimiento 9/1 por lote y OE · 10/12/2026');c.drawRightString(553,22,'1 / 1')
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),leftMargin=42,rightMargin=42,topMargin=30,bottomMargin=45,title='OE08 - Lotes142 y143 - Variables de Open End y hallazgos',author='Analisis de produccion')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(str(OUT));assert len(r.pages)==1,f'Expected1 page,got{len(r.pages)}'
txt=r.pages[0].extract_text()
for term in ['71,6%','99,6%','250','76,76%','80,64%','213,26']:assert term in txt,term
print(OUT);print('Verificado:una pagina y eficiencias presentes.')
