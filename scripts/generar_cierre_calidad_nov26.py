from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from html import escape
import json
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.graphics.shapes import Drawing, Rect, String

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'outputs/cierre-calidad-nov26'
OUT=ROOT/'output/pdf';OUT.mkdir(parents=True,exist_ok=True)
d=json.loads((DATA/'analisis-cierre.json').read_text(encoding='utf8'))
raw=json.loads((DATA/'datos-cierre.json').read_text(encoding='utf8'))
a=d['meses']['11'];o=d['meses']['10'];sectors=sorted(a['sectores'],key=lambda s:s['exceso_m'],reverse=True)
bykey={s['key']:s for s in a['sectores']};old={s['key']:s for s in o['sectores']}
stamp=datetime.fromisoformat(d['extraccion'].replace('Z','+00:00')).astimezone(ZoneInfo('America/Argentina/Buenos_Aires')).strftime('%d/%m/%Y %H:%M:%S')
def num(v,dec=0):return f'{v:,.{dec}f}'.replace(',','X').replace('.',',').replace('X','.')
def pc(v):return num(v,2)+'%'
def signed(v,dec=2):return ('+' if v>0 else '')+num(v,dec)
navy=colors.HexColor('#17324d');gray=colors.HexColor('#586574')
styles=getSampleStyleSheet()
for name,size,leading,font,space,col in [('TitleReport',23,26,'Helvetica-Bold',10,colors.black),('BodyReport',10,14,'Helvetica',9,colors.black),('SmallReport',8,11,'Helvetica',8,gray),('SectionReport',12,15,'Helvetica-Bold',9,colors.black),('CellReport',8.2,11,'Helvetica',0,colors.black),('HeaderReport',8,10,'Helvetica-Bold',0,colors.white)]:
    styles.add(ParagraphStyle(name=name,fontName=font,fontSize=size,leading=leading,spaceAfter=space,textColor=col,spaceBefore=10 if name=='SectionReport' else 0))
