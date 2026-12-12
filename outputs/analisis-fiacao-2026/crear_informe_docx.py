from pathlib import Path
import json,math
from PIL import Image,ImageDraw,ImageFont
from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

R=Path(__file__).parent; OUT=R/'Informe_Calidad_Hilanderia_2026.docx'
def read(n):return json.loads((R/n).read_text(encoding='utf-8'))
A=read('resumen.json');B=read('detalle.json');E=read('docx_evidencia.json');G=read('grafico_trama9_datos.json');FIFO=read('fifo_resultado_10pct.json')
def n(v,d=2):
    if v is None:return '—'
    return f'{v:,.{d}f}'.replace(',','@').replace('.',',').replace('@','.')
FONT=Path('C:/Windows/Fonts/segoeui.ttf'); BOLD=Path('C:/Windows/Fonts/segoeuib.ttf')
def font(s,b=False):return ImageFont.truetype(str(BOLD if b else FONT),s)
COL=['#3568A8','#C0802C','#9255A5','#2E8B79','#458EBC'];keys=list(G['labels']);colors=dict(zip(keys,COL))
def text(draw,xy,s,size=26,fill='#202020',anchor=None,b=False):draw.text(xy,str(s),font=font(size,b),fill=fill,anchor=anchor)

def make_annual():
    im=Image.new('RGB',(1400,490),'white');d=ImageDraw.Draw(im);L,RR,T,BB=95,45,35,80;W=1400-L-RR;H=490-T-BB
    X=lambda i:L+W*i/10;Y=lambda v:T+H-H*v/8
    for v in [0,2,4,6,8]:d.line((L,Y(v),1400-RR,Y(v)),fill='#DDE2E8',width=2);text(d,(L-15,Y(v)),str(v)+'%',24,anchor='rm')
    for i,r in enumerate(A['monthly']):text(d,(X(i),490-BB+16),['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov'][i],24,anchor='mt')
    for field,color in [('pct','#777777'),('trama9','#3568A8')]:
        pts=[(X(i),Y(r['trama9']['pct'] if field=='trama9' else r['pct'])) for i,r in enumerate(A['monthly'])]
        d.line(pts,fill=color,width=5)
        for x,y in pts:d.ellipse((x-6,y-6,x+6,y+6),fill=color)
    text(d,(X(10)-20,Y(A['monthly'][-1]['trama9']['pct'])+10),'7,93%',26,anchor='rt',b=True)
    text(d,(110,478),'Trama 9/1',24,fill='#3568A8',anchor='ls');text(d,(400,478),'FIAÇÃO sobre revisión total de planta',24,fill='#666666',anchor='ls')
    im.save(R/'docx_evolucion.png')

