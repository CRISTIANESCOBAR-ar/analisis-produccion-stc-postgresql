from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
SOURCE=Path('D:/STC/Informe de octubre de 2026 — Desvíos de título Open End y efecto estimado en el balance de masa.docx')
OUT=Path('C:/stc-produccion-v2/outputs/Informe_octubre_2026_Open_End_revisado.docx')
src=Document(SOURCE)
doc=Document()
sec=doc.sections[0]
sec.page_width=src.sections[0].page_width;sec.page_height=src.sections[0].page_height
sec.top_margin=Cm(1.7);sec.bottom_margin=Cm(1.7);sec.left_margin=Cm(2);sec.right_margin=Cm(2)
sec.footer_distance=Cm(.7)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2']:
 st=doc.styles[name];st.font.name='Calibri';st.font.color.rgb=RGBColor(0,0,0)
 st._element.get_or_add_rPr().append(OxmlElement('w:rFonts'))
 st._element.rPr.rFonts.set(qn('w:ascii'),'Calibri');st._element.rPr.rFonts.set(qn('w:hAnsi'),'Calibri')
normal=doc.styles['Normal'];normal.font.size=Pt(11);normal.paragraph_format.space_after=Pt(6);normal.paragraph_format.line_spacing=1.08
for name,size in [('Title',21),('Subtitle',11),('Heading 1',12),('Heading 2',11)]:
 st=doc.styles[name];st.font.size=Pt(size);st.paragraph_format.space_after=Pt(5)
 if name.startswith('Heading'):st.font.bold=True;st.paragraph_format.space_before=Pt(11);st.paragraph_format.keep_with_next=True
# Short label and body statements stay connected without decorative callout boxes.
def para(text,bold=False,size=None):
 p=doc.add_paragraph();r=p.add_run(text);r.bold=bold
 if size:
  r.font.size=Pt(size)
  p.paragraph_format.space_before=Pt(3)
 return p
def kg(text):
 v=Decimal(text.replace('−','-').replace('.','').replace(',','.')).quantize(Decimal('1'),rounding=ROUND_HALF_UP)
 return ('−' if v<0 else '')+f'{abs(int(v)):,}'.replace(',','.')
def table(headers,rows,widths,total_rows=(),center_cols=(),font_size=10):
 t=doc.add_table(rows=1,cols=len(headers));t.autofit=False;t.alignment=WD_TABLE_ALIGNMENT.CENTER
 for col,width in zip(t.columns,widths):col.width=Cm(width)
 props=t._tbl.tblPr
 borders=OxmlElement('w:tblBorders')
 for edge in ['top','left','bottom','right','insideH','insideV']:
  e=OxmlElement('w:'+edge);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');borders.append(e)
 props.append(borders)
 margins=OxmlElement('w:tblCellMar')
 for side,value in [('top','75'),('bottom','75'),('left','90'),('right','90')]:
  e=OxmlElement('w:'+side);e.set(qn('w:w'),value);e.set(qn('w:type'),'dxa');margins.append(e)
 props.append(margins)
 for values in rows:
  cells=t.add_row().cells
  for c,value in zip(cells,values):c.text=str(value)
 for c,h in zip(t.rows[0].cells,headers):c.text=h
 repeat=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(repeat)
 for ri,row in enumerate(t.rows):
  cant=OxmlElement('w:cantSplit');row._tr.get_or_add_trPr().append(cant)
  for ci,c in enumerate(row.cells):
   c.width=Cm(widths[ci]);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'243B53' if ri==0 else 'E8EDF2' if ri in total_rows else 'F3F6F9' if ri%2==0 else 'FFFFFF');c._tc.get_or_add_tcPr().append(shade)
   for p in c.paragraphs:
    p.paragraph_format.space_before=Pt(0);p.paragraph_format.space_after=Pt(0);p.paragraph_format.line_spacing=1.05
    p.alignment=WD_ALIGN_PARAGRAPH.CENTER if ri==0 or ci in center_cols else WD_ALIGN_PARAGRAPH.LEFT if ci==0 or len(headers)==5 and ci==4 else WD_ALIGN_PARAGRAPH.RIGHT
    for r in p.runs:r.font.name='Calibri';r.font.size=Pt(font_size);r.font.bold=ri==0 or ri in total_rows;r.font.color.rgb=RGBColor.from_string('FFFFFF' if ri==0 else '000000')
 return t

