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
OUT=ROOT/'output/pdf/Seguimiento_TYSON_Trama_9_Lote_142_2026-12-04.pdf'
OUT.parent.mkdir(parents=True,exist_ok=True)
A=json.loads((HERE/'analisis.json').read_text(encoding='utf-8'))
CONF=json.loads((HERE/'confirmacion_lote_usuario.json').read_text(encoding='utf-8'))
for r in A['reviewed']:
    assert r['partida'] in CONF['partidas_tyson']
    r['lot']='142'
    r['spinningMachine']='OE 08'
    r['traceabilityStatus']='Confirmado por el usuario el 04/12/2026'
A['lotConfirmation']=CONF
(HERE/'analisis_lote_confirmado.json').write_text(json.dumps(A,ensure_ascii=False,indent=2),encoding='utf-8')

for name,file in [('Arial','arial.ttf'),('Arial-Bold','arialbd.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'C:/Windows/Fonts/'+file))
pdfmetrics.registerFontFamily('Arial',normal='Arial',bold='Arial-Bold',italic='Arial',boldItalic='Arial-Bold')
NAVY=colors.HexColor('#17324D');GREEN=colors.HexColor('#14745B');GRAY=colors.HexColor('#536270');LIGHT=colors.HexColor('#EFF4F7');AMBER=colors.HexColor('#FFF2DC')
styles={
 'title':ParagraphStyle('title',fontName='Arial-Bold',fontSize=23,leading=27,textColor=NAVY,spaceAfter=8),
 'body':ParagraphStyle('body',fontName='Arial',fontSize=10.2,leading=14.4,textColor=NAVY,spaceAfter=7),
 'small':ParagraphStyle('small',fontName='Arial',fontSize=8.3,leading=11.5,textColor=GRAY,spaceAfter=4),
 'head':ParagraphStyle('head',fontName='Arial-Bold',fontSize=11.5,leading=15,textColor=NAVY,spaceBefore=11,spaceAfter=6),
 'cell':ParagraphStyle('cell',fontName='Arial',fontSize=9.3,leading=12.5,textColor=NAVY),
 'white':ParagraphStyle('white',fontName='Arial-Bold',fontSize=9.0,leading=12,textColor=colors.white),
 'big':ParagraphStyle('big',fontName='Arial-Bold',fontSize=24,leading=29,textColor=GREEN,spaceAfter=3),
}
def p(s,style='body'):return Paragraph(s,styles[style])
def fmt(v,d=2):return f'{v:,.{d}f}'.replace(',','_').replace('.',',').replace('_','.')
dec=next(r for r in A['monthly'] if r['month']=='2026-12')
nov=next(r for r in A['byArticleMonth'] if r['key']=='2026-11|TYSON')
story=[p('TYSON | Seguimiento de trama 9/1','title'),p('<b>Lote 142 · OE 08 · Origen confirmado por planta</b>'),p('Primeras cinco partidas revisadas en diciembre | Corte: 04/12/2026','small'),p('Artículo AF3110 N5498. Tejido del 27/11 al 02/12; revisión del 03 al 04/12.','small'),Spacer(1,9)]
cards=Table([[p(fmt(dec['firstPct'])+'%','big'),p(fmt(dec['secondFiacaoPct'])+'%','big'),p(fmt(dec['ptsFiacao100']),'big')],[p('Primera calidad','cell'),p('Segunda de hilandería','cell'),p('Pts hilandería / 100 m²*','cell')]],colWidths=[170,170,171])
cards.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,-1),LIGHT),('LEFTPADDING',(0,0),(-1,-1),12),('TOPPADDING',(0,0),(-1,0),11),('BOTTOMPADDING',(0,1),(-1,1),12),('LINEAFTER',(0,0),(1,-1),.5,colors.white)]))
story += [cards,Spacer(1,8),p('<b>9.787 m revisados:</b> 9.522 m de primera y 265 m de segunda (2,71%). De la segunda, <b>96 m corresponden a hilandería</b>, 160 m a tejeduría y 9 m a acabado.'),p('Resultado por partida','head')]
rows=[['Partida','Telar','Revisado\n(m)','2da hil.\n(%)','Pts totales*','Pts hil.*']]
for r in A['reviewed']:
    q=r['quality'];rows.append([r['partida'],str(int(r['loom'])-5000),fmt(q['meters'],0),fmt(q['secondFiacaoPct']),fmt(q['pts100']),fmt(q['ptsFiacao100'])])
