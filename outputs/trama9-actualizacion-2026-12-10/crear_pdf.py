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
OUT=ROOT/'output/pdf/Seguimiento_Trama_9_Actualizado_2026-12-10.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
for name,f in [('Arial','arial.ttf'),('Arial-Bold','arialbd.ttf')]:pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+f))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial',boldItalic='Arial-Bold')
NAVY=colors.HexColor('#17324D');GREEN=colors.HexColor('#14745B');GRAY=colors.HexColor('#536270');LIGHT=colors.HexColor('#EFF4F7');PALE=colors.HexColor('#EAF5EE')
styles={
 'title':ParagraphStyle('title',fontName='Arial-Bold',fontSize=20,leading=24,textColor=NAVY,spaceAfter=7),
 'body':ParagraphStyle('body',fontName='Arial',fontSize=9.2,leading=12.3,textColor=NAVY,spaceAfter=5),
 'small':ParagraphStyle('small',fontName='Arial',fontSize=8.0,leading=10.5,textColor=GRAY,spaceAfter=4),
 'head':ParagraphStyle('head',fontName='Arial-Bold',fontSize=11,leading=14,textColor=NAVY,spaceBefore=8,spaceAfter=4),
 'cell':ParagraphStyle('cell',fontName='Arial',fontSize=8.7,leading=11.0,textColor=NAVY),
 'white':ParagraphStyle('white',fontName='Arial-Bold',fontSize=8.6,leading=11.3,textColor=colors.white),
 'big':ParagraphStyle('big',fontName='Arial-Bold',fontSize=23,leading=27,textColor=GREEN,spaceAfter=3),
}
def p(s,style='body'):return Paragraph(s,styles[style])
def fmt(v,d=2):return f'{v:,.{d}f}'.replace(',','_').replace('.',',').replace('_','.')
def table(rows,widths,total=False):
    t=Table([[p(v,'white' if i==0 else 'cell') for v in row] for i,row in enumerate(rows)],colWidths=widths)
    ss=[('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F5F8FA')]),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),4),('BOTTOMPADDING',(0,0),(-1,-1),4)]
    if total:ss.append(('BACKGROUND',(0,-1),(-1,-1),LIGHT))
    t.setStyle(TableStyle(ss));return t
new=A['newQuality'];dec=A['december'];nov=A['novemberCapri'];full=A['substantiallyReviewedCapri']
story=[p('Trama 9/1 | Actualización de calidad','title'),p('<b>CAPRI: 14.222 metros nuevos revisados en nueve partidas</b>'),p('Corte 10/12/2026 · Revisión nueva: 09-10/12 · Tejido: 03-08/12','small')]
cards=Table([[p('98,99%','big'),p('0,45%','big'),p('2,10','big')],[p('Primera del nuevo CAPRI','cell'),p('Segunda de hilandería','cell'),p('Pts hilandería / 100 m²*','cell')]],colWidths=[170,170,171])
cards.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),PALE),('LEFTPADDING',(0,0),(-1,-1),11),('TOPPADDING',(0,0),(-1,0),10),('BOTTOMPADDING',(0,1),(-1,1),10)]))
story += [Spacer(1,6),cards,p('Mejora en segunda; la puntuación requiere seguimiento','head')]
story += [table([['CAPRI: comparación del mismo artículo','Noviembre','Nuevo diciembre'],['Metros revisados','118.509','14.222'],['Segunda por hilandería','4,59%','0,45%'],['Puntos totales / 100 m² de primera','9,18','8,09'],['Puntos hilandería / 100 m² de primera','1,90','2,10']],[285,113,113]),Spacer(1,5),p('<b>La reducción de segunda se sostiene al excluir las tres partidas parciales:</b> 0,54% en 11.815 m. La puntuación de hilandería no mejora frente a noviembre. Conservar más tejido en primera puede influir en esa puntuación, pero no demuestra la causa ni la eliminación de la irregularidad.')]
story += [p('Detalle del CAPRI incorporado','head')]
rows=[['Partida','Telar','Revisado (m)','2da hil. %','Pts totales*','Pts hil.*']]
for r in A['newPartidas']:
    q=r['quality'];rows.append([r['partida']+(' (P)' if r['partial'] else ''),r['loom'],fmt(q['meters'],0),fmt(q['secondFiacaoPct']),fmt(q['pts100']),fmt(q['ptsFiacao100'])])
rows.append(['TOTAL','9 telares','14.222','0,45','8,09','2,10'])
story += [table(rows,[99,43,96,80,97,96],True),p('* Puntos por 100 m² de primera; ancho nominal CAPRI 1,65 m. (P): revisión parcial, estimada en 33-51% de los metros encogidos registrados. Las otras seis partidas tienen cobertura cercana a su metraje producido; no implica cierre administrativo.','small')]
story += [p('Qué estamos controlando','head'),p('<b>Telar 70:</b> mayor puntuación total, <b>12,83 pts/100 m²</b>.<br/><b>Telar 74:</b> cero segunda por hilandería, pero <b>3,66 pts hil./100 m²</b>; continúa la irregularidad en primera.<br/><b>Telar 76:</b> mayor segunda de hilandería de la muestra, <b>1,50%</b>.<br/>El nuevo CAPRI suma <b>54 m de segunda por trama irregular</b> y <b>10 m por moaré</b>.')]
story += [p('<b>Acumulado revisado de diciembre:</b> 24.009 m (CAPRI + TYSON), 0,67% de segunda de hilandería, 7,61 pts totales y 2,45 pts de hilandería/100 m². Para evaluar mejora se mantiene la comparación por artículo.','body')]
trace='Lote de referencia confirmado el 04/12: 142 de OE 08; del 143 solo la prueba CAPRI 0567617, telar 74. Continuidad del 142 en las nuevas fechas pendiente de confirmación; no se atribuye la mejora a un cambio de lote.'
conf=HERE/'confirmacion_continuidad.json'
if conf.exists():
    trace=json.loads(conf.read_text(encoding='utf-8'))['texto_informe']
story += [p(trace,'small'),p('Fuentes: tb_calidad, tb_defectos y tb_produccion. Puntos conciliados por pieza. Resultados sobre metros efectivamente revisados; nueve partidas nuevas, tres aún parciales.','small')]
def footer(c,doc):
    c.setStrokeColor(colors.HexColor('#D6DFE5'));c.line(42,35,553,35)
    c.setFont('Arial',8);c.setFillColor(GRAY);c.drawString(42,22,'HILANDERÍA / TEJEDURÍA · Seguimiento de calidad · 10/12/2026');c.drawRightString(553,22,'1 / 1')
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),leftMargin=42,rightMargin=42,topMargin=30,bottomMargin=45,title='Seguimiento trama 9/1 - CAPRI y TYSON - 10/12/2026',author='Análisis de producción')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(str(OUT));assert len(r.pages)==1,f'Expected 1 page, got {len(r.pages)}'
txt=r.pages[0].extract_text()
for term in ['14.222','24.009','0,45','2,10','0568618']:assert term in txt,term
print(OUT);print('Verificado: una página y cifras principales presentes.')
