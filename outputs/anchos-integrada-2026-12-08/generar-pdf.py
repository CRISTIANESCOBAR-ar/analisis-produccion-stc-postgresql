import json, re
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4, A3, landscape
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, Table, TableStyle
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[2]
DIR = Path(__file__).resolve().parent
OUT = ROOT / 'output/pdf/analisis-anchos-integrada-568422.pdf'
OUT.parent.mkdir(parents=True, exist_ok=True)
read = lambda f: json.loads((DIR / f).read_text(encoding='utf-8-sig'))
summary, tests, source = read('resumen.json'), read('testes.json'), read('datos.json')
input_text = re.search(r'const input = `(.+?)`\.split', (DIR/'armar-tabla.cjs').read_text(encoding='utf-8'), re.S).group(1)
sequence = [s.split('|') for s in input_text.splitlines()]
articles = {'STOMP II': ('YIC20950C5','561C',137), 'LAREDO A': ('YI310848G5','561',146), 'NUUK II': ('YIC20947P5','560',145)}
valid = [t for t in tests if t['dt_prod']=='08/12/2026' and t['maquina']=='165001' and t['artigo']]
bytest = {t['partida']:t for t in valid}
assert len(bytest)==21 and len(valid)==21
assert len(sequence)==23
for p,t in bytest.items():
    assert {r['ARTIGO'] for r in source['calidad'] if r['PARTIDA']==p}=={t['artigo']}
fmt = lambda x: str(x).replace('.', ',')
def width(p): return fmt(float(bytest[p]['larg_al'].replace(',','.'))).removesuffix(',0')
def reproc(p): return 'R' if (bytest[p].get('reprocesso') or '').strip().upper()=='R' else ''
navy=colors.HexColor('#18334B'); gray=colors.HexColor('#566575'); light=colors.HexColor('#EAF0F5'); red=colors.HexColor('#FBE4DF')
c=canvas.Canvas(str(OUT))
c.setTitle('Desvío de ancho - Integrada - Partida 568422')
c.setAuthor('STC - Análisis de producción')
page=0
def begin(size,title,kicker):
    global page,W,H,y
    page+=1; W,H=size; c.setPageSize(size)
    c.setFillColor(navy); c.rect(0,H-12,W,12,fill=1,stroke=0)
    c.setFont('Helvetica',9); c.setFillColor(gray); c.drawString(34,H-36,kicker)
    c.setFont('Helvetica-Bold',20); c.setFillColor(navy); c.drawString(34,H-65,title)
    y=H-86
def finish():
    c.setStrokeColor(colors.HexColor('#CFD8E0'));c.line(34,33,W-34,33)
    c.setFont('Helvetica',8);c.setFillColor(gray)
    c.drawString(34,21,'STC | Integrada 08/12/2026 | Elaborado 11/12/2026')
    c.drawRightString(W-34,21,str(page));c.showPage()
def para(text,size=10,after=9,bold=False):
    global y
    sty=ParagraphStyle('p',fontName='Helvetica-Bold' if bold else 'Helvetica',fontSize=size,leading=size*1.38,textColor=navy if bold else colors.HexColor('#273746'))
    p=Paragraph(text,sty);_,h=p.wrap(W-68,1000)
    if y-h<45: raise RuntimeError('Desborde de página en '+text[:45])
    p.drawOn(c,34,y-h); y-=h+after