def make_fifo():
    im=Image.new('RGB',(1400,650),'white');d=ImageDraw.Draw(im);L,RR,T,BB=95,100,132,65;W=1400-L-RR;H=650-T-BB;cell=W/len(G['daily']);keys=list(G['labels']);spans=[]
    X=lambda i:L+(i+.5)*cell;YE=lambda v:T+H-H*v/100;YR=lambda v:T+H-H*v/8
    for i,r in enumerate(G['daily']):
        off=0
        for k,kg in r['parts'].items():
            f=kg/r['kg'];start=i+off;end=start+f
            if spans and spans[-1]['k']==k:spans[-1]['end']=end
            else:spans.append(dict(k=k,start=start,end=end))
            d.rectangle((L+start*cell,T-18,L+end*cell,T-9),fill=colors[k]);off+=f
        if len(r['parts'])>1:
            x=L+i*cell;d.rectangle((x,T,x+cell,T+H),fill='#EEEEEE')
            for yy in range(T,T+H,12):d.line((x,yy,x+cell,min(T+H,yy+cell)),fill='#B0B0B0',width=1)
    for i,s in enumerate(spans):
        cx=L+(s['start']+s['end'])*cell/2;y=14 if i%2==0 else 62
        text(d,(cx,y),'Lote '+s['k'].split('|')[0],25,anchor='mt',b=True);text(d,(cx,y+28),'OE '+s['k'].split('|')[1][-2:],24,anchor='mt');d.line((cx,y+55,cx,T-24),fill='#BDBDBD',width=1)
    for q in range(5):
        y=YE(q*25);d.line((L,y,1400-RR,y),fill='#DDE2E8',width=2);text(d,(L-15,y),q*25,24,anchor='rm');text(d,(1400-RR+15,y),q*2,24,anchor='lm')
    text(d,(5,T-5),'Efic. %',23,anchor='lb');text(d,(1395,T-5),'Rot./100 mil',23,anchor='rb')
    for i,r in enumerate(G['daily']):
        if r['efficiency'] is None:continue
        bw=cell*.72;off=0
        for k,kg in r['parts'].items():
            f=kg/r['kg'];d.rectangle((X(i)-bw/2+off*bw,YE(r['efficiency']),X(i)-bw/2+(off+f)*bw,T+H),fill=colors[k]);off+=f
    seg=[]
    for i,r in enumerate(G['daily']):
        if r['rate'] is None:
            if len(seg)>1:d.line(seg,fill='#202020',width=4)
            seg=[]
        else:seg.append((X(i),YR(r['rate'])))
    if len(seg)>1:d.line(seg,fill='#202020',width=4)
    for i,r in enumerate(G['daily']):
        if r['rate'] is not None:x,y=X(i),YR(r['rate']);d.ellipse((x-4,y-4,x+4,y+4),fill='#202020')
        if i%7==0 and len(G['daily'])-1-i>=4 or i==len(G['daily'])-1:text(d,(X(i),650-BB+13),r['d'][8:10]+'/'+r['d'][5:7],23,anchor='mt')
    im.save(R/'docx_fifo.png')

doc=Document();sec=doc.sections[0];sec.page_width=Cm(21);sec.page_height=Cm(29.7);sec.top_margin=Cm(1.6);sec.bottom_margin=Cm(1.5);sec.left_margin=Cm(1.7);sec.right_margin=Cm(1.7)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2']:
    s=doc.styles[name];s.font.name='Calibri';s.font.color.rgb=RGBColor(0,0,0)
doc.styles['Normal'].font.size=Pt(10.5);doc.styles['Normal'].paragraph_format.line_spacing=1.1;doc.styles['Normal'].paragraph_format.space_after=Pt(6)
for border in doc.styles.element.xpath('.//w:pBdr'):
    border.getparent().remove(border)
for name,size in [('Title',22),('Heading 1',15),('Heading 2',12)]:
    s=doc.styles[name];s.font.size=Pt(size);s.paragraph_format.space_before=Pt(10);s.paragraph_format.space_after=Pt(7);s.paragraph_format.keep_with_next=True
doc.core_properties.title='Aumento de segunda calidad de Hilandería y trazabilidad de trama 9 en 2026';doc.core_properties.author='Análisis de producción STC'
footer=sec.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
r=footer.add_run('Hilandería | 20 noviembre 2026 | ');r.font.size=Pt(8)
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
def p(s,b=False):
    z=doc.add_paragraph();rr=z.add_run(s);rr.bold=b;return z
def h(s):return doc.add_heading(s,1)
def page():doc.add_page_break()
def table(headers,rows,widths=None,size=9):
    t=doc.add_table(rows=1,cols=len(headers));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
    widths=widths or [17.6/len(headers)]*len(headers)
    for row in [headers]+rows:
        cells=t.rows[0].cells if row is headers else t.add_row().cells
        for i,(cell,value) in enumerate(zip(cells,row)):
            cell.width=Cm(widths[i]);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            pr=cell._tc.get_or_add_tcPr();borders=OxmlElement('w:tcBorders')
            for edge in ['top','left','bottom','right']:
                el=OxmlElement('w:'+edge);el.set(qn('w:val'),'single');el.set(qn('w:sz'),'4');el.set(qn('w:color'),'D9D9D9');borders.append(el)
            pr.append(borders);mar=OxmlElement('w:tcMar')
            for edge in ['top','left','bottom','right']:
                el=OxmlElement('w:'+edge);el.set(qn('w:w'),'75');el.set(qn('w:type'),'dxa');mar.append(el)
            pr.append(mar)
            if row is headers:
                fill=OxmlElement('w:shd');fill.set(qn('w:fill'),'DCE8F2');pr.append(fill)
            par=cell.paragraphs[0];par.paragraph_format.space_after=Pt(0);par.paragraph_format.line_spacing=1.05;par.alignment=WD_ALIGN_PARAGRAPH.LEFT if i==0 else WD_ALIGN_PARAGRAPH.CENTER
            run=par.add_run(str(value));run.font.size=Pt(size);run.bold=row is headers
        trpr=cells[0]._tc.getparent().get_or_add_trPr();cant=OxmlElement('w:cantSplit');trpr.append(cant)
        if row is headers:rep=OxmlElement('w:tblHeader');trpr.append(rep)
    for col,w in zip(t.columns,widths):col.width=Cm(w)
    doc.add_paragraph().paragraph_format.space_after=Pt(1)
    return t
