from pathlib import Path
from collections import defaultdict, Counter
from datetime import datetime
from decimal import Decimal
import json, html
from functools import lru_cache
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.pagesizes import A4

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'outputs/rollos-cortos-noviembre-2026'
data=json.loads((OUT/'fuente.json').read_text(encoding='utf8'))
@lru_cache(maxsize=None)
def date(s):
    try:
        d=datetime.strptime(s[:10],'%Y-%m-%d' if s[4]=='-' else '%d/%m/%Y').strftime('%Y-%m-%d')
        return d if '2000-01-01'<=d<=data['extraido'][:10] else None
    except:return None
def number(s):
    s=str(s).strip()
    if ',' in s:s=s.replace('.','').replace(',','.')
    return Decimal(s)
def stamp(r):
    d=date(r['fecha_revision']);h=r['hora'].strip().zfill(4)
    if d and len(h)==4 and h.isdigit() and int(h[:2])<24 and int(h[2:])<60:return d+' '+h[:2]+':'+h[2:]
    return None
groups=defaultdict(list)
for r in data['rows']:groups[(r['partida'],r['pieza'],r['etiqueta'],r['articulo'])].append(r)
rolls=[]
for key,rows in groups.items():
    dates=sorted(set(date(r['fecha']) for r in rows if date(r['fecha'])))
    reviewers=sorted(set(r['revisor'].strip() or 'Sin revisor' for r in rows))
    qualities=sorted(set(r['calidad'].strip() for r in rows))
    ts=[stamp(r) for r in rows]
    rolls.append(dict(partida=key[0],pieza=key[1],etiqueta=key[2],articulo=key[3],fecha=dates[-1] if dates else '',fechas=dates,revisor=' / '.join(reviewers),calidad=' / '.join(qualities),metros=float(sum((number(r['metros']) for r in rows),Decimal(0))),tramos=len(rows),instante=max((t for t in ts if t),default=None),tiempo_completo=all(ts),varios_revisores=len(reviewers)>1,varias_fechas=len(dates)>1))
month=[r for r in rolls if any(d.startswith('2026-11-') for d in r['fechas'])]
first=[r for r in month if r['calidad']=='PRIMEIRA' and r['metros']>0]
short=[r for r in first if r['metros']<50]
bypart=defaultdict(list)
for r in rolls:bypart[r['partida']].append(r)
for r in short:
    p=bypart[r['partida']];known=[x for x in p if x['instante']]
    later=[x for x in known if r['instante'] and x['instante']>r['instante']]
    ties=[x for x in known if x['instante']==r['instante']]
    if not r['tiempo_completo'] or any(not x['tiempo_completo'] for x in p):status='Horario incompleto'
    elif later:status='Tiene rollos posteriores'
    elif len(ties)>1:status='Empate en último horario'
    else:status='Último observado (provisional)'
    r['estado']=status
    r['siguiente']=min((x['instante'] for x in later),default='')
    same=[x for x in p if x['revisor']==r['revisor'] and x['instante']]
    r['ultimo_del_revisor']=not any(x['instante']>r['instante'] for x in same) if r['instante'] else None
reviewers=[]
for name in sorted(set(r['revisor'] for r in first)):
    p=[r for r in first if r['revisor']==name];s=[r for r in short if r['revisor']==name]
    reviewers.append(dict(revisor=name,rollos=len(p),metros=sum(r['metros'] for r in p),cortos=len(s),metros_cortos=sum(r['metros'] for r in s),tasa=100*len(s)/len(p),ultimos=sum(r['estado']=='Último observado (provisional)' for r in s),partidas=len(set(r['partida'] for r in s))))
