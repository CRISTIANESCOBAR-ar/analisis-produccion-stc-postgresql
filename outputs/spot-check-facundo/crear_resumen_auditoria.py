from pathlib import Path
import json, csv
from collections import Counter
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'outputs/spot-check-facundo/resumen-auditoria'
OUT.mkdir(exist_ok=True)
source=json.loads((ROOT/'outputs/spot-check-facundo/source.json').read_text(encoding='utf-8-sig'))
catalog={str(int(r['COD'])):r['DESCRICAO'] for r in csv.DictReader((ROOT/'docs/catalogo-defectos.txt').open(encoding='utf-8-sig'),delimiter='\t')}
raw=[[(382,4),(205,1)],[(312,4),(328,4)],[(333,4),(205,1)],[(382,4),(382,4),(382,4),(340,4),(340,4),(340,1),(382,4)],[],[(340,1),(340,1),(340,4)],[(333,4),(340,4)],[(205,1),(221,1),(333,4)],[(340,1),(340,1),(387,4)],[(340,4),(387,1),(340,1),(340,1)],[(382,4),(221,1),(340,4),(340,1),(340,1),(221,4)],[(340,1),(382,4),(312,4)],[(312,4),(205,1),(205,1)],[(387,4),(340,1)],[(340,1)],[(382,4)],[(340,1),(328,4),(328,4)],[(330,4)]]
added=[[(312,4),(333,4)],[(312,4)],[(386,4),(321,2),(312,1)],[(382,4),(221,2)],[(328,4),(205,1)],[],[(312,3),(313,4),(333,4),(312,2)],[],[(386,4)],[(221,2),(386,4),(221,2)],[(312,4)],[(221,2)],[(205,1)],[(221,2),(309,4),(313,4),(221,2)],[(387,4),(221,2),(221,2),(313,4)],[(333,4),(205,1),(311,4),(205,1),(221,4)],[(333,4),(221,2)],[]]
quality={r['PEÇA'][-3:]:r for r in source['quality']}
snapshot=Counter((r['PECA'],int(r['COD_DEF']),int(r['PONTOS'])) for r in source['defects'] if int(r['COD_DEF']))
assert snapshot==Counter((f'{i:03}',c,p) for i,rs in enumerate(raw,1) for c,p in rs)
records=[]
for i,(rs,ads) in enumerate(zip(raw,added),1):
    q=quality[f'{i:03}']; m=float(q['METRAGEM'].replace(',','.')); w=float(q['LARGURA'].replace(',','.'))
    records.append(dict(piece=f'{i:03}',label=q['ETIQUETA'],meters=m,width_cm=w,area=m*w/100,initial=rs,added=ads))
assert sum(map(len,raw))==48 and sum(map(len,added))==36
assert sum(p for rs in raw for c,p in rs)==129 and sum(p for rs in added for c,p in rs)==106
assert sum(r['meters'] for r in records)==1962
(OUT/'datos-auditoria.json').write_text(json.dumps({'partida':'0565506','dimension_source':'outputs/spot-check-facundo/source.json','dimensions_assumed_unchanged':True,'pieces':records},ensure_ascii=False,indent=2),encoding='utf-8')

d=Document(); sec=d.sections[0]; sec.page_width=Cm(21);sec.page_height=Cm(29.7)
sec.top_margin=Cm(1.5);sec.bottom_margin=Cm(1.5);sec.left_margin=Cm(1.5);sec.right_margin=Cm(1.5)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2','Heading 3']:
    st=d.styles[name];st.font.name='Calibri';st.font.color.rgb=RGBColor(0,0,0)
    st.paragraph_format.space_after=Pt(5)
d.styles['Normal'].font.size=Pt(10)
d.styles['Normal'].paragraph_format.line_spacing=1.05
d.styles['Title'].font.size=Pt(22)
d.styles['Heading 1'].font.size=Pt(16)
d.styles['Heading 2'].font.size=Pt(12)
for element in d.styles.element.iter():
    for child in list(element):
        if child.tag==qn('w:pBdr'):element.remove(child)
footer=sec.footer.paragraphs[0];footer.alignment=2
r=footer.add_run('Auditoría Facundo  |  Partida 0565506  |  ');r.font.size=Pt(8)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)

def fmt(n,places=2):return f'{n:,.{places}f}'.replace(',','X').replace('.',',').replace('X','.')
def para(text='',bold=False,size=None):
    p=d.add_paragraph();r=p.add_run(text);r.bold=bold
    if size:r.font.size=Pt(size)
    return p