def p(text,style='BodyReport'):return Paragraph(text.replace('−','-'),styles[style])
def table(headers,rows,widths,pad=8,rightcols=()):
    t=Table([[p(h,'HeaderReport') for h in headers]]+[[p(str(v),'CellReport') for v in row] for row in rows],colWidths=widths,repeatRows=1,hAlign='LEFT')
    st=[('BACKGROUND',(0,0),(-1,0),navy),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f2f5f8')]),('GRID',(0,0),(-1,-1),.45,colors.HexColor('#d9d9d9')),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),6),('RIGHTPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),pad),('BOTTOMPADDING',(0,0),(-1,-1),pad)]
    t.setStyle(TableStyle(st));return t
def section(text):return p(text,'SectionReport')
def page_title(kicker,title):return [p(kicker,'SmallReport'),p(title,'TitleReport')]
def sectorlabel(key):return bykey.get(key,{}).get('nombre',key)
excess=sum(s['exceso_m'] for s in sectors)
net=a['total']*.955-a['calidades']['PRIMEIRA']
points=a['puntos_primera']*100/a['area_primera_m2'];oldpoints=o['puntos_primera']*100/o['area_primera_m2']
story=page_title('STC  /  CIERRE DE CALIDAD  /  DATOS REALES','Calidad industrial<br/>noviembre 2026')
story += [p(f'La primera calidad cerró en <b>{pc(a["primera_pct"])}</b>, por debajo de la meta de 95,50%. <b>Hilandería y Acabamiento incumplen sus metas</b>; Índigo, Tejeduría y General cumplen.'),p(f'Período productivo 01/11 al 30/11/2026 · Cierre informado 30/11 a las 14:00 ART.<br/>Extracción de datos {stamp} ART. Base PostgreSQL local.','SmallReport')]
story.append(table(['Revisado','Primera calidad','Segunda y retazo','Sectores excedidos'],[[num(a['total'],2)+' m',pc(a['primera_pct'])+'<br/>'+signed(a['primera_pct']-95.5)+' pp vs. meta',num(a['calidades']['SEGUNDA']+a['calidades']['RETALHO'],2)+' m<br/>'+pc(100-a['primera_pct']),'2 de 5']],[125,125,125,124],10))
story += [section('Desempeño frente a la meta'),p('Los porcentajes sectoriales usan el total revisado de planta como denominador. El exceso se calcula contra el límite permitido para ese mismo volumen.','SmallReport')]
rows=[]
for s in sectors:
    color='#a12828' if s['exceso_m']>0 else '#246444'
    rows.append([s['nombre'],num(s['metros'],2),pc(s['meta']),pc(s['real']),signed(s['desvio_pp']),pc(s['exceso_rel']),num(s['exceso_m'],2),f'<font color="{color}"><b>{"Excede" if s["exceso_m"] else "Cumple"}</b></font>'])
story.append(table(['Sector','Metros','Meta máx.','Real','Desvío pp','Exceso relativo','Exceso m','Estado'],rows,[77,70,47,48,49,65,76,67],9))
story += [Spacer(1,9),p('Hilandería, Índigo, Tejeduría y Acabamiento: metros de segunda calidad. General: metros de retazo. En este cierre, no hay otras combinaciones sector y clasificación. Metas tomadas del resumen de calidad configurado en el sistema.','SmallReport'),section('Impacto y prioridad'),p(f'<b>Hilandería concentra {pc(bykey["FIACAO"]["exceso_m"]/excess*100)} del exceso sectorial</b>: {num(bykey["FIACAO"]["exceso_m"],2)} m. Acabamiento agrega {num(bykey["ACABMTO"]["exceso_m"],2)} m. El exceso conjunto de ambos sectores alcanza {num(excess,2)} m.'),p(f'El faltante global para lograr 95,50% de primera equivale a <b>{num(net,2)} m</b>. Es menor que el exceso sectorial porque los demás sectores se ubican por debajo de sus límites. Los cumplimientos no eliminan los desvíos individuales.'),section('Evolución respecto de octubre'),p(f'La primera calidad baja de {pc(o["primera_pct"])} a {pc(a["primera_pct"])}, una variación de <b>{signed(a["primera_pct"]-o["primera_pct"])} pp</b>. Los puntos por 100 m² de primera mejoran de {num(oldpoints,2)} a {num(points,2)}. Esta mejora en primera convive con un aumento de la degradación.','BodyReport')]
story.append(PageBreak())
story += page_title('ANÁLISIS POR SECTOR','Defectos y acciones')
story += [p('Los metros degradados se atribuyen al defecto registrado en tb_calidad. Los puntos de tb_defectos describen la carga de defectos de primera calidad y se analizan por separado.')]
story.append(section('Hallazgos y seguimiento propuesto'))
actions={
'FIACAO':('Trama irregular 221: 7.147 m; moaré 226: 3.997 m. Juntos representan el 97,75% de la segunda del sector.','Priorizar trazabilidad de hilo en esas partidas y contrastar ensayos y registros de proceso.'),
'ACABMTO':('Quebras 475: 1.491 m; furos o rasgos 463: 697 m; manchas de aceite 466: 461 m.','Investigar quebras y daños mecánicos. Revisar partida 0566417, con 625 m por furos o rasgos.'),
'INDIGO':('Cumple al 1,38%, con margen de 0,02 pp. Defectos 110 y 106 suman 6.672 m.','Revisar nuevos pases o correctivos e inicio de rolada. Seguir el margen reducido frente a la meta.'),
'TECELAGEM':('Cumple al 1,73%. Trama mole 340 aporta 4.810 m. El indicador aumenta 0,28 pp frente a octubre.','Revisar telares y partidas con trama mole, trama doblada y falta de hilo.'),
'GERAL':('Retazo: 1.358,59 m, equivalente a 0,13%. Baja desde 0,20% en octubre y pasa a cumplir.','Sostener seguimiento del retazo de revisión y Acabamiento.')}
story.append(table(['Sector','Hallazgo','Acción propuesta'],[[s['nombre'],*actions[s['key']]] for s in sectors],[77,219,203],9))
story += [Spacer(1,8),p('Acciones propuestas para asignación por los responsables de sector. Causas raíz y fechas compromiso pendientes de validación operativa. Los defectos registrados no bastan para confirmar su causa.','SmallReport'),section('Defectos en primera calidad')]
top=a['top_puntos'][:5]
story.append(table(['Código','Defecto','Puntos','Participación'],[[r['codigo'],escape(r['defecto']),num(r['puntos']),pc(r['participacion'])] for r in top],[49,279,80,91],6))
story += [Spacer(1,8),p(f'Total: <b>{num(a["puntos_primera"])} puntos</b> sobre {num(a["area_primera_m2"],2)} m² de primera, equivalentes a <b>{num(points,2)} puntos por 100 m²</b>. Ancho nominal de ficha técnica disponible para el 100% de los metros de primera. No se aplica una meta a este indicador porque no se identificó una meta configurada para él.','SmallReport')]
story.append(PageBreak())
story += page_title('ANEXO 1  /  METROS DEGRADADOS','Defectos y partidas')
story.append(p('Ranking de defectos por metros de segunda y retazo. Cada metro se contabiliza una vez en la clasificación de tb_calidad. Las descripciones conservan la denominación de la fuente.','SmallReport'))
story.append(section('Principales defectos por metros'))
story.append(table(['Sector','Código','Defecto','Metros','% degradado'],[[sectorlabel(r['sector']),r['codigo'],escape(r['defecto']),num(r['metros'],2),pc(r['metros']/(a['total']-a['calidades']['PRIMEIRA'])*100)] for r in a['top_degradacion'][:10]],[76,43,222,78,80],6))
topm=sum(r['metros'] for r in a['top_degradacion'][:10])
story += [Spacer(1,7),p(f'Estos diez defectos suman {num(topm,2)} m y explican el {pc(topm/(a["total"]-a["calidades"]["PRIMEIRA"])*100)} de la degradación. El resto suma {num(a["total"]-a["calidades"]["PRIMEIRA"]-topm,2)} m.','SmallReport'),section('Partidas y artículos de los sectores excedidos')]
parts=[r for r in a['partidas'] if r['sector'] in ('FIACAO','ACABMTO')][:9]
story.append(table(['Sector','Partida','Artículo','Código','Metros'],[[sectorlabel(r['sector']),r['partida'],r['articulo'],r['codigo'],num(r['metros'],2)] for r in parts],[89,89,165,61,95],6))
story += [Spacer(1,8),p('Cada fila corresponde a la combinación sector, partida, artículo y defecto. Una partida puede aparecer más de una vez si tiene varios defectos. El Excel de respaldo conserva el detalle completo.','SmallReport')]
story.append(PageBreak())
story += page_title('ANEXO 2  /  COMPARACIÓN Y BASE DE CÁLCULO','Evolución y controles')
story.append(section('Comparación con octubre'))
story.append(table(['Indicador','Octubre','Noviembre','Variación'],[
['Revisado m',num(o['total'],2),num(a['total'],2),num(a['total']-o['total'],2)+' m'],
['Primera calidad',pc(o['primera_pct']),pc(a['primera_pct']),signed(a['primera_pct']-o['primera_pct'])+' pp'],
*[[s['nombre'],pc(old[s['key']]['real']),pc(s['real']),signed(s['real']-old[s['key']]['real'])+' pp'] for s in a['sectores']],
['Puntos por 100 m² de primera',num(oldpoints,2),num(points,2),signed(points-oldpoints)+' pts/100 m²']],[187,102,102,108],7))
story += [section('Controles sobre el cierre'),p(f'Se analizaron <b>{num(a["registros_calidad"])} filas de tb_calidad</b> y <b>{num(a["registros_defectos"])} filas de tb_defectos</b> de noviembre. Las fechas registradas van del 02/11 al 30/11/2026. No se imputó producción a días sin registros.'),p(f'Primera {num(a["calidades"]["PRIMEIRA"],2)} m + segunda {num(a["calidades"]["SEGUNDA"],2)} m + retazo {num(a["calidades"]["RETALHO"],2)} m = <b>{num(a["total"],2)} m revisados</b>. Los sectores concilian con ese total; no hay metros sin sector ni contradicciones entre sector y clasificación.'),p('No se encontraron filas completas idénticas en tb_calidad de octubre o noviembre. Las etiquetas repetidas se conservaron, dado que no constituyen por sí solas un identificador único de segmento. En tb_defectos se conservaron las filas de origen; sin identificador de evento, no se eliminaron coincidencias de código y puntos.','SmallReport'),section('Definiciones y fuentes'),p('<b>Porcentaje sectorial</b> = metros atribuidos al sector / metros totales revisados × 100. <b>Desvío pp</b> = porcentaje real − meta. <b>Exceso relativo</b> = máximo de cero y (real / meta − 1) × 100. <b>Exceso m</b> = máximo de cero y metros del sector − total revisado × meta / 100. Los estados usan valores sin redondear.','SmallReport'),p('<b>Primera calidad</b> = metros PRIMEIRA / total revisado. <b>Puntos por 100 m²</b> = suma PONTOS con QUALIDADE = 1 × 100 / superficie de primera. Superficie = suma de metros PRIMEIRA × ancho nominal de ficha en cm / 100. No se sumaron filas de tb_defectos a los metros degradados.','SmallReport'),p('<b>Fuentes</b>: tb_calidad, EMP = STC, fecha DAT_PROD; tb_defectos, FILIAL = 05, fecha DATA_PROD; tb_fichas para ancho nominal. Meses productivos completos de octubre y noviembre 2026. Metas: resumen de Calidad por sectores del sistema, 95,50% de primera y límites sectoriales 0,15%; 1,40%; 2,50%; 0,30%; 0,15%. Mapeo de puntos por sector según catálogo del sistema.','SmallReport'),p(f'Cierre de calidad informado por el usuario. La extracción se realizó en una única transacción de solo lectura y se conservó una copia de respaldo. Hora de extracción {stamp} ART.','SmallReport')]

def footer(c,doc):
    c.saveState();c.setFont('Helvetica',8);c.setFillColor(gray)
    c.drawString(48,25,'STC  /  Calidad industrial  /  Noviembre 2026')
    c.drawRightString(547,25,f'{doc.page} / 4');c.restoreState()
pdf=OUT/'Informe_Cierre_Calidad_Noviembre_2026.pdf'
doc=SimpleDocTemplate(str(pdf),pagesize=(595.28,841.89),leftMargin=48,rightMargin=48,topMargin=36,bottomMargin=43,title='Informe de cierre de calidad noviembre 2026',author='STC')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
print(pdf)
