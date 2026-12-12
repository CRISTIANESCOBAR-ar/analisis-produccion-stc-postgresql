from pathlib import Path
from lxml import html
from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
P=Path(__file__).parent
root=html.fromstring((P/'Informe_mesa_test.html').read_text(encoding='utf8'))
main=root.xpath('//main')[0]
d=Document();s=d.sections[0]
s.page_width=Cm(29.7);s.page_height=Cm(21);s.top_margin=Cm(1.5);s.bottom_margin=Cm(1.4);s.left_margin=Cm(1.5);s.right_margin=Cm(1.5);s.header_distance=Cm(.6);s.footer_distance=Cm(.6)
for name in ['Normal','Title','Heading 1','Heading 2']:
 st=d.styles[name];st.font.name='Arial';st.font.color.rgb=RGBColor(0,0,0);st.font.size=Pt(10)
 st.paragraph_format.space_after=Pt(6);st.paragraph_format.line_spacing=1.06
for name,size in [('Title',23),('Heading 1',16),('Heading 2',13)]:d.styles[name].font.size=Pt(size);d.styles[name].font.bold=True
for st in d.styles:
 for b in list(st.element.iter(qn('w:pBdr'))):b.getparent().remove(b)
s.header.paragraphs[0].text='MESA DE TEST   /   DESVÍOS Y TENDENCIAS   /   CORTE AL 20 NOV 2026'
for r in s.header.paragraphs[0].runs:r.font.size=Pt(8)
f=s.footer.paragraphs[0];f.alignment=WD_ALIGN_PARAGRAPH.RIGHT
f.add_run('Santana STC  |  ')
field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');f._p.append(field)
def txt(e):return ' '.join(e.text_content().split())
def paragraph(e):
 p=d.add_paragraph()
 def walk(node):
  if node.text:p.add_run(node.text)
  for ch in node:
   r=p.add_run(ch.text_content());r.bold=ch.tag in ['b','strong'];r.italic=ch.tag=='em'
   if ch.tag=='a' and ch.get('href'):p.add_run(' ('+ch.get('href')+')')
   if ch.tail:p.add_run(ch.tail)
 walk(e)
 return p
def table(e):
 rows=e.xpath('./thead/tr|./tbody/tr|./tr')
 if not rows:return
 n=len(rows[0]);t=d.add_table(rows=0,cols=n);t.autofit=False
 widths=[26.7/n]*n
 if n==9:widths=[4.8,1.1,2.4,2.4,1.4,2,2,7,1.6]
 if n==10:widths=[2.6,3.7,2,1,1.3,1.5,1,1.4,1.9,10.3]
 if n==3:widths=[5.2,9.2,12.3]
 if n==5:widths=[7.5,2,5.8,5.7,5.7]
 if n==9 and 'Nombre' in txt(rows[0]):widths=[3.6,3,1,2,2.3,2,2,2,8.8]
 scale=26.7/sum(widths);widths=[w*scale for w in widths]
 for col,w in zip(t.columns,widths):col.width=Cm(w)
 for i,tr in enumerate(rows):
  row=t.add_row();pr=row._tr.get_or_add_trPr();pr.append(OxmlElement('w:cantSplit'))
  if i==0:pr.append(OxmlElement('w:tblHeader'))
  for j,(cell,elem,w) in enumerate(zip(row.cells,tr,widths)):
   cell.width=Cm(w);cell.text=txt(elem);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   cp=cell._tc.get_or_add_tcPr();mar=OxmlElement('w:tcMar')
   for edge in ['top','bottom','left','right']:
    e=OxmlElement('w:'+edge);e.set(qn('w:w'),'80');e.set(qn('w:type'),'dxa');mar.append(e)
   cp.append(mar);b=OxmlElement('w:tcBorders')
   for edge in ['top','bottom','left','right']:
    e=OxmlElement('w:'+edge);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');b.append(e)
   cp.append(b);sh=OxmlElement('w:shd');sh.set(qn('w:fill'),'17384F' if i==0 else ('F0F5F8' if i%2==0 else 'FFFFFF'));cp.append(sh)
   for pp in cell.paragraphs:
    pp.paragraph_format.space_after=Pt(2);pp.paragraph_format.line_spacing=1.0
    for r in pp.runs:r.font.size=Pt(8.5 if n>=8 else 9.5);r.bold=i==0;r.font.color.rgb=RGBColor.from_string('FFFFFF' if i==0 else '14283C')
 d.add_paragraph().paragraph_format.space_after=Pt(1)
count=0
def process(e):
 global count
 tag=e.tag
 if tag=='h1':d.add_heading(txt(e),0)
 elif tag=='h2':
  p=d.add_heading(txt(e),1);p.paragraph_format.page_break_before=txt(e) not in ['Otros desvíos y relación entre mediciones','Seguimiento operativo preparado']
 elif tag=='p':paragraph(e)
 elif tag=='svg':
  chart=P/'tendencia-mensual.png'
  if chart.exists():d.add_picture(str(chart),width=Cm(21))
 elif tag=='details':
  summ=e.find('summary');title=txt(summ).split(' · n ')[0]
  p=d.add_heading(title,2);p.paragraph_format.page_break_before=count>0
  paragraph(summ);count+=1
  for ch in e:
   if ch.tag!='summary':process(ch)
 elif tag=='table':table(e)
 elif tag in ['div','main']:
  for ch in e:process(ch)
process(main)
# Use native Word headings for searching and navigation, replacing browser controls.
intro=d.paragraphs[1]
intro.insert_paragraph_before('Versión de consulta en Word con el contenido completo del informe. Use el panel de navegación o Buscar para localizar artículos y partidas. Los 25 artículos recientes se presentan desplegados; datos congelados al corte indicado.')
d.core_properties.title='Desvíos y tendencias de la mesa de test por artículo'
d.core_properties.author=''
d.core_properties.subject='Conversión íntegra del informe HTML al formato Word'
assert count==25,count
source_tables=len(main.xpath('.//table'));assert len(d.tables)==source_tables,(len(d.tables),source_tables)
d.save(P/'Informe_Mesa_Test_Tendencias_y_Seguimiento.docx')
print('DOCX creado:',count,'artículos;',len(d.tables),'tablas conservadas')