def picture(name,width=17.6):doc.add_picture(str(R/name),width=Cm(width))
def caption(s):z=p(s);z.paragraph_format.space_after=Pt(5);[setattr(r.font,'size',Pt(9)) for r in z.runs]

make_annual();make_fifo()
doc.add_paragraph('Aumento de segunda calidad de Hilandería en 2026',style='Title')
p('Trama 9 como foco de investigación y orientación para corregir',True)
p('Corte al 20 de noviembre de 2026. Destinatarios: Hilandería, Tejeduría y Calidad.')
p('La segunda calidad atribuida a FIAÇÃO aumenta durante 2026 y se acelera en noviembre. En telas con trama 9/1 alcanza 8.815 m, equivalentes al 7,93% de su revisión, frente a 2,21% en octubre. Trama irregular y moaré explican el 99,72% de ese volumen.')
p('El lote 141 de OE 08 es el primer candidato para investigar el material tejido al inicio de noviembre. La asociación combina stock inicial, producción y consumo FIFO con 10% adicional. Es una atribución estimada: la base no identifica directamente el lote de trama suministrado a cada telar.')
picture('docx_evolucion.png')
caption('Figura 1. Segunda FIAÇÃO sobre revisión de planta y sobre revisión de telas con trama 9/1. Enero comienza el 15/01 y noviembre está abierto al día 20.')
table(['Noviembre en trama 9/1','Metros de segunda','Participación'],[['221 Trama irregular pedazo','4.960','56,27%'],['226 Moaré','3.830','43,45%'],['223 Neps','25','0,28%']],[9.5,4,4.1],10)
p('Para corregir, priorizar la irregularidad y la periodicidad del hilado del 141; verificar la mezcla y la preparación que lo alimentaron. Los desvíos del 142 también requieren acción, pero no deben trasladarse retrospectivamente a telas fabricadas antes de su consumo estimado.')

page();h('Evolución desde enero y alcance del salto')
table(['Mes','Segunda FIAÇÃO planta m','FIAÇÃO planta %','Segunda FIAÇÃO en 9/1 m','FIAÇÃO en 9/1 %','Pts por 100 m² en 9/1'],[[r['mes'][5:],n(r['segunda_fiacao'],0),n(r['pct']),n(r['trama9']['segunda_fiacao'],0),n(r['trama9']['pct']),n(next(x['pts100_9'] for x in B['points'] if x['mes']==r['mes']))] for r in A['monthly']],[1,3.3,2.8,3.8,3,3.7],9.5)
p('En el período disponible, FIAÇÃO acumula 42.265 m de segunda sobre 10.743.095 m revisados de planta, un 0,39%. Las telas con trama 9/1 explican 20.171 m de esa segunda. La tasa 9/1 de noviembre multiplica por 3,58 la de octubre y por 5,42 la de agosto a octubre agrupados.')
table(['Artículo en noviembre','m revisados','m segunda FIAÇÃO','Tasa'],[['CAPRI AI310906V5560','78.649','5.346','6,80%'],['WARDEN BLACK BLUE AI311001G5549','32.444','3.469','10,69%']],[8.3,3,3.5,2.8],10)
p('La tasa FIAÇÃO de planta en noviembre es 1,56%, frente a la meta interna documentada de 0,15%. La meta usa toda la revisión de planta como denominador; no se aplica directamente al subconjunto 9/1.')
p('Los puntos sobre primera calidad suben más gradualmente que los metros de segunda. En 9/1 pasan de 1,72 pts/100 m² en agosto a 2,45 en noviembre. Son universos distintos: los rollos degradados no participan del indicador de puntos de primera. En noviembre, 1.894 puntos corresponden a 221 y 388 a 226; otros 1.676 son 205, código que no demuestra por sí solo un origen en trama.')
p('Método. Segunda = QUALIDADE SEGUNDA y GRP_DEF FIACAO en tb_calidad; porcentaje sobre todos los metros revisados del universo indicado. Puntos = códigos de FIAÇÃO en tb_defectos, calidad 1, filial 05; área de primera con ancho de ficha técnica y respaldo de ancho de revisión. Los totales mensuales de metros y puntos fueron conciliados por SQL independiente.')