def table(headers,rows,widths,highlight=None):
    t=d.add_table(rows=1,cols=len(headers));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
    for c,w in zip(t.columns,widths):c.width=Cm(w)
    for c,text in zip(t.rows[0].cells,headers):c.text=text
    rep=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(rep)
    for row in rows:
        cells=t.add_row().cells
        for c,text in zip(cells,row):c.text=str(text)
    for ri,row in enumerate(t.rows):
        trpr=row._tr.get_or_add_trPr();trpr.append(OxmlElement('w:cantSplit'))
        for ci,c in enumerate(row.cells):
            c.width=Cm(widths[ci]);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
            pr=c._tc.get_or_add_tcPr()
            borders=OxmlElement('w:tcBorders')
            for edge in ['top','left','bottom','right']:
                e=OxmlElement('w:'+edge);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');borders.append(e)
            pr.append(borders)
            margins=OxmlElement('w:tcMar')
            for edge in ['top','bottom','left','right']:
                e=OxmlElement('w:'+edge);e.set(qn('w:w'),'55');e.set(qn('w:type'),'dxa');margins.append(e)
            pr.append(margins)
            fill='DCE6F1' if ri==0 else ('F3F5F7' if ri%2==0 else 'FFFFFF')
            if highlight and ri and highlight(ri-1,ci):fill='FFF2CC'
            sh=OxmlElement('w:shd');sh.set(qn('w:fill'),fill);pr.append(sh)
            for p in c.paragraphs:
                if widths[ci]<=5:p.alignment=1
                p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=1
                for run in p.runs:run.font.size=Pt(9);run.bold=ri==0
    return t

d.add_paragraph('Auditoría Spot Check de Facundo','Title')
para('Partida 0565506  |  ICON IV  |  Artículo AF311006E5561  |  Producción 02/11/2026',size=10)
para('Daniel confirmó los 48 defectos iniciales y agregó 36 omisiones. La penalización pasó de 129 a 235 puntos. Los agregados del auditor se resaltan en amarillo.',size=10)
for idx,r in enumerate(records):
    if idx and idx%3==0:d.add_page_break()
    i=r['piece'];rs=r['initial'];ads=r['added'];final=rs+ads
    d.add_paragraph(f'Pieza {i}',style='Heading 2')
    para(f"Etiqueta {r['label']}  |  {fmt(r['meters'],0)} m  |  Ancho {fmt(r['width_cm'],0)} cm",size=9)
    rows=[]
    for j in range(max(len(rs),len(final))):
        left=(f'{rs[j][0]:03}  {catalog[str(rs[j][0])]}',str(rs[j][1])) if j<len(rs) else ('—','—')
        if not rs and j==0:left=('000  Sin defectos registrados','0')
        right=(f'{final[j][0]:03}  {catalog[str(final[j][0])]}',str(final[j][1]))
        rows.append([*left,*right])
    if not final:rows=[['Sin defectos','0','Sin defectos','0']]
    table(['Facundo inicial','Pts','Daniel confirmado y agregado','Pts'],rows,[7.9,1.1,7.9,1.1],lambda j,c:j>=len(rs) and c>=2)
    p0=sum(p for c,p in rs);p1=sum(p for c,p in final)
    para(f'Pts/100 m²   Antes {fmt(p0*100/r["area"])}   |   Después {fmt(p1*100/r["area"])}   |   Δ +{fmt((p1-p0)*100/r["area"])}',bold=True,size=10)
    para(f'Puntos {p0} → {p1}  |  Agregados {len(ads)} defectos y {p1-p0} puntos'+('  |  Sin omisiones observadas' if not ads else ''),size=9)

d.add_page_break();d.add_paragraph('Resumen general',style='Heading 1')
area=sum(r['area'] for r in records)
para('La principal desviación observada es la omisión de defectos. Daniel confirmó las penalizaciones originales y añadió hallazgos en 15 de las 18 piezas. La pieza 005 pasó de cero defectos registrados a dos defectos y cinco puntos.')
table(['Indicador','Facundo','Auditoría Daniel'],[
['Defectos registrados',48,84],['Puntos acumulados',129,235],['Pts/100 m² globales',fmt(12900/area),fmt(23500/area)],['Superficie común',f'{fmt(area)} m²',f'{fmt(area)} m²']], [8,5,5])
para('Omisiones: 36 de 84 defectos (42,9 %) y 106 de 235 puntos (45,1 %). Facundo captó el 57,1 % de las ocurrencias y el 54,9 % de la penalización final. El aumento de puntos sobre el registro inicial fue del 82,2 %.')
para('Las piezas 016, 007, 014 y 015 concentran 51 de los 106 puntos agregados (48,1 %). Las piezas 006, 008 y 018 no tuvieron agregados.')
d.add_paragraph('Defectos que requieren refuerzo',style='Heading 2')
initial_count=Counter(c for rs in raw for c,p in rs);add_count=Counter(c for rs in added for c,p in rs);add_points=Counter()
for rs in added:
    for c,p in rs:add_points[c]+=p