reviewers.sort(key=lambda r:(-r['cortos'],-r['tasa']))
rawnov=[r for r in data['rows'] if (date(r['fecha']) or '').startswith('2026-11-')]
rawfirst=[r for r in rawnov if r['calidad']=='PRIMEIRA']
summary=dict(extraido=data['extraido'],rollos_primera=len(first),metros_primera=sum(r['metros'] for r in first),cortos=len(short),metros_cortos=sum(r['metros'] for r in short),tasa=100*len(short)/len(first),partidas=len(set(r['partida'] for r in short)),estados=dict(Counter(r['estado'] for r in short)),revisores=reviewers,filas_noviembre=len(rawnov),filas_primera=len(rawfirst),tramos_cortos=sum(number(r['metros'])<50 for r in rawfirst),diferencias_fecha=sum(date(r['fecha'])!=date(r['fecha_revision']) for r in rawnov),varias_fechas=sum(r['varias_fechas'] for r in month),varios_revisores=sum(r['varios_revisores'] for r in month),calidades_mixtas=sum(' / ' in r['calidad'] for r in month),fecha_max=max(date(r['fecha']) or '' for r in data['rows']),revision_max=max(date(r['fecha_revision']) or '' for r in data['rows']))
assert abs(summary['metros_primera']-float(sum((number(r['metros']) for r in rawfirst),Decimal(0))))<.001
assert sum(r['cortos'] for r in reviewers)==len(short)
assert len({(r['partida'],r['pieza'],r['etiqueta'],r['articulo']) for r in short})==len(short)
(OUT/'analisis.json').write_text(json.dumps(dict(resumen=summary,detalle=short),ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=False,indent=2))
def fmt(v,n=0):return f'{v:,.{n}f}'.replace(',','X').replace('.',',').replace('X','.')
def esc(s):return html.escape(str(s))
status=summary['estados'];last=[r for r in short if r['estado']=='Último observado (provisional)']
notes=[
 'Período: 01/11/2026 al 30/11/2026 por DAT_PROD. Empresa STC. Primera calidad = QUALIDADE PRIMEIRA. Umbral: 0 < metros del rollo < 50; exactamente 50 m cumple.',
 'Se identifica cada rollo por PARTIDA + PEÇA + ETIQUETA + ARTIGO y se suman todos sus tramos METRAGEM. Se conservan los registros de origen: filas parecidas pueden representar tramos diferentes. No se usa el número de pieza ni el orden de embalado como cronología.',
 'Orden temporal: DATA_REVISAO + HORA (HHMM), tomando el máximo de los tramos del rollo. Se comparan todos los rollos de la partida, de cualquier calidad y revisor, en todo el histórico extraído, incluidos los posteriores a noviembre. REVISOR FINAL atribuye el rollo al responsable registrado.',
 'Último observado es una señal provisional: no acredita que la partida esté cerrada ni confirma que HORA refleje siempre el orden físico de revisión. Empates y horarios incompletos quedan separados. No se reconstruye el orden entre mesas a partir de la secuencia de embalado.',
 f"Se detectaron {sum(not date(r['fecha_revision']) for r in rawnov)} filas de noviembre con fecha de revisión inválida o futura (incluido el año 3026). Se conservan sus metros y se marca la cronología de su partida como incompleta, sin corregir el año por suposición.",
 f"Hay {fmt(summary['diferencias_fecha'])} filas de noviembre con fecha de producción distinta de fecha de revisión. El período usa producción para mantener la conciliación mensual; la secuencia usa revisión. Última fecha de producción disponible: {summary['fecha_max']}; última fecha de revisión: {summary['revision_max']}.",
 f"Control: {fmt(summary['filas_primera'])} filas de primera se consolidan en {fmt(len(first))} rollos. Filtrar filas menores a 50 m daría {fmt(summary['tramos_cortos'])} tramos, que no equivalen a rollos cortos. Los totales por revisor concilian con el detalle y con los metros de primera de origen.",
 f"No se detectaron en noviembre rollos con varias calidades ({summary['calidades_mixtas']}), varios revisores ({summary['varios_revisores']}) ni varias fechas de producción ({summary['varias_fechas']}). El informe mide una incidencia registrada; no demuestra que todos los cortes fueran evitables ni que impliquen pérdida económica definitiva."
]
headline=f"{fmt(len(short))} rollos de primera menores a 50 m, por {fmt(summary['metros_cortos'],2)} m: {fmt(summary['tasa'],2)}% de los rollos de primera."
headers=['Revisor','Rollos 1ª','Metros 1ª','<50 m','Metros <50','% rollos','Últ. obs.']
table=[[r['revisor'],fmt(r['rollos']),fmt(r['metros'],2),fmt(r['cortos']),fmt(r['metros_cortos'],2),fmt(r['tasa'],2)+'%',fmt(r['ultimos'])] for r in reviewers]
table.append(['TOTAL',fmt(len(first)),fmt(summary['metros_primera'],2),fmt(len(short)),fmt(summary['metros_cortos'],2),fmt(summary['tasa'],2)+'%',fmt(len(last))])
detail_headers=['Revisor','Fecha prod.','Fecha y HORA revisión','Partida','Pieza','Etiqueta','Artículo','Metros','Tramos','Estado','Siguiente rollo observado']
detail=[[r['revisor'],r['fecha'],r['instante'],r['partida'],r['pieza'],r['etiqueta'],r['articulo'],fmt(r['metros'],2),r['tramos'],r['estado'],r['siguiente']] for r in sorted(short,key=lambda r:(r['revisor'],r['instante'] or ''))]
def htmltable(head,rows):return '<table><thead><tr>'+''.join('<th>'+esc(h)+'</th>' for h in head)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+esc(c)+'</td>' for c in row)+'</tr>' for row in rows)+'</tbody></table>'
page='''<!doctype html><html lang="es"><meta charset="utf-8"><title>Rollos de primera menores a 50 m · Noviembre 2026</title><style>body{font:15px/1.5 Segoe UI,Arial;margin:0;background:#f3f6f8;color:#23394c}main{max-width:1450px;margin:auto;padding:32px}h1{font-size:31px}h2{margin-top:30px}.lead{font-size:21px}.note{background:#fff1ce;padding:15px;border-left:4px solid #ba841b}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;background:white;margin:14px 0;font-size:13px}td,th{padding:8px 10px;text-align:right;border-bottom:1px solid #dde5eb;white-space:nowrap}td:first-child,th:first-child{text-align:left}th{background:#203e54;color:white;position:sticky;top:0}tr:nth-child(even){background:#eef3f6}input,select{font:inherit;padding:9px;margin:0 10px 8px 0}li{margin-bottom:8px}@media print{input,select{display:none}main{padding:0}th{position:static}.scroll{overflow:visible}}</style><main>'''
page+='<p>STC · Control de longitud mínima · Noviembre 2026</p><h1>Rollos de primera menores a 50 metros</h1><p class="lead">'+headline+'</p>'
page+=f"<p>Se revisaron <b>{fmt(summary['metros_primera'],2)} m de primera</b> en <b>{fmt(len(first))} rollos</b>. Los rollos cortos afectan a <b>{summary['partidas']} partidas</b>.</p>"
page+='<h2>Resultado por revisor</h2><div class="scroll">'+htmltable(headers,table)+'</div><p>Últ. obs. = último rollo observado de la partida por fecha de revisión y HORA; identificación provisional.</p>'
page+='<h2>Relación con el cierre de partida</h2>'+htmltable(['Situación','Rollos'],[[k,v] for k,v in status.items()])
page+='<p class="note">La condición de menos de 50 m está comprobada en los registros consolidados. La condición de último rollo requiere validar el cierre de la partida y el significado operativo de HORA.</p>'
page+='<h2>Acción operativa</h2><p>Antes del corte final, revisar el metraje pendiente y ajustar el reparto entre los últimos rollos para que ninguno de primera quede por debajo de 50 m, cuando las condiciones del tejido lo permitan. Priorizar las partidas marcadas como último observado y revisar los casos con producción posterior para distinguir remanentes de otros cortes.</p>'
page+='<h2>Criterios y controles</h2><ul>'+''.join('<li>'+esc(n)+'</li>' for n in notes)+'</ul>'
page+='<h2>Detalle completo de rollos cortos</h2><input id="search" placeholder="Buscar revisor, partida o etiqueta"><select id="state"><option value="">Todas las situaciones</option>'+''.join('<option>'+esc(k)+'</option>' for k in status)+'</select><p id="count"></p><div class="scroll" id="detail">'+htmltable(detail_headers,detail)+'</div>'
page+='''<script>const q=document.querySelector('#search'),s=document.querySelector('#state'),rows=[...document.querySelectorAll('#detail tbody tr')];function filter(){let n=0;for(const r of rows){const ok=r.textContent.toLowerCase().includes(q.value.toLowerCase())&&(!s.value||r.cells[9].textContent===s.value);r.hidden=!ok;if(ok)n++}document.querySelector('#count').textContent=n+' rollos visibles'}q.oninput=s.onchange=filter;filter()</script>'''
page+='<p>Extracción: '+esc(data['extraido'])+' · Fuente: PostgreSQL local, tb_calidad, EMP=STC.</p></main></html>'
(OUT/'Informe_rollos_primera_noviembre_2026.html').write_text(page,encoding='utf8')

