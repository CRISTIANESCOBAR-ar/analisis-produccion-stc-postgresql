from pathlib import Path
from docx import Document
from docx.shared import Cm, Pt, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH

out=Path('C:/stc-produccion-v2/outputs/orden_trabajo_warden_20261117')
doc=Document()
s=doc.sections[0]
s.page_width=Cm(21); s.page_height=Cm(29.7)
s.top_margin=Cm(1.7); s.bottom_margin=Cm(1.7); s.left_margin=Cm(1.8); s.right_margin=Cm(1.8)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2']:
 st=doc.styles[name]; st.font.name='Arial'; st.font.color.rgb=RGBColor(0,0,0)
 st.paragraph_format.space_after=Pt(6)
doc.styles['Normal'].font.size=Pt(10.5)
doc.styles['Normal'].paragraph_format.line_spacing=1.07
doc.styles['Title'].font.size=Pt(20)
doc.styles['Title'].paragraph_format.space_after=Pt(8)
for name in ['Heading 1','Heading 2']:
 doc.styles[name].font.size=Pt(12)
 doc.styles[name].font.bold=True
 doc.styles[name].paragraph_format.space_before=Pt(10)
 doc.styles[name].paragraph_format.space_after=Pt(5)

def para(text,bold_prefix=None):
 p=doc.add_paragraph()
 if bold_prefix and text.startswith(bold_prefix):
  p.add_run(bold_prefix).bold=True; p.add_run(text[len(bold_prefix):])
 else: p.add_run(text)
 return p

def heading(t): doc.add_heading(t,level=1)

doc.add_paragraph('Orden de trabajo',style='Title')
doc.add_paragraph('Desarrollo WARDEN con trama poliéster',style='Subtitle')
para('Fecha: 17 de noviembre de 2026', 'Fecha:')
para('Áreas: Tejeduría, Acabamento y Mercerizadora', 'Áreas:')
para('Telar de prueba: N.º 20', 'Telar de prueba:')
para('Cantidad total: 200 metros crudos, divididos en dos desarrollos de 100 metros cada uno.', 'Cantidad total:')
heading('Objetivo del desarrollo')
para('A pedido del área Comercial de Buenos Aires, realizar dos variantes de WARDEN con trama de poliéster: una con terminación resinada y otra sin resina, apuntando a mantener el mismo peso del WARDEN 100 % algodón.')
para('Estas pruebas forman parte de una batería de desarrollos destinada a ampliar la colección y ofrecer novedades que acompañen la venta en el contexto actual del mercado. Se solicita también el aporte del equipo de Brasil, con participación de Celso, mediante ideas y referencias de sus catálogos que sean factibles de producir en Argentina.')
para('La variante resinada permitirá evaluar la factibilidad de aplicar la resina utilizada en nuestra línea de resinados sobre esta nueva trama.')
heading('Artículos a producir')
rows=[
 ['Especificación','Primero — Con resina','Segundo — Sin resina'],
 ['Artículo','3I311102G5','3I311101G5'],
 ['Color','561C','561'],
 ['Nombre','WARDEN II RESINADO TRAMA 100%','WARDEN II - TRAMA 100% POL BCO'],
 ['Base','U10/1-4760561','U10/1-4760561'],
 ['Sarga','3X1 DIREITA','3X1 DIREITA'],
 ['Trama','11/1 POLIESTER BCO (FADIS)','11/1 POLIESTER BCO (FADIS)'],
 ['Pasadas','21,5 pasadas/cm','21,5 pasadas/cm'],
 ['Orillo','Reps 2/1','Reps 2/1'],
 ['Composición','64 % algodón / 36 % poliéster','64 % algodón / 36 % poliéster'],
 ['Metros a tejer en crudo','100,0 m','100,0 m']]