rank=sorted(add_count,key=lambda c:(-add_points[c],-add_count[c],c))
rows=[]
for c in rank:
    a=initial_count[c];b=add_count[c]
    rows.append([f'{c}  {catalog[str(c)]}',a,b,a+b,add_points[c],fmt(100*b/(a+b),1)+' %'])
table(['Código y defecto','Inicial','Omitidos','Total final','Pts omitidos','Omisión'],rows,[8.1,1.5,1.6,1.8,2.4,2.6])
para('Omisión por código = ocurrencias agregadas / ocurrencias finales de ese código. Cada repetición cuenta como un defecto diferente.',size=9)

d.add_page_break();d.add_paragraph('Interpretación y acciones',style='Heading 1')
para('La mayor prioridad es TRAMA IRREGULAR (PEDACO), código 221: 10 omisiones y 22 puntos, con una omisión del 76,9 %. Le sigue FIO MOLE TECELAGEM, código 312: seis omisiones y 18 puntos, equivalentes al 66,7 % de sus ocurrencias finales. Juntos explican 16 de las 36 omisiones (44,4 %) y 40 de los 106 puntos faltantes (37,7 %). PARADA DE TEAR (333) añade cuatro omisiones y 16 puntos, con una omisión del 57,1 %, y constituye el tercer foco por puntos faltantes.')
para('TRAMA DUPLA (386) y FIO QUEBRADO (313) aportan tres omisiones y 12 puntos cada uno. Facundo no registró ninguno de esos códigos en esta muestra. Esto justifica revisar su reconocimiento y registro, sin atribuir todavía una dificultad permanente al inspector.')
para('TRAMA MOLE (340), pese a su frecuencia, no tuvo agregados: las 19 ocurrencias originales fueron confirmadas. El contraste orienta el refuerzo hacia los tipos de defecto con mayor omisión.')
para('Se recomienda una calibración práctica con ejemplos físicos de los códigos 221, 312, 333, 386 y 313; acordar identificación y puntuación; y repetir la auditoría con piezas seleccionadas mediante un criterio documentado y condiciones comparables. Una nueva evaluación ciega permitirá comprobar la mejora de detección.')
d.add_paragraph('Base de cálculo y alcance',style='Heading 2')
para('Pts/100 m² = puntos × 10.000 / (metros × ancho en cm). Las dimensiones históricas son 169 cm de ancho, 110 m para las piezas 001 a 016, 96 m para la 017 y 106 m para la 018. El total es 1.962 m y 3.315,78 m². Se utilizan las mismas dimensiones antes y después porque Daniel no informó desvíos; no se interpreta como una verificación dimensional independiente.')
para('El indicador global se calcula dividiendo los puntos totales por la superficie total y multiplicando por 100; no es el promedio simple de los indicadores por pieza. No se establece cambio de calidad comercial sin aplicar los umbrales internos correspondientes.')
para('La referencia histórica es la inspección inicial de Facundo, conservada por separado del estado posterior al cambio de SEC. El usuario confirmó que Daniel recibió los defectos precargados, los verificó y añadió manualmente los faltantes. Por ello, Daniel constituye la referencia operativa de esta auditoría, pero la comparación no fue ciega. Los resultados describen estas 18 piezas y no se extrapolan automáticamente al desempeño general de Facundo.')
para('Las tablas conservan todas las ocurrencias, incluidas las repeticiones de código, en el orden de las listas aportadas. La posición de una fila no representa su ubicación física en el tejido. El registro 000 de la pieza 005 expresa ausencia inicial de defectos y no se cuenta como ocurrencia.')
d.add_paragraph('Referencias del método',style='Heading 2')
para('ASTM D5430. Standard Test Methods for Visually Inspecting and Grading Fabrics. Marco para inspección visual y uso consistente de criterios de puntuación. https://store.astm.org/standards/d5430',size=9)
para('Minitab. What is an attribute agreement analysis. Distingue concordancia entre evaluadores y comparación con una referencia. Esta auditoría es una comparación operativa y no un estudio completo de repetibilidad y reproducibilidad. https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/measurement-system-analysis/supporting-topics/attribute-agreement-analysis/what-is-an-attribute-agreement-analysis-also-called-attribute-gage-r-r-study/',size=9)
d.core_properties.title='Auditoría Spot Check de Facundo'
d.core_properties.subject='Partida 0565506'
d.core_properties.author=''
path=OUT/'Resumen_Auditoria_Facundo_0565506.docx';d.save(path)
print(path)
print(json.dumps({'area':area,'before':12900/area,'after':23500/area,'code_ranking':rows},ensure_ascii=False))