page();h('Consumo FIFO y desempeño entre lotes')
p('Base inicial al 01/10 antes de movimientos: 11.536 kg del 135 y 6.502 kg del 140, ambos de OE 08. Consumo diario = metros crudos por consumo de ficha, incrementado 10%. Producción disponible al día siguiente. Balance al corte: 18.038 + 64.083 − 67.499 = 14.622 kg de stock teórico; sin faltantes en la simulación.')
picture('docx_fifo.png')
caption('Figura 2. Barras: eficiencia, eje izquierdo. Línea y puntos: roturas por 100.000 pasadas, eje derecho. Rayado: transición FIFO estimada el 07/10, 09/10, 08/11 y 12/11. Sin actividad 9/1 el 20/11.')
table(['Origen estimado','Días sin transición','Roturas por 100 mil','Eficiencia %'],[[G['labels'][r['key']],r['desde'][8:]+'/'+r['desde'][5:7]+' a '+r['hasta'][8:]+'/'+r['hasta'][5:7],n(r['rate']),n(r['eff'])] for r in E['cohorts']],[5,4.6,4,4],9.5)
p(f"La comparación del 141 frente al 142, restringida a los mismos artículos y telares con al menos un millón de pasadas en ambos períodos, baja de {n(E['comparison']['before'])} a {n(E['comparison']['after'])} roturas por 100.000 pasadas: {n(-E['comparison']['change_pct'],1)}% de mejora en {E['comparison']['pairs']} pares. Es una asociación temporal; no controla ajustes mecánicos u operativos simultáneos.")
p('Ventanas de tejido de los 8.815 m degradados en noviembre: 3.491 m compatibles solo con 141/OE 08, 5.245 m con intervalos que cruzan transiciones y 79 m compatibles solo con 142/OE 08. Esta distribución depende de FIFO y de las fechas de inicio y fin de tejido; no equivale a identificación física del cono.')