t=doc.add_table(rows=0,cols=3); t.alignment=WD_TABLE_ALIGNMENT.CENTER; t.autofit=False
widths=[3.8,6.8,6.8]
for i,w in enumerate(widths): t.columns[i].width=Cm(w)
for idx,values in enumerate(rows):
 cells=t.add_row().cells
 for j,txt in enumerate(values):
  cell=cells[j]; cell.width=Cm(widths[j]); cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
  p=cell.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.02
  r=p.add_run(txt); r.font.size=Pt(9.5); r.bold=idx==0 or (idx in [1,2,7,10] and j>0)
  if j>0: p.alignment=WD_ALIGN_PARAGRAPH.CENTER
  pr=cell._tc.get_or_add_tcPr()
  shade=OxmlElement('w:shd'); shade.set(qn('w:fill'),'E7ECF0' if idx==0 else ('F6F7F8' if idx%2==0 else 'FFFFFF')); pr.append(shade)
  margins=OxmlElement('w:tcMar')
  for side,value in [('top','80'),('bottom','80'),('left','100'),('right','100')]:
   v=OxmlElement('w:'+side); v.set(qn('w:w'),value); v.set(qn('w:type'),'dxa'); margins.append(v)
  pr.append(margins)
  borders=OxmlElement('w:tcBorders')
  for edge in ['top','left','bottom','right']:
   b=OxmlElement('w:'+edge); b.set(qn('w:val'),'single'); b.set(qn('w:sz'),'4'); b.set(qn('w:color'),'D9D9D9'); borders.append(b)
  pr.append(borders)
 trpr=t.rows[-1]._tr.get_or_add_trPr(); trpr.append(OxmlElement('w:cantSplit'))
 if idx==0: trpr.append(OxmlElement('w:tblHeader'))
p=para('La denominación «trama 100 % poliéster» corresponde al hilo de trama; la composición total de ambos tejidos es 64 % algodón y 36 % poliéster.')
p.paragraph_format.space_before=Pt(6)
for r in p.runs:r.font.size=Pt(9)

doc.add_page_break()
heading('Instrucciones para Tejeduría')
items=[
 'Preparar el telar N.º 20 con las especificaciones indicadas y ajustar a 21,5 pasadas/cm.',
 'Tejer primero 100 metros crudos del artículo 3I311102G5, color 561C, destinados a la prueba resinada.',
 'Al completar esos 100 metros, cortar, identificar y entregar inmediatamente a Mercerizadora, indicando claramente: WARDEN II RESINADO — FÓRMULA C.',
 'Después del corte, continuar en el mismo telar con otros 100 metros crudos del artículo 3I311101G5, color 561, destinados a la variante sin resina.',
 'Mantener separados e identificados ambos desarrollos durante todo el recorrido.'
]
for i,txt in enumerate(items,1):
 p=para(str(i)+'. '+txt); p.paragraph_format.left_indent=Cm(.45); p.paragraph_format.first_line_indent=Cm(-.45)
heading('Instrucciones para Acabamento y Mercerizadora')
para('Primera prueba — Artículo 3I311102G5, color 561C','Primera prueba — Artículo 3I311102G5, color 561C')
para('Programar el resinado con fórmula C para hoy 17 de noviembre por la tarde, inmediatamente después de procesar el SUTTON, que también lleva terminación resina C. Coordinar con Tejeduría la recepción del corte de 100 metros y continuar con la terminación del artículo.')
para('Segunda prueba — Artículo 3I311101G5, color 561','Segunda prueba — Artículo 3I311101G5, color 561')
para('Recibir el segundo corte de 100 metros y realizar la terminación correspondiente a este artículo, sin aplicar el resinado con fórmula C, para disponer de una muestra de comparación.')
heading('Coordinación de tiempos')
para('Como referencia, a 620 rpm y 90 % de eficiencia, cada corte de 100 metros requiere aproximadamente 6 horas y 25 minutos de tejido; los dos cortes consecutivos requieren unas 12 horas y 50 minutos, más preparación, ajustes y traslado.')
para('Tejeduría y Acabamento deberán coordinar el arranque y la entrega del primer corte para verificar que alcance la secuencia prevista después del SUTTON.')
heading('Registro y evaluación')
para('Registrar la partida utilizada, los horarios de inicio y fin, los metros entregados y las condiciones de terminación de cada prueba. Una vez terminadas, comparar peso, ancho, tacto y aspecto con el WARDEN 100 % algodón de referencia, y evaluar el comportamiento de la variante con resina C para informar los resultados a Comercial Buenos Aires.')
footer=s.footer.paragraphs[0]; footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
r=footer.add_run('Orden de trabajo WARDEN  |  17/11/2026  |  '); r.font.size=Pt(8)
fld=OxmlElement('w:fldSimple'); fld.set(qn('w:instr'),'PAGE'); footer._p.append(fld)
doc.core_properties.title='Orden de trabajo Desarrollo WARDEN con trama poliéster'
doc.core_properties.subject='Tejeduría Acabamento y Mercerizadora'
doc.core_properties.author=''
path=out/'Orden_de_trabajo_WARDEN_2026-11-17.docx'; doc.save(path)
print(path)
print('Paragraphs:',len(doc.paragraphs),'Tables:',len(doc.tables))
