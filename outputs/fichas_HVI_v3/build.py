import ast
from pathlib import Path
from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
src=ast.parse(Path('outputs/diccionario_HVI_indigo_v2/build.py').read_text(encoding='utf-8-sig'));entries={}
for n in ast.walk(src):
 if isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='page':
  for name,lines in ast.literal_eval(n.args[2]):entries[name.split('  ')[0]]= (name,lines)
d=Document();s=d.sections[0];s.page_width=Cm(29.7);s.page_height=Cm(21);s.top_margin=Cm(1.25);s.bottom_margin=Cm(1.2);s.left_margin=Cm(1.3);s.right_margin=Cm(1.3);s.header_distance=Cm(.5);s.footer_distance=Cm(.5)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2']:
 st=d.styles[name];st.font.name='Arial';st.font.size=Pt(10);st.font.color.rgb=RGBColor(0,0,0);st.paragraph_format.space_after=Pt(5);st.paragraph_format.line_spacing=1.03
for name,size in [('Title',21),('Heading 1',17),('Heading 2',12)]:d.styles[name].font.size=Pt(size);d.styles[name].font.bold=True
for st in d.styles:
 for e in list(st.element.iter(qn('w:pBdr'))):e.getparent().remove(e)
h=s.header.paragraphs[0];h.text='DICCIONARIO VISUAL   /   HVI Y TEÑIDO ÍNDIGO   /   VERSIÓN PARA VALIDAR';h.runs[0].font.size=Pt(8)
f=s.footer.paragraphs[0];f.alignment=WD_ALIGN_PARAGRAPH.RIGHT;f.add_run('Santana STC  •  Versión 3  |  ').font.size=Pt(8);fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');f._p.append(fld)
def p(text,bold=False,color=None):
 pp=d.add_paragraph();r=pp.add_run(text);r.bold=bold
 if color:r.font.color.rgb=RGBColor.from_string(color)
 return pp
def para(cell,label,text,fill,color):
 pp=cell.add_paragraph();pp.paragraph_format.space_before=Pt(3);pp.paragraph_format.space_after=Pt(5);pp.paragraph_format.keep_together=True
 pp.paragraph_format.left_indent=Cm(.12);pp.paragraph_format.right_indent=Cm(.12)
 sh=OxmlElement('w:shd');sh.set(qn('w:fill'),fill);pp._p.get_or_add_pPr().append(sh)
 r=pp.add_run(label+'\n');r.bold=True;r.font.color.rgb=RGBColor.from_string(color);r.font.size=Pt(9.5)
 r=pp.add_run(text);r.font.size=Pt(9.5)
def cards(keys,cols=3):
 for start in range(0,len(keys),cols):
  ks=keys[start:start+cols];t=d.add_table(rows=1,cols=len(ks));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
  width=27.1/len(ks)
  for c in t.columns:c.width=Cm(width)
  for cell,key in zip(t.rows[0].cells,ks):
   cell.width=Cm(width);cell.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.TOP
   pr=cell._tc.get_or_add_tcPr();mar=OxmlElement('w:tcMar')
   for edge,val in [('top',110),('bottom',110),('left',150),('right',150)]:
    e=OxmlElement('w:'+edge);e.set(qn('w:w'),str(val));e.set(qn('w:type'),'dxa');mar.append(e)
   pr.append(mar);border=OxmlElement('w:tcBorders')
   for edge in ['top','bottom','left','right']:
    e=OxmlElement('w:'+edge);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');border.append(e)
   pr.append(border)
   name,lines=entries[key];pp=cell.paragraphs[0];pp.paragraph_format.space_after=Pt(6);r=pp.add_run(name);r.bold=True;r.font.size=Pt(12);r.font.color.rgb=RGBColor.from_string('087F78')
   pp=cell.add_paragraph(lines[0]);pp.paragraph_format.space_after=Pt(5)
   para(cell,'Cómo leerlo',lines[1],'ECFBF5','087A61')
   para(cell,'Posible efecto en el proceso',lines[2],'FFF3CA','985000')
   para(cell,'Mirar junto con',lines[3],'EFF5FF','3156A2')
  tr=t.rows[0]._tr.get_or_add_trPr();tr.append(OxmlElement('w:cantSplit'))
  d.add_paragraph().paragraph_format.space_after=Pt(1)
def page(title,desc,keys,cols,source,first=False):
 if not first:d.add_page_break()
 d.add_heading(title,0 if first else 1)
 p(desc,False,'6D28D9')
 cards(keys,cols)
 pp=p(source);pp.runs[0].font.size=Pt(8)
