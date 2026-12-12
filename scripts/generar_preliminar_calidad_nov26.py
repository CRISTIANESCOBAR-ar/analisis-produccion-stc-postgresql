"""Muestra de formato. Los valores son ilustrativos, no resultados de planta."""
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
import json
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.units import mm
from reportlab.graphics.shapes import Drawing, Rect, String

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'output'/'pdf'
OUT.mkdir(parents=True,exist_ok=True)
stamp=datetime.now(ZoneInfo('America/Argentina/Buenos_Aires')).strftime('%d/%m/%Y %H:%M')
navy=colors.HexColor('#17324d'); red=colors.HexColor('#a12828'); green=colors.HexColor('#246444'); gray=colors.HexColor('#586574')
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='ReportTitle',fontName='Helvetica-Bold',fontSize=23,leading=26,spaceAfter=9,textColor=colors.black))
styles.add(ParagraphStyle(name='IntroReport',fontName='Helvetica',fontSize=10.5,leading=15,spaceAfter=12))
styles.add(ParagraphStyle(name='SmallReport',fontName='Helvetica',fontSize=8,leading=11,textColor=gray,spaceAfter=8))
styles.add(ParagraphStyle(name='SectionReport',fontName='Helvetica-Bold',fontSize=12,leading=15,spaceBefore=15,spaceAfter=9,textColor=colors.black))
styles.add(ParagraphStyle(name='CellReport',fontName='Helvetica',fontSize=8.2,leading=11))
styles.add(ParagraphStyle(name='HeadReport',fontName='Helvetica-Bold',fontSize=8,leading=10,textColor=colors.white))
def p(text,style='IntroReport'):return Paragraph(text,styles[style])
def num(v,dec=0):return f'{v:,.{dec}f}'.replace(',','X').replace('.',',').replace('X','.')
def pct(v):return num(v,2)+'%'
def table(headers,rows,widths):
    data=[[p(h,'HeadReport') for h in headers]]+[[p(str(v),'CellReport') for v in row] for row in rows]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),navy),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f2f5f8')]),('GRID',(0,0),(-1,-1),.45,colors.HexColor('#d9d9d9')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9)]))
    return t

sectors=[dict(nombre='Hilandería',meta=.15,segunda=2200,retazo=200),dict(nombre='Índigo',meta=1.4,segunda=15000,retazo=1800),dict(nombre='Tejeduría',meta=2.5,segunda=25000,retazo=2500),dict(nombre='Acabamiento',meta=.3,segunda=1400,retazo=400),dict(nombre='General',meta=.15,segunda=1400,retazo=100)]
total=1000000
for s in sectors:
    s['metros']=s['segunda']+s['retazo'];s['real']=s['metros']/total*100;s['pp']=s['real']-s['meta'];s['exceso']=max(0,s['metros']-total*s['meta']/100);s['rel']=max(0,(s['real']/s['meta']-1)*100)
ordered=sorted(sectors,key=lambda s:s['exceso'],reverse=True)
assert sum(s['metros'] for s in sectors)==50000
assert sum(s['exceso'] for s in sectors)==6200
story=[]
story += [p('PRELIMINAR  /  DATOS ILUSTRATIVOS','SmallReport'),p('Calidad industrial\nnoviembre 2026'.replace('\n','<br/>'),'ReportTitle'),p('Muestra para validar el formato del informe de cierre. Los valores de desempeño de estas dos páginas son ejemplos y no representan resultados de STC.'),p(f'Generado el {stamp} ART · Cierre previsto 30/11/2026 a las 14:00 ART.<br/>Última actualización de datos reales: no disponible. Fuente operativa pendiente de conexión.','SmallReport')]
story.append(table(['Revisado','Primera calidad','Segunda y retazo','Sectores excedidos'],[['1.000.000 m','95,00%<br/>Meta ≥95,50%','50.000 m<br/>45.000 + 5.000 m','3 de 5']], [125,125,125,124]))
story += [p('Cumplimiento por sector','SectionReport'),p('Ejemplo de lectura: los tres sectores excedidos acumulan 6.200 m por encima de sus límites individuales. La primera calidad queda 0,50 pp debajo del objetivo.','IntroReport')]
rows=[]
for s in ordered:
    state='Excede' if s['exceso']>0 else 'Cumple';color='#a12828' if s['exceso'] else '#246444'
    rows.append([s['nombre'],pct(s['meta']),pct(s['real']),('+' if s['pp']>0 else '')+num(s['pp'],2),pct(s['rel']),num(s['exceso']),f'<font color="{color}"><b>{state}</b></font>'])