def table(headers,rows,widths,size=8,highlights=()):
    global y
    sty=ParagraphStyle('cell',fontName='Helvetica',fontSize=size,leading=size*1.2)
    hs=ParagraphStyle('head',parent=sty,fontName='Helvetica-Bold',textColor=navy)
    data=[[Paragraph(escape(str(x)),hs) for x in headers]]+[[Paragraph(escape(str(x)),sty) for x in row] for row in rows]
    t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
    commands=[('BACKGROUND',(0,0),(-1,0),light),('VALIGN',(0,0),(-1,-1),'MIDDLE'),('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),('TOPPADDING',(0,0),(-1,-1),6),('BOTTOMPADDING',(0,0),(-1,-1),6),('LINEBELOW',(0,0),(-1,0),.7,colors.HexColor('#A5B8C8')),('LINEBELOW',(0,1),(-1,-1),.3,colors.HexColor('#D9E0E6'))]
    commands += [('BACKGROUND',(0,i),(-1,i),red) for i in highlights]
    t.setStyle(TableStyle(commands));tw,th=t.wrap(W-68,1000)
    if tw>W-68+.1 or y-th<45:raise RuntimeError(f'Tabla desborda {tw} {th} {y}')
    t.drawOn(c,34,y-th);y-=th+12

begin(A4,'Desvío de ancho en la partida 568422','ANÁLISIS DE PRODUCCIÓN Y CALIDAD')
para('Hipótesis: detección de pérdida de ancho y posible ajuste en Integrada',13,bold=True)
para('Es plausible que en Integrada se haya detectado la pérdida de ancho y se haya actuado sobre la máquina durante el procesamiento de la 568422. La diferencia entre los rollos se observa después en revisión. <b>No se interpreta como un cambio efectuado durante la revisión.</b>')
para('Evidencia principal',11,bold=True)
para('<b>10 de 14 rollos a 141 cm</b>, por debajo del mínimo de NUUK II de <b>142 cm</b>; los otros 4 rollos registran 143 cm. Los diez de 141 cm tienen el direccionamiento «LARGURA INFERIOR AO PADRAO»: <b>1.550 m</b>, equivalentes al 75,9 % de los 2.042 m registrados en revisión.')
para('<b>Mesa de test:</b> tb_testes registra <b>LARG_AL = 147 cm</b> para 568422 el 08/12 a las <b>20:35</b>, coincidente con el fin de partida de la secuencia suministrada. Es una medición por partida; no constituye una serie de ajustes ni identifica el rollo medido.')
focus=[]
for p in ['0568406','0568412','0568017','1568302','0568422','0568723','0568413']:
    s=summary['partidas'][p]
    focus.append([p.lstrip('0'),reproc(p),bytest[p]['nm_merc'],bytest[p]['hora_prod'],width(p),s['text'].replace('×','x'),s['min']])
table(['Partida','Reproc.','Artículo','Hora test','Ancho Mesa de Test cm','Revisión: rollos x cm','Mín. cm'],focus,[57,40,65,53,87,153,44],8,highlights=[4,5])
para('Cómo interpretar las dos mesas',11,bold=True)
para('Según el contexto operativo aportado, la mesa de test suele medir un ancho algo mayor que la mesa de revisión. Se comparan ambas lecturas sin aplicar un descuento fijo: las condiciones de medición son distintas y el test no está vinculado individualmente con cada etiqueta.')
para('En 568422 la diferencia numérica es de 6 cm respecto de los rollos a 141 cm y de 4 cm respecto de los de 143 cm. El test de 147 cm es compatible con una eventual corrección, pero por sí solo no demuestra la acción ni su momento.',9)
finish()

begin(landscape(A3),'Secuencia completa con anchos de test y revisión','INTEGRADA | 08/12/2026 | TODAS LAS MEDIDAS DE ANCHO EN CM')
para('Se conservan las 23 filas y las columnas originales. Se agregan LARG_AL de tb_testes, distribución de anchos por rollo en tb_calidad y mínimo de ficha. «10 x 141» significa diez etiquetas únicas a 141 cm.',10)
rows=[]
for ini,fin,turn,p,pd,name,mts,vel in sequence:
    art,col,w=articles[name]; k=p.zfill(7);s=summary['partidas'][k]
    rows.append(['08/12/26',ini,'08/12/26',fin,turn,p,reproc(k),pd,art,col,name,'167/96F BCO + 40D E:2.9 (STL) UNIFI',mts,vel,w,width(k),s['text'].replace('×','x'),s['min']])
headers=['Fecha Ini','Hora Ini','Fecha Fin','Hora Fin','Turno','Partida','Reproc.','PD','Artículo','Color','Nombre','Trama','Metros','Veloc','Ancho original','Ancho Mesa de Test cm','Revisión: rollos x ancho','Mínimo ficha']
widths=[45,34,45,34,38,51,40,24,75,34,57,180,44,35,44,85,154,44]
table(headers,rows,widths,8,highlights=[17,18])
para('<b>Reproc.:</b> R identifica las partidas de reproceso según REPROCESSO de tb_testes: 1568403 y 1568302. Las demás filas se dejan en blanco.',9)
para('<b>Partidas divididas:</b> en 568302 y 568722, test y revisión corresponden al total de la partida y se repiten en ambos PD; no se atribuyen los rollos a un turno. En 568112 se muestra PD 2, mientras las fuentes de test y revisión abarcan la partida completa.',9)
para('<b>Control del cruce:</b> 21 partidas con test completo del 08/12/2026, máquina 165001 y artículo/color coincidente con calidad. Para 568107 se usa LARG_AL = 138 cm, 08/12 a las 08:30; se excluye un registro adicional de 137 cm sin fecha ni artículo.',9)
para('<b>Lectura de la transición:</b> la 1568302 de reproceso ya presenta 142 cm en revisión, por debajo del mínimo de LAREDO A de 143 cm; su test es 143 cm. Luego 568422 presenta 141-143 cm en revisión y 147 cm en test. Las NUUK II posteriores quedan en 143-144 cm en revisión. El patrón orienta a revisar el tramo 568017 - 1568302 - 568422.',9)
finish()

begin(A4,'568422: detalle por hora de revisión','TRAZABILIDAD POR ETIQUETA | REVISIÓN DEL 09/12/2026')
para('Orden cronológico por <b>HORA</b> de tb_calidad. Los diez rollos revisados entre 07:20 y 08:13 miden 141 cm; los cuatro siguientes, entre 08:19 y 08:54, miden 143 cm. Esa evolución es compatible con una diferencia generada durante el acabado y observada posteriormente en revisión.',9)
case=sorted([r for r in summary['rollosDetalle'] if r['partida']=='0568422'],key=lambda r:r['hora'])
clock=lambda h:h[:2]+':'+h[2:]
details=[]
for r in case:
    hh=clock(r['hora'])
    if r['horaFin']!=r['hora']:hh+='-'+clock(r['horaFin'])
    details.append([hh,r['etiqueta'],r['pieza'][-3:],r['ancho'],r['metros'],'Ancho bajo' if r['direccion']=='LARGURA INFERIOR AO PADRAO' else '-'])
table(['HORA revisión','Etiqueta','SEQ','Ancho cm','Metros','Direccionamiento'],details,[83,78,40,66,56,136],8,highlights=list(range(1,11)))
para('Criterios y alcance',11,bold=True)
para('<b>Orden de revisión:</b> se utiliza HORA, con fecha DATA_REVISAO. La SEQ (últimos tres dígitos de PEÇA) se muestra como identificación. Según la aclaración operativa, puede variar por el paso por balanza y por cambios en la cinta hacia la embaladora. No se usa para ordenar. En etiquetas con varios registros se informa el intervalo primera-última HORA.',8.8)
para('<b>Conteo:</b> 282 registros de tb_calidad se agrupan en 253 etiquetas únicas de 21 partidas. Todos los registros de cada etiqueta coinciden en ancho. Los metros se suman por etiqueta; los registros de distintos defectos no se cuentan como rollos adicionales. Se preservan los prefijos de reproceso.',8.8)
para('<b>Fuentes:</b> secuencia de producción aportada por el usuario; PostgreSQL local, tb_calidad (LARGURA, HORA, DATA_REVISAO, ETIQUETA, PEÇA, METRAGEM y direccionamiento), tb_testes (LARG_AL, DT_PROD, HORA_PROD, máquina, partida y artículo) y tb_fichas. Consultas de solo lectura del 11/12/2026. Los mínimos corresponden a la ficha actualmente disponible; no se verificó su vigencia histórica.',8.8)
finish()
begin(A4,'Conclusión sobre el cambio de partida','TRANSICIÓN 1568302 (REPROCESO) - 568422')
para('<b>Conclusión sobre 1568302 - 568422:</b> el paso del reproceso LAREDO A 1568302 a NUUK II 568422 pudo contribuir al desvío si los ajustes de Integrada no se adecuaron a las condiciones del material entrante. La 1568302 ya registra 142 cm en revisión; luego la 568422 presenta diez rollos a 141 cm y cuatro a 143 cm. La proximidad temporal hace plausible la hipótesis, pero no demuestra causalidad: las NUUK II anteriores también muestran cierta pérdida respecto del ancho original informado.',10)
para('También es plausible que se haya detectado la pérdida durante el paso por Integrada y se haya corregido la máquina. El test de 147 cm de la 568422 a las 20:35 es compatible con esa posibilidad; al ser una medición puntual de otra mesa, no permite establecer cuándo ni cuánto se corrigió.',8.8)
para('<b>Para confirmarlo:</b> (1) registro horario de ajustes y valores reales de ancho de máquina, velocidad, tensiones/sobrealimentación, temperatura y humedad; (2) identificación del punto medido por el test de las 20:35 y vínculo entre metros/orden de entrada a Integrada y etiquetas revisadas; (3) anchos de entrada y salida, medidos con un criterio comparable, en ambas partidas y en NUUK II previas/posteriores; (4) registro del operador sobre detección y corrección. HORA ordena la revisión; la SEQ no reconstruye el paso por Integrada. Los metros de producción y revisión difieren.',8.8)
finish();c.save()
pdf=PdfReader(OUT)
assert len(pdf.pages)==4
text='\n'.join(p.extract_text() for p in pdf.pages)
for needle in ['147','LARG_AL','568422','141','HORA','1.550']:
    assert needle in text,needle
assert len(details)==14 and sum(r['metros'] for r in case if r['ancho']==141)==1550
print(json.dumps({'pdf':str(OUT),'paginas':len(pdf.pages),'filasSecuencia':len(rows),'testesValidos':len(valid),'rollosCaso':len(details),'bytes':OUT.stat().st_size},ensure_ascii=False))
