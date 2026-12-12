from pathlib import Path
import json
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'output/pdf/Resumen_Prueba_Lote_143_Telar_74.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
data=json.loads((Path(__file__).parent/'prueba_143_74_analisis.json').read_text(encoding='utf-8'))
pdfmetrics.registerFont(TTFont('Arial','C:/Windows/Fonts/arial.ttf'))
pdfmetrics.registerFont(TTFont('Arial-Bold','C:/Windows/Fonts/arialbd.ttf'))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial',boldItalic='Arial-Bold')
NAVY=colors.HexColor('#17324D'); GREEN=colors.HexColor('#167656'); GRAY=colors.HexColor('#52616F'); PALE=colors.HexColor('#EDF7F2'); AMBER=colors.HexColor('#FFF3DD')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='TitleA',fontName='Arial-Bold',fontSize=22,leading=26,textColor=NAVY,spaceAfter=8))
styles.add(ParagraphStyle(name='BodyA',fontName='Arial',fontSize=10.2,leading=14.4,textColor=NAVY,spaceAfter=7))
styles.add(ParagraphStyle(name='SmallA',fontName='Arial',fontSize=8.4,leading=11.3,textColor=GRAY,spaceAfter=4))
styles.add(ParagraphStyle(name='HeadA',fontName='Arial-Bold',fontSize=11.5,leading=15,textColor=NAVY,spaceBefore=11,spaceAfter=6))
styles.add(ParagraphStyle(name='BigA',fontName='Arial-Bold',fontSize=28,leading=32,textColor=GREEN))
styles.add(ParagraphStyle(name='CellA',fontName='Arial',fontSize=9.2,leading=12,textColor=NAVY))
styles.add(ParagraphStyle(name='WhiteA',fontName='Arial-Bold',fontSize=9.1,leading=12,textColor=colors.white))
P=lambda text,style='BodyA':Paragraph(text,styles[style])
story=[]
story += [P('Prueba de trama 9/1 | Lote 143','TitleA'),P('<b>OE 08 · Telar 74 · CAPRI · Partida 0567617</b>'),P('Artículo AI310906V5560 | Prueba en toda la partida, confirmada por planta.','SmallA'),P('<b>Inicio:</b> 22/11/2026, 07:30 &nbsp;&nbsp; <b>Final:</b> 26/11/2026, 02:50','SmallA'),Spacer(1,8)]
hero=Table([[P('0,76%','BigA'),P('<b>Segunda atribuida a hilandería</b><br/>15 m sobre 1.973 m revisados.<br/>Referencia CAPRI 1-13/11: <b>8,67%</b>.')]],colWidths=[115,396])
hero.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PALE),('BOX',(0,0),(-1,-1),.7,colors.HexColor('#CDE5D8')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),14),('RIGHTPADDING',(0,0),(-1,-1),14),('TOPPADDING',(0,0),(-1,-1),13),('BOTTOMPADDING',(0,0),(-1,-1),8)]))
story += [hero,P('Menos segunda, con irregularidad todavía presente','HeadA')]
rows=[['Indicador','CAPRI 1-13/11*','Prueba lote 143'],['Segunda por hilandería','8,67%','0,76%'],['Puntos totales / 100 m² de primera','10,74','8,47'],['Puntos de hilandería / 100 m² de primera','2,15','3,14']]
t=Table([[P(v,'WhiteA' if i==0 else 'CellA') for v in row] for i,row in enumerate(rows)],colWidths=[285,113,113])
t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('BACKGROUND',(0,1),(-1,1),PALE),('BACKGROUND',(0,3),(-1,3),AMBER),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),8),('BOTTOMPADDING',(0,0),(-1,-1),8),('LINEBELOW',(0,1),(-1,-1),.3,colors.HexColor('#DFE5EA'))]))
story += [t,Spacer(1,8),P('<b>La puntuación de hilandería sigue elevada frente a la referencia.</b> Es razonable que, al pasar menos metros defectuosos a segunda, queden más defectos penalizados en primera. Los resultados son compatibles con esa interpretación; no prueban que sea la única explicación.'),P('En primera se registraron <b>100 puntos de hilandería</b>: 56 por trama irregular y 44 por hilo irregular, presentes en <b>14 de las 17 piezas de primera</b>.')]
story += [P('Desempeño en el telar','HeadA'),P('<b>88,24% de eficiencia</b> y <b>1,80 roturas de trama / 100.000 pasadas</b>, sobre 2.307,53 m crudos. Los días 23 y 24/11 alcanzaron 93,86% y 95,05% de eficiencia.'),P('<b>Calidad total:</b> 97,97% de primera (1.933 m) y 2,03% de segunda (40 m): 15 m de hilandería y 25 m de tejeduría.')]
story += [P('Controles que orientan el seguimiento','HeadA'),P('<b>Hilandería:</b> seguir la irregularidad del hilo y de los tramos de trama, aun cuando el tejido conserve primera calidad.<br/><b>Tejeduría:</b> revisar el 22/11 turno C (4,60 roturas/100.000 pasadas) y la caída del 25/11 turno B (68,36% de eficiencia, con solo 0,80 roturas/100.000 pasadas). Verificar motivos y duración de las paradas.')]
story += [Spacer(1,5),P('* Referencia: CAPRI con ventana completa de tejido del 1 al 13/11, varios telares; 53.022 m revisados. Comparación descriptiva, sin aislamiento del efecto del lote. Puntos sobre primera, ancho nominal 1,65 m. Revisión de la prueba: 26-27/11.','SmallA'),P('Fuentes: tb_produccion, tb_calidad y tb_defectos; asignación del lote confirmada por el usuario. Elaborado: 03/12/2026.','SmallA')]
def footer(canvas,doc):
 canvas.setStrokeColor(colors.HexColor('#D6DFE5'));canvas.line(42,36,553,36)
 canvas.setFont('Arial',8);canvas.setFillColor(GRAY);canvas.drawString(42,23,'HILANDERÍA / TEJEDURÍA  ·  Seguimiento de calidad');canvas.drawRightString(553,23,'1 / 1')
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),leftMargin=42,rightMargin=42,topMargin=33,bottomMargin=47,title='Prueba lote 143 - Trama 9/1 - Telar 74',author='Análisis de producción')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(str(OUT));assert len(r.pages)==1, f'Expected one page, got {len(r.pages)}'
text=r.pages[0].extract_text()
for term in ['0,76%','3,14','0567617','88,24%']:assert term in text,term
print(OUT)
print('Verified: one page; key figures present.')