rows.append(['TOTAL','5 telares','9.787','0,98','6,92','2,96'])
t=Table([[p(v.replace('\n','<br/>'),'white' if i==0 else 'cell') for v in row] for i,row in enumerate(rows)],colWidths=[88,48,86,85,102,102])
t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),NAVY),('BACKGROUND',(0,-1),(-1,-1),LIGHT),('ROWBACKGROUNDS',(0,1),(-1,-2),[colors.white,colors.HexColor('#F8FAFB')]),('FONTNAME',(0,-1),(-1,-1),'Arial-Bold'),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),8),('RIGHTPADDING',(0,0),(-1,-1),8),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7)]))
story += [t,p('* Puntos por 100 m² de tejido de primera; ancho nominal TYSON: 1,68 m.','small'),p('Cómo viene respecto del propio TYSON de noviembre','head')]
story += [p('La puntuación total baja de <b>7,61 a 6,92</b> pts/100 m². Sin embargo, la segunda de hilandería pasa de <b>0,43% a 0,98%</b> y su puntuación de <b>2,37 a 2,96</b>. <b>Todavía no se consolida una mejora de hilandería en este artículo.</b>'),p('El telar <b>76 no tuvo segunda</b>, pero conserva <b>4,13 pts de hilandería/100 m²</b>. Que más tejido permanezca en primera puede contribuir a la puntuación observada; no significa que la irregularidad haya desaparecido.')]
story += [p('Seguimiento en curso: focos de control','head'),p('<b>Hilandería:</b> hilo y trama irregular en telares <b>12, 60 y 76</b>; moaré en el <b>4</b> (32 m de segunda).<br/><b>Tejeduría:</b> trama floja, código 340, con <b>102 m de segunda</b> en el conjunto.<br/><b>Control por partida:</b> mantener el cruce lote-OE-telar y evaluar segunda y puntuación en conjunto, comparando siempre el mismo artículo.')]
story += [Spacer(1,5),p('Alcance: resultados iniciales, no cierre de mes. Referencia TYSON de noviembre: 15.920 m revisados. Las cinco partidas comenzaron en noviembre; cuatro terminaron en diciembre.','small'),p('Fuentes: tb_calidad y tb_defectos. Lote 142/OE 08 confirmado por el usuario el 04/12. Del lote 143 solo ingresó la prueba CAPRI 0567617, telar 74, evaluada por separado.','small')]
def footer(c,doc):
    c.setStrokeColor(colors.HexColor('#D6DFE5'));c.line(42,36,553,36)
    c.setFont('Arial',8);c.setFillColor(GRAY);c.drawString(42,23,'HILANDERÍA / TEJEDURÍA · Seguimiento inicial · 04/12/2026');c.drawRightString(553,23,'1 / 1')
doc=SimpleDocTemplate(str(OUT),pagesize=(595.28,841.89),leftMargin=42,rightMargin=42,topMargin=32,bottomMargin=47,title='TYSON - Seguimiento trama 9/1 - Lote 142 OE08',author='Análisis de producción')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
r=PdfReader(str(OUT));assert len(r.pages)==1,f'Expected 1 page, got {len(r.pages)}'
txt=r.pages[0].extract_text()
for s in ['142','97,29','0,98','2,96','0568203','9.787']:assert s in txt,s
print(OUT);print('Verificado: una página, cifras principales presentes.')