page();h('Fibra y señales registradas en las Open End')
table(['Lote de hilatura','SF %','UI %','STR g/tex','UHML mm','ELG %'],[[r['lote'],n(r['SF']),n(r['UI']),n(r['STR']),n(r['UHML']),n(r['ELG'])] for r in B['fibers'] if r['lote'] in ['135','140','141','142','143']],[3.8,2.5,2.5,3.2,3,2.6],10)
p('HVI ponderado por kg de consumos MIST, agrupados por LOTE_FIAC. El 141, frente al 135, aumenta SF de 10,12% a 11,82% y baja UI de 80,97% a 79,80%, STR de 30,55 a 27,95 g/tex y elongación de fibra de 7,87% a 7,21%. La mezcla 254 del 141 alcanza SF 12,59% y UI 79,22%; es una carga a revisar, no una alimentación específica del rotor ya comprobada.')
p('Los criterios internos documentados son SF ≤11%, UI ≥80% y STR ≥28 g/tex. El 141 se aparta de esas referencias. La cobertura es 100% del peso incluido en los lotes mostrados; los promedios representan varias cargas y títulos, no ensayos individuales de todos los fardos. Se debe confirmar la carga efectivamente usada para el 9/1.')
table(['OE y lote 9/1','kg producidos','NAT suma','MO suma','Máx NAT por registro','Máx MO por registro'],[[r['k'].split('|')[1][-2:]+' / '+str(int(r['k'].split('|')[2])),n(r['kg'],0),n(r['cortes'],0),n(r['mo'],0),n(r['max_cortes'],0),n(r['max_mo'],0)] for r in B['oe9'] if r['k'].startswith(('2026-09|050408|0000000135','2026-10|050408|0000000141','2026-10|050410|0000000142','2026-11|050408|0000000142'))],[3,3.4,2.2,2.2,3.4,3.4],9.5)
p('OE 08/141 suma 5.035 en NAT y 512 en MO; el máximo MO es 42 el 14/10. OE 08/142 llega a MO 81 el 11/11 y 66 el 12/11. Se trata de picos observados: falta validar si cada campo es conteo, acumulado o tasa y comparar sus ajustes entre máquinas. NAT y los canales no se suman como si fueran eventos independientes.')
p('Estas señales justifican inspeccionar periodicidad, alimentación, rotores, toberas, disgregadores y aspiración. El lote 140 también presenta HVI desfavorable y su única jornada FIFO sin transición tiene menos roturas que el 141. Por eso, el promedio HVI no basta para explicar la diferencia entre lotes; hay que contrastar la carga efectiva y las condiciones de hilatura.')
p('Continuidad. El 143, registrado desde el 17/11, presenta SF 12,36%, UI 79,03% y STR 26,91 g/tex. Requiere revisión antes de su asignación a 9/1. No se lo utiliza para explicar telas fabricadas antes de su disponibilidad.')

page();h('Uster y Tensorapid con valores atípicos')
assays=[]
for machine,lot in [('9','133'),('8','135'),('8','140'),('8','141'),('10','142'),('8','142')]:
    us=[r for r in B['uagg'] if str(int(r['k'].split('|')[1]))==machine and r['k'].split('|')[2]=='HD-'+lot+'-26']
    ts=[r for r in B['tagg'] if r['k'].split('|')[1].replace('OR','').lstrip('0')==machine and r['k'].split('|')[2].replace('--','-')=='HD-'+lot+'-26']
    def mean(a,k):return sum(r[k]*r['ensayos'] for r in a)/sum(r['ensayos'] for r in a) if a else None
    assays.append(dict(label=machine+' / '+lot,un=sum(r['ensayos'] for r in us),tn=sum(r['ensayos'] for r in ts),ne=mean(us,'titulo'),cvm=mean(us,'cvm'),thick=mean(us,'grue50'),neps=mean(us,'neps140'),ten=mean(ts,'tenacidad'),elong=mean(ts,'elongacion'),work=mean(ts,'trabajo')))
table(['OE y lote','Ensayos Uster','Ne real','CVm %','Gruesos +50/km','Neps +140/km'],[[r['label'],r['un'],n(r['ne'],3),n(r['cvm']),n(r['thick']),n(r['neps'],1)] for r in assays],[2.8,2.7,2.5,2.5,3.5,3.6],9.5)
p('El 141 de OE 08 aumenta gruesos +50 de 1,60 a 3,25/km y neps +140 de 251,8 a 413,9/km respecto del 135. El CVm medio permanece entre 10,92% y 11,44% en estos grupos; no descarta defectos localizados o periódicos. Los ensayos FLAME y otros títulos fueron excluidos.')
table(['OE y lote','Ensayos Tensorapid','Tenacidad cN/tex','Elongación %','Trabajo registrado'],[[r['label'],r['tn'],n(r['ten']),n(r['elong']),n(r['work'])] for r in assays],[3,3.6,3.8,3.4,3.8],9.5)
p('OE 10/142 presenta menor respuesta mecánica que OE 08/141, pero su consumo estimado es posterior al pico inicial. Los promedios de Tensorapid por posición no son todas las roturas individuales del instrumento; no permiten inferir la cola de fallas. Se comparan ensayos con longitud 500 mm y velocidad 5.000 mm/min en los grupos recientes. La unidad de trabajo requiere confirmación en origen.')
p('Atípico localizado. Uster 06926, OE 08/142, 11/11: Ne medio 9,629, un +6,99% respecto del nominal 9; las diez posiciones 62 a 80 registran 9,44 a 9,79. La posición 72 tiene CVm 12,06%, 19 gruesos +50/km y 1.079 neps +140/km. El Tensorapid asociado 003214 registra elongación media 7,882%.')
p('En 60 medias de ensayos Uster de 9/1 liso del año, el límite descriptivo Q3 + 1,5×IQR del título es Ne 9,154. Lo superan 06089, 06680, 06911 y 06926; este último es el mayor. Es una regla para priorizar revisión, no una tolerancia de liberación. Verificar muestra, calibración y título gravimétrico antes de atribuir el desvío al ajuste de la máquina.')

