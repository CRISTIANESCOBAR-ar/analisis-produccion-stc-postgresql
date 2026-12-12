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
A=json.loads((HERE/'analisis.json').read_text(encoding='utf-8'))
OUT=ROOT/'output/pdf/Evolucion_Trama_9_Lotes_142_143_2026-12-10.pdf'
for name,f in [('Arial','arial.ttf'),('Arial-Bold','arialbd.ttf')]:pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+f))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial',boldItalic='Arial-Bold')
NAVY=colors.HexColor('#17324D');GRAY=colors.HexColor('#536270');LIGHT=colors.HexColor('#EFF4F7');PALE=colors.HexColor('#FFF3DC')
styles={
'title':ParagraphStyle('title',fontName='Arial-Bold',fontSize=21,leading=25,textColor=NAVY,spaceAfter=8),
'body':ParagraphStyle('body',fontName='Arial',fontSize=9.7,leading=13.2,textColor=NAVY,spaceAfter=6),
'small':ParagraphStyle('small',fontName='Arial',fontSize=8.0,leading=10.5,textColor=GRAY,spaceAfter=4),
'head':ParagraphStyle('head',fontName='Arial-Bold',fontSize=11,leading=14,textColor=NAVY,spaceBefore=9,spaceAfter=5),
'cell':ParagraphStyle('cell',fontName='Arial',fontSize=9.0,leading=12,textColor=NAVY),
'white':ParagraphStyle('white',fontName='Arial-Bold',fontSize=8.8,leading=11.5,textColor=colors.white)}
def p(s,sty='body'):return Paragraph(s,styles[sty])
def f(v,d=2):return f'{v:,.{d}f}'.replace(',','_').replace('.',',').replace('_','.')
def table(rows,widths):
    t=Table([[p(x,'white' if i==0 else 'cell') for x in r] for i,r in enumerate(rows)],colWidths=widths)
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,LIGHT]),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
    return t
story=[p('Trama 9/1 | Cambio de lote 142 a 143','title'),p('<b>OE 08 · CAPRI · Corte del análisis: 10/12/2026</b>'),p('Cambio confirmado durante el 05/12, sin hora exacta. El día 05 y los segmentos nocturnos del 04 que cruzan al 05 quedan como transición.','small')]
box=Table([[p('<b>Conclusión inicial:</b> el agregado posterior al cambio muestra menos roturas y una leve mejora de eficiencia, pero la señal varía entre telares. <b>Todavía no se puede concluir que el lote 143 mejora la calidad del 142.</b>')]],colWidths=[511])
box.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PALE),('LEFTPADDING',(0,0),(-1,-1),11),('RIGHTPADDING',(0,0),(-1,-1),11),('TOPPADDING',(0,0),(-1,-1),10),('BOTTOMPADDING',(0,0),(-1,-1),6)]))
story += [Spacer(1,5),box,p('Eficiencia y roturas: evolución diaria de CAPRI','head')]
rows=[['Día productivo','Metros crudos','Eficiencia<br/>observada','Eficiencia sin<br/>corte de energía','Roturas trama<br/>/100.000 pasadas']]
for r in A['daily']:
    if '2026-12-03'<=r['date']<='2026-12-08':rows.append([r['date'][-2:]+'/12'+(' (T)' if r['date']=='2026-12-05' else ''),f(r['meters'],0),f(r['efficiency'])+'%',f(r['efficiencyExEnergy'])+'%',f(r['rt105'])])
story += [table(rows,[86,97,104,112,112]),p('(T) Transición. El 04 incluye turnos que alcanzan la madrugada del 05; no se usa ese segmento para asignar lote. Roturas calculadas sobre registros con contador informado.','small')]
a=A['periods']['lot142'];b=A['periods']['lot143']
story += [p('<b>Antes del cambio:</b> '+f(a['meters'],0)+' m de CAPRI (02-04/12, excluyendo el turno C del 04): <b>'+f(a['efficiencyExEnergy'])+'%</b> de eficiencia y <b>'+f(a['rt105'])+'</b> roturas/100.000 pasadas.<br/><b>Después, lote 143:</b> '+f(b['meters'],0)+' m (06-08/12): <b>'+f(b['efficiencyExEnergy'])+'%</b> ajustada y <b>'+f(b['rt105'])+'</b> roturas/100.000 pasadas.')]
story += [p('Cómo se descontaron los cortes de energía','head'),p('Cortes registrados: <b>01/12, 101 min; 05/12, 42 min; 08/12, 29 min</b>, para 80 telares. Se resta del denominador la capacidad teórica solo durante el solapamiento del corte con cada segmento de la partida. La eficiencia original incluía esos tiempos. El ajuste no elimina otras paradas ni sus efectos de rearranque.')]
story += [p('Calidad: aún falta separar los metros del lote 143','head')]
q=next(r for r in A['qualityCohorts'] if r['lot']=='142 ventana integra')
story += [table([['CAPRI revisado','Metros','2da hilandería','Pts hil./100 m²*'],['142: ventanas completas anteriores al cambio',f(q['meters'],0),f(q['secondFiacaoPct'])+'%',f(q['ptsFiacao100'])],['Nueve partidas nuevas de transición','14.222','0,45%','2,10'],['143: ventana íntegra posterior al 05/12','Sin muestra','Pendiente','Pendiente']],[262,72,88,89]),p('* Puntos sobre tejido de primera; ancho nominal 1,65 m. Siete partidas nuevas cruzan el 05/12 y dos comienzan ese día. No se reparten defectos proporcionalmente a los metros de cada lote. Tres partidas tienen revisión parcial.','small')]
story += [p('Seguimiento dirigido','head'),p('<b>Telar 58:</b> en tramos comparables, eficiencia 89,44% a 81,93% y roturas 2,13 a 3,62/100.000 pasadas, sin solapamiento de cortes. Priorizar su revisión.<br/><b>Comparación de los mismos telares:</b> en 10 pares con al menos 500.000 pasadas por período, las roturas bajan 2,30 a 1,92, pero la eficiencia baja 88,08% a 86,86%. En los tres pares de mayor exposición las roturas suben: la mejora no es uniforme.')]
story += [p('Para cerrar calidad por lote: revisar partidas iniciadas desde el 06/12 o identificar los metros/piezas posteriores al cambio dentro de las partidas mixtas. La prueba previa CAPRI 0567617 (telar 74, noviembre) continúa identificada por separado como lote 143.','small'),p('Fuentes: tb_produccion, tb_paradas (401), tb_calidad y tb_defectos. Paradas disponibles hasta 08/12. El 09/12 solo hay 409 m de un telar, sin cobertura actualizada de paradas; se excluye de la comparación principal.','small')]
def footer(c,doc):
 c.setStrokeColor(colors.HexColor('#D6DFE5'));c.line(42,35,553,35)
 c.setFont('Arial',8);c.setFillColor(GRAY);c.drawString(42,22,'HILANDERÍA / TEJEDURÍA · Lotes 142 y 143 · 10/12/2026');c.drawRightString(553,22,'1 / 1')
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),leftMargin=42,rightMargin=42,topMargin=29,bottomMargin=45,title='Trama9/1 - Evolucion lotes142-143 con ajuste por energia',author='Analisis de produccion')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(str(OUT));assert len(r.pages)==1,f'Expected1 page, got{len(r.pages)}'
txt=r.pages[0].extract_text()
for term in ['86,93','37.734','14.222','05/12','84,39']:assert term in txt,term
print(OUT);print('Verificado: una pagina y cifras principales presentes.')