doc.add_paragraph('Desvíos de título Open End',style='Title')
doc.add_paragraph('Octubre de 2026  |  Efecto estimado en el balance de masa',style='Subtitle')
doc.add_heading('Conclusión ejecutiva',level=1)
para('La comparación del título nominal de Open End con el medido en laboratorio estima una reducción de 4.374 kg en la producción informada, equivalente al 0,78 % del total.',True)
para('Al incorporar esta estimación al balance general, la diferencia pasa de −7.732 kg (−1,25 %) a −3.358 kg (−0,54 %). El ajuste explica potencialmente el 56,6 % de la diferencia original; el saldo sigue siendo un exceso aparente de salidas respecto del consumo calculado.')
para('Los kilos de Open End se calculan a partir de la longitud producida y del Ne nominal; no provienen de una pesada. El ajuste es una estimación basada en laboratorio y no sustituye la conciliación física del material en proceso.')
doc.add_heading('Efecto sobre el balance general',level=1)
balance=[[c.text for c in r.cells] for r in src.tables[1].rows]
brows=[]
for row in balance[1:]:brows.append([row[0]]+[kg(v) if '%' not in v else v for v in row[1:]])
brows[-2][0]='Diferencia de masa'
brows[-1][0]='Desvío sobre algodón consumido'
table(['Concepto','Original\nkg','Ajustado por título\nkg'],brows,[9,3.7,4.3],total_rows=(4,5))
para('Diferencia de masa = algodón consumido neto − hilo producido − residuo pesado.',size=9)
doc.add_heading('Resultado por título',level=1)
para('F identifica hilos de fantasía o Flame. La comparación mantiene separados los títulos normales y F.',size=10)
raw=[[c.text for c in r.cells] for r in src.tables[0].rows]
title_rows=[]
for r in raw[1:]:title_rows.append([r[0],kg(r[1]),kg(r[2]),r[3],kg(r[4]),r[5]])
table(['Ne\nnominal','Producción\nkg','Analizados\nkg','Desvío Ne¹\n%','Desvío\nkg','Desvío kg²\n%'],title_rows,[1.7,3.2,3.1,2.9,3.0,3.1],total_rows=(7,),center_cols=(0,),font_size=10)
para('¹ Desvío diario de Ne ponderado por los kilos con ensayo compatible. ² Diferencia estimada de kilos sobre toda la producción informada de cada título; los kilos sin ensayo quedan sin ajustar.',size=9)
para('Mayor desvío relativo: 9.5F (−1,37 %). Mayor diferencia absoluta: Ne 7 (−1.545 kg), seguido por Ne 10 (−1.256 kg).',size=10)
para('Los kg se muestran sin decimales. Los totales y porcentajes se calcularon antes de redondear; la suma de las filas visibles puede diferir del total por redondeo.',size=9)

doc.add_page_break()
doc.add_heading('Cobertura y exclusiones',level=1)
para('Se analizaron 553.849 kg, equivalentes al 98,50 % de la producción mensual. Quedaron sin ajuste 8.446 kg por falta de ensayo compatible. La ausencia de ensayo no se considera un desvío cero.')
ex=[[c.text for c in r.cells] for r in src.tables[2].rows]
exrows=[]
for r in ex[1:]:exrows.append(r[:3]+[kg(r[3])]+[r[4].replace('Sin ensayo de esa máquina en el día','Sin ensayo de la máquina en el día')])
table(['Fecha','Máquina','Ne sin ensayo\ncompatible','Excluidos\nkg','Situación'],exrows,[1.5,2.0,2.8,2.4,8.3],total_rows=(9,),center_cols=(0,1,2),font_size=10)
para('Los cambios de título o de normal a F no demuestran por sí solos un error de carga. Se requiere contar con ensayos de cada variante producida para completar la cobertura.',size=10)
doc.add_heading('Cómo se realizó el cálculo',level=1)
para('La asociación exige coincidencia de fecha, máquina, Ne nominal y condición normal o F. El ensayo se utiliza como referencia para toda la producción diaria compatible, sin limitar la asociación al turno en que se realizó.')
para('Se promedian las mediciones individuales válidas de cada ensayo y, cuando existen varios ensayos compatibles en el día, sus títulos medios. Para cada día, los kilos informados se multiplican por la relación entre el Ne nominal y el Ne de laboratorio. La diferencia frente a los kilos informados se suma para obtener el desvío mensual.')
para('No se aplica un único título promedio mensual a toda la producción ni se trasladan ensayos de otros días o títulos. Un desvío positivo en Ne indica hilo más fino; un desvío negativo en kg indica menos masa estimada que la informada.')
doc.add_heading('Tolerancia y límites del análisis',level=1)
para('Todos los promedios mensuales de Ne quedan dentro de la tolerancia ±1,5 %, inclusive. Esto no significa que todos los días hayan estado dentro de tolerancia: el promedio mensual puede ocultar desvíos diarios.')
para('No se ajustaron los inventarios de cintas en botes ni de mezcla en Blendomat porque actualmente no cuentan con pesajes reales suficientes. Tampoco se auditaron los pesos de entrada, residuos o taras. El saldo de −0,54 % no constituye una conciliación física completa de la masa del mes.')
# Pagination only; no decorative header or footer.
p=sec.footer.paragraphs[0];p.alignment=WD_ALIGN_PARAGRAPH.RIGHT
r=p.add_run('Página ');r.font.size=Pt(9)
f=OxmlElement('w:fldSimple');f.set(qn('w:instr'),'PAGE');p._p.append(f)
doc.core_properties.title='Desvíos de título Open End Octubre de 2026'
doc.core_properties.subject='Efecto estimado en el balance de masa'
doc.core_properties.author=src.core_properties.author or ''
doc.core_properties.keywords='Open End, Ne, octubre 2026, balance de masa'
for style in doc.styles:
 for border in list(style.element.iter(qn('w:pBdr'))):border.getparent().remove(border)
for border in list(doc.element.iter(qn('w:pBdr'))):border.getparent().remove(border)
doc.save(OUT)
print(OUT)