PDF=ROOT/'output/pdf/Informe_rollos_primera_noviembre_2026.pdf';PDF.parent.mkdir(parents=True,exist_ok=True)
styles=getSampleStyleSheet();styles['Normal'].fontSize=9;styles['Normal'].leading=13;styles['Heading1'].textColor=colors.HexColor('#203e54');styles['Heading2'].textColor=colors.HexColor('#203e54')
story=[]
def p(t,style='Normal'):story.append(Paragraph(esc(t),styles[style]));story.append(Spacer(1,8))
def tab(head,body,widths):
    t=Table([[Paragraph(esc(c),styles['Normal']) for c in head]]+body,colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e0e9ef')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f0f4f7')]),('FONTNAME',(0,0),(-1,0),'Helvetica-Bold'),('FONTSIZE',(0,1),(-1,-1),8),('ALIGN',(1,1),(-1,-1),'RIGHT'),('VALIGN',(0,0),(-1,-1),'TOP'),('BOTTOMPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),7),('LINEBELOW',(0,0),(-1,0),.7,colors.HexColor('#203e54'))]))
    story.append(t);story.append(Spacer(1,12))
p('STC | Noviembre 2026');p('Rollos de primera menores a 50 metros','Title');p(headline,'Heading2')
p(f"Base: {fmt(len(first))} rollos y {fmt(summary['metros_primera'],2)} m de primera. Se detectaron rollos cortos en {summary['partidas']} partidas.")
p('Resultado por revisor','Heading2');tab(headers,table,[106,54,82,44,73,60,56])
p('Últ. obs.: último rollo observado de toda la partida según fecha de revisión y HORA. Es provisional; no confirma el cierre.')
p('Prioridad de seguimiento','Heading2')
for r in reviewers[:3]:p(f"{r['revisor']}: {r['cortos']} rollos cortos, {fmt(r['metros_cortos'],2)} m; incidencia {fmt(r['tasa'],2)}% sobre sus rollos de primera.")
story.append(PageBreak());p('Cierre de partida y acción operativa','Title')
tab(['Situación del rollo corto','Cantidad'],[[k,str(v)] for k,v in status.items()],[425,110])
p('La longitud inferior a 50 m está comprobada. La clasificación como último rollo es provisional: la ausencia de un registro posterior no acredita que una partida haya finalizado.')
p('Control antes de finalizar','Heading2');p('Revisar los metros pendientes antes del corte final y ajustar el reparto entre los últimos rollos para que ninguno de primera quede por debajo de 50 m, cuando las condiciones del tejido lo permitan. Si el remanente es inevitable, registrar el motivo para distinguirlo de una oportunidad de mejora.')
p('Casos para revisar primero','Heading2')
examples=sorted(last,key=lambda r:r['metros'])[:12]
tab(['Revisor','Partida','Etiqueta','Revisión / HORA','Metros'],[[r['revisor'],r['partida'],r['etiqueta'],r['instante'],fmt(r['metros'],2)] for r in examples],[114,77,85,180,49])
p('Se muestran hasta 12 candidatos de menor longitud. El archivo HTML adjunto incluye todos los rollos cortos y permite filtrar por revisor, partida, etiqueta y situación.')
story.append(PageBreak());p('Criterios, alcance y controles','Title')
for i,n in enumerate(notes,1):p(str(i)+'. '+n)
p('Fuente: PostgreSQL local, tb_calidad, EMP=STC. Extracción: '+data['extraido'])
p('Los resultados describen los datos registrados. Antes de atribuir un problema de cierre a una persona, validar HORA con la mesa de revisión, el cierre de la partida y las razones del corte.')
def footer(canvas,doc):
    canvas.setFont('Helvetica',8);canvas.setFillColor(colors.HexColor('#667785'));canvas.drawString(30,24,'STC | Control de longitud mínima | Noviembre 2026');canvas.drawRightString(A4[0]-30,24,str(doc.page))
SimpleDocTemplate(str(PDF),pagesize=A4,rightMargin=30,leftMargin=30,topMargin=30,bottomMargin=42).build(story,onFirstPage=footer,onLaterPages=footer)
print(str(PDF))