story.append(table(['Sector','Meta máx.','Real','Desvío pp','Exceso relativo','Exceso m','Estado'],rows,[91,61,60,62,77,71,77]))
story += [Spacer(1,10),p('Base de esta muestra: segunda + retazo atribuibles a cada sector, divididos por el total revisado. Antes del cierre debe confirmarse el alcance de cada meta; el criterio documentado de Hilandería refiere específicamente a segunda calidad. La comparación de esta muestra es provisional.','SmallReport'),p('Interpretación del impacto','SectionReport'),p('Los 6.200 m de exceso sectorial no se compensan al evaluar cada sector. En el resultado global, Acabamiento aporta 1.200 m por debajo de su límite y General cumple exactamente: el exceso neto de planta resulta en 5.000 m.'),p('Comparación con octubre: pendiente de extracción de ambos meses con la misma clasificación. Los puntos por 100 m² se incorporarán como indicador complementario cuando se valide su base.','SmallReport')]
story.append(PageBreak())
story += [p('PRELIMINAR  /  DATOS ILUSTRATIVOS','SmallReport'),p('Desvíos y seguimiento','ReportTitle'),p('El detalle conecta cada incumplimiento con el defecto registrado y una acción de seguimiento. Los defectos y las acciones de esta página también son ilustrativos.')]
story.append(p('Principales defectos por metros degradados','SectionReport'))
chart=Drawing(499,145)
defects=[('Irregularidad de tejido',18000),('Variación de tono',12000),('Irregularidad de trama',1600),('Encogimiento',1000),('Manchas',900)]
for i,(label,value) in enumerate(defects):
    y=120-i*25
    chart.add(String(0,y+3,label,fontName='Helvetica',fontSize=9))
    chart.add(Rect(155,y,max(2,value/18000*225),15,fillColor=navy,strokeColor=None))
    chart.add(String(390,y+3,f'{num(value)} m',fontName='Helvetica',fontSize=9))
story.append(chart)
story.append(p('Los cinco defectos exhibidos suman 33.500 m, el 67% de la degradación ilustrativa. Otros defectos suman 16.500 m. El gráfico expresa metros; no representa cantidad de eventos ni puntos.','SmallReport'))
story.append(p('Acciones por sector','SectionReport'))
story.append(table(['Sector y hallazgo ilustrativo','Seguimiento propuesto','Responsable y plazo'],[
['Índigo · 2.800 m de exceso','Validar variación de tono por partida y receta; documentar contención.','Pendientes de asignación'],
['Tejeduría · 2.500 m de exceso','Abrir detalle por telar, artículo y turno; verificar las partidas de mayor impacto.','Pendientes de asignación'],
['Hilandería · 900 m de exceso','Verificar irregularidad de trama y trazabilidad del hilo. Confirmar alcance de la meta.','Pendientes de asignación'],
['Acabamiento · dentro de meta','Revisar encogimiento y sostener controles sobre las partidas afectadas.','Pendientes de asignación'],
['General · en el límite','Revisar manchas y clasificación para prevenir nueva degradación.','Pendientes de asignación']], [146,235,118]))
story += [Spacer(1,10),p('Las causas permanecen pendientes de investigación. Artículos, partidas, máquinas y turnos se incorporarán desde el detalle real; esta muestra no asigna responsabilidades operativas.','SmallReport'),p('Condiciones para emitir el cierre','SectionReport'),p('Incorporar la última carga de producción; conciliar primera, segunda, retazo y otras clasificaciones; verificar sectores sin asignar y duplicados por identificador válido; confirmar las metas aplicables. Conservar una copia de los datos y registrar la hora de extracción.','IntroReport'),p('Cálculo: desvío pp = real − meta; exceso relativo = máximo de 0 y (real / meta − 1) × 100; exceso m = máximo de 0 y metros sector − total revisado × meta / 100. Las sumas y estados se calculan sin redondear.','SmallReport')]

def footer(canvas,doc):
    canvas.saveState();canvas.setFont('Helvetica',8);canvas.setFillColor(gray)
    canvas.drawString(48,27,'STC  |  Validación de formato  |  No utilizar para decisiones de producción')
    canvas.drawRightString(547,27,f'{doc.page} / 2');canvas.restoreState()
pdf=OUT/'Preliminar_Calidad_Noviembre_2026.pdf'
doc=SimpleDocTemplate(str(pdf),pagesize=(595.28,841.89),rightMargin=48,leftMargin=48,topMargin=38,bottomMargin=44,title='Preliminar de calidad noviembre 2026 Datos ilustrativos',author='STC')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
(OUT/'ejemplo_calidad_nov26.json').write_text(json.dumps({'tipo':'DATOS ILUSTRATIVOS - NO REALES','generado_art':stamp,'total_revisado':total,'sectores':sectors},ensure_ascii=False,indent=2),encoding='utf-8')
print(pdf)