page();h('Orientación de corrección y validación')
table(['Orden','Verificación propuesta','Evidencia para orientar'],[['1','Reconstruir entregas y remanentes del 141/OE 08 en las partidas 0565822 y 0566302.','Pico inicial de noviembre y 3.491 m con ventanas compatibles solo con ese origen bajo FIFO.'],['2','Inspeccionar la alimentación y los elementos de hilatura del 141; revisar espectrogramas y ajustes del canal MO.','5.035 NAT, MO hasta 42 y aumento de gruesos y neps frente al 135.'],['3','Revisar las cargas del 141, incluida la mezcla 254, y su preparación.','SF 11,82% del lote y 12,59% en la carga 254; UI inferior a 80%.'],['4','Repetir título en posiciones 62 a 80 y verificar físicamente la posición 72 de OE 08/142.','Uster 06926, Ne 9,629 y defecto localizado de gruesos y neps.'],['5','Comparar conos trazados antes y después en el mismo artículo y telar.','La mejora estimada del 142 no identifica por sí sola el mecanismo corregido.']],[1.4,8.6,7.6],9.5)
p('En paralelo, revisar CAPRI en el telar 035057: noviembre registra 15,68 roturas por 100.000 pasadas, frente a 8,92 en octubre para el mismo artículo y telar. El 05/11 el conjunto 9/1 llega a 7,08 roturas por 100.000 pasadas y eficiencia 78,18%. Comprobar inserción, frenos, acumuladores y recorrido antes de adjudicar toda la variación al hilo.')
p('La validación debe conservar lote, máquina, fecha de hilatura y, cuando exista, lado o posición. Evaluar por separado roturas por 100.000 pasadas, eficiencia ponderada y defectos 221/226 en revisión. Documentar cambios de mezcla y de parámetros para distinguir sus efectos.')
h('Alcance de la atribución')
p('La evidencia permite priorizar el lote 141 de OE 08 para el episodio inicial de noviembre. HVI, Uster y los registros OE aportan señales concurrentes; ninguno demuestra aisladamente la causa raíz. La mayor parte de los metros degradados cruza ventanas de transición. La confirmación requiere consumo físico o inventario posterior y una prueba controlada. Conos remanentes en telares y salidas no registradas pueden desplazar la estimación FIFO.')
h('Fuentes y criterios de revisión')
p('Fuentes de planta: tb_calidad y tb_defectos; tb_produccion para artículo, telar, fechas, pasadas y paradas; tb_produccion_oe para hilatura; tb_uster_par/tbl y tb_tensorapid_par/tbl para ensayos; vw_calidad_fibra_efectiva para HVI; tb_fichas para consumo y ancho. Stock inicial: imagen del 01/10 aportada por el usuario y confirmada antes de movimientos. Los alias 008/OR08 y guiones duplicados de lotes se armonizaron sin unir lotes diferentes.')
p('Cobertura: revisión y ensayos hasta 20/11; producción OE hasta 19/11; fibra hasta 18/11. Roturas = paradas de trama ×100 / pasadas en miles, omitiendo bases sin contador válido. Eficiencia = pasadas reales / teóricas ×100. Comparaciones ajustadas: mismo artículo y telar, ponderación común por el mínimo de pasadas. Las cifras iniciales sin 10% adicional se sustituyen aquí por el supuesto acordado; la comparación ajustada actual omite contadores de roturas faltantes.')
doc.save(OUT)
print(str(OUT))