page('Color y apariencia del algodón','Estas variables describen el fondo del algodón crudo. Su efecto en el azul depende también de la preparación el teñido y el lavado.', ['Rd','+b','TIPO'],3,'Lectura de colores  •  Verde: interpretación  •  Amarillo: posible efecto  •  Azul: datos relacionados  •  Rojo: atención específica. Los colores no aprueban ni rechazan un lote.  Fuentes [1–3].',True)
p('Atención  Las fichas no asignan rangos óptimos o críticos universales. Los límites numéricos deben validarse con el laboratorio para cada método y uso.',True,'B22732')
p('Cómo consultar  Busque la familia y luego la variable. HVI describe el algodón; g/l describe el baño; L*a*b* describe el material medido.',True,'3156A2')
page('Madurez finura y condiciones del ensayo','Ayudan a interpretar la fibra y la comparabilidad de los resultados HVI.',['MIC','MAT','MST','SCI'],2,'Atención  No interpretar MIC como madurez solamente ni SCI como una nota de tono. Fuentes [1–3].')
page('Longitud y respuesta mecánica','Su relación con el tono suele ser indirecta por la formación del hilo su regularidad y la continuidad del proceso.',['UHML','UI','SF','STR','ELG'],3,'Atención  Una propiedad aislada no demuestra la causa de una rotura ni permite predecir el tono. Fuentes [1–3].')
page('Impurezas del algodón','Describen cantidad tamaño aparente y clasificación de las partículas detectadas antes de procesar el algodón.',['TrCNT','TrAR','TRID'],3,'Fuentes [1–3]. Confirmar el catálogo de TRID en el sistema de origen.')
p('Atención  Los datos HVI del algodón crudo no miden las impurezas que quedarán después de apertura cardado y preparación del hilo.',True,'B22732')
p('Para reconstruir una mezcla  Usar los consumos MIST de la campaña correcta y ponderar por PESO. QTDE informa fardos. No duplicar NFE y MIST ni corregir un dato extraño por suposición.',True,'3156A2')
page('Laboratorio del baño índigo','Cada medición corresponde a una muestra tomada en un punto y una hora determinados. Interpretarlas juntas.',['Índigo','Hidro','pH','mV'],2,'Atención  No ajustar dosis por un ensayo aislado. Confirmar método punto de muestreo hora y calibración. Fuentes [4] [6] y procedimiento del laboratorio.')
page('Hilo y condiciones de aplicación','Explican cómo el material recibe el baño y desarrolla el color durante el recorrido.',['Título','Torsión','Humectación','Pick up','Velocidad','Oxidación'],3,'Síntesis técnica aplicada al teñido continuo en manta. Fuentes [4–6]. La presión nominal de exprimido no sustituye la medición del baño retenido.')
page('Color medido y datos por identificar','La diferencia de color se evalúa contra un patrón y con condiciones de medición comparables.',['L a b','Delta E','mbar'],3,'Fuentes [4] [6] [7]. La columna mbar requiere identificación del sensor antes de asociarla al exprimido.')
d.add_heading('Fuentes de consulta',2)
refs=[
'[1] USDA Cotton Classing Services — https://www.ams.usda.gov/services/grading/cotton-classing',
'[2] The Classification of Cotton — https://www.cotton.org/journal/2020-24/4/upload/JCS24-189.pdf',
'[3] Uster descripción de parámetros — https://www.uster.com/fileadmin/user_upload/SE-562_Description_of_all_quality_parameters_measured_by_UT_fiber_and_yarn_testing_equipment_1.pdf',
'[4] CottonWorks Denim Construction — https://cottonworks.com/learning-hub/denim/denim-construction/',
'[5] CottonWorks Denim Basics — https://cottonworks.com/learning-hub/denim/denim-basics/',
'[6] RedElec Reduction of indigo — https://www.redelec.ch/en/technology-en-2/applications-en/reduction-of-indigo.html',
'[7] Konica Minolta Color Spaces — https://sensing.konicaminolta.us/us/learning-center/color-measurement/color-spaces/']
for r in refs:
 pp=p(r);pp.paragraph_format.space_after=Pt(2);pp.runs[0].font.size=Pt(7.5)
d.core_properties.title='Diccionario visual de HVI y teñido índigo';d.core_properties.author='';d.save('outputs/fichas_HVI_v3/Diccionario_HVI_Indigo_fichas_v3.docx')
