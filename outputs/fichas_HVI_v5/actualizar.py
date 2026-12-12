from docx import Document
from docx.shared import Pt
from pathlib import Path
p=Path('outputs/fichas_HVI_v5');d=Document('outputs/fichas_HVI_v4/Diccionario_HVI_Indigo_fichas_v4.docx')
def replace(par,text):
 rs=list(par.runs)
 if rs:
  rs[0].text=text
  for r in rs[1:]:r.text=''
 else:par.add_run(text)
def field(par,label,text):
 rs=list(par.runs);rs[0].text=label+'\n'
 if len(rs)>1:
  rs[1].text=text
  for r in rs[2:]:r.text=''
 else:par.add_run(text)
for pp in d.paragraphs:
 if pp.text.startswith('Las cajas recirculan con el tanque mix.'):
  replace(pp,'Las cajas recirculan con el tanque mix. pH y mV se leen continuamente mediante electrodos en la cañería del circuito, antes de la titulación. Para índigo e hidrosulfito, se toman 5 mL de baño con jeringa y se inyectan en 50 mL de solución de soda cáustica y Cerocal; luego titula el Titrino. [8]')
 if pp.text.startswith('Procedimiento de índigo e hidrosulfito informado'):
  replace(pp,'Pendiente de precisión: Nicole informó el titulante como «ferrocianuro de potasio»; el método de referencia usa «ferricianuro». Verificar etiqueta o procedimiento antes de fijar el nombre. No son sinónimos. [8–9]')
 if pp.text=='Color medido y datos por identificar':replace(pp,'Color medido y presión de muestreo')
 if pp.text.startswith('La diferencia de color se evalúa contra un patrón'):
  replace(pp,'El color se compara con un patrón. La columna mbar corresponde a la presión en la sección de toma de muestra, según laboratorio.')
 if pp.text.startswith('Fuentes [4] [6] [7]. La columna mbar requiere'):
  replace(pp,'Fuentes [7–8]. mbar describe la presión en la sección de muestreo; no corresponde a la presión de exprimido ni mide directamente el tono.')
 if pp.text.startswith('[8] Procedimiento de planta:'):
  replace(pp,'[8] Procedimiento de planta: devoluciones de Nicole, responsable de laboratorio, recibidas el 26 y 28/10/2026. Confirma Titrino, preparación de muestra, lecturas en cañería y significado de mbar.')
for table in d.tables:
 for row in table.rows:
  for cell in row.cells:
   title=cell.paragraphs[0].text
   if title.startswith('pH  '):
    replace(cell.paragraphs[1],'Condición ácido alcalina del baño, medida continuamente mediante electrodo en la cañería que conecta las cajas con el tanque mix.')
    field(cell.paragraphs[2],'Cómo leerlo','Es una lectura en línea del baño antes de titular. Un pH mayor indica mayor alcalinidad; no equivale a gramos de soda.')
    field(cell.paragraphs[4],'Mirar junto con','Hidrosulfito, mV, temperatura, calibración del electrodo y receta validada. Registrar la hora para vincularlo con el ensayo del baño.')
   if title.startswith('mV  '):
    replace(cell.paragraphs[1],'Potencial de oxidación reducción del baño, leído continuamente por electrodo instalado en la cañería del circuito cajas y tanque mix.')
    field(cell.paragraphs[2],'Cómo leerlo','Es el potencial del baño antes de la titulación, no un punto de la curva del Titrino. En condiciones comparables, más negativo suele indicar mayor carácter reductor.')
    field(cell.paragraphs[4],'Mirar junto con','Hidrosulfito, pH, temperatura, electrodo de referencia y hora de lectura. Comparar con la muestra titulada del mismo momento.')
   if title.startswith('mbar  '):
    replace(cell.paragraphs[0],'mbar  Presión de toma de muestra')
    replace(cell.paragraphs[1],'Presión en la sección de toma de muestra del circuito. El laboratorio confirmó este significado para la columna de LUCY A.')
    field(cell.paragraphs[2],'Cómo leerlo','Es una lectura de presión expresada en milibares. Sus valores describen la sección de muestreo; no la presión de los rodillos de exprimido.')
    field(cell.paragraphs[3],'Posible efecto en el proceso','Ayuda a describir las condiciones de muestreo. Por sí sola no mide el índigo aplicado ni explica una diferencia de tono.')
    field(cell.paragraphs[4],'Mirar junto con','Punto de toma, estado del circuito y hora del ensayo. Confirmar el rango de ese punto si se usará como alerta operativa.')
for pp in d.sections[0].footer.paragraphs:
 for r in pp.runs:r.text=r.text.replace('Versión 4','Versión 5')
pp=d.add_paragraph('[9] SI Analytics / Xylem, método de titulación de índigo e hidrosulfito con ferricianuro de potasio — https://www.xylem.com/siteassets/brand/si-analytics/resources/newsletter/imported/uk/indigo-vat-40_150kb_english-pdf.pdf');pp.paragraph_format.space_after=Pt(0)
for r in pp.runs:r.font.size=Pt(7.5)
d.core_properties.comments='Versión 5, 28/10/2026. Incorporación de las respuestas de Nicole. Pendiente: nombre del titulante y alcance analítico exacto; no se infiere la composición de Cerocal ni que se determine índigo total.'
d.save(p/'Diccionario_HVI_Indigo_fichas_v5.docx')
(p/'Nota_de_revision.txt').write_text('Cambios del 28/10/2026\n- pH y mV: electrodos en cañería, lecturas continuas anteriores a la titulación.\n- Preparación: 5 mL de baño con jeringa en 50 mL de soda cáustica + Cerocal, según Nicole. No se infieren concentraciones ni composición de Cerocal.\n- mbar: presión en la sección de toma de muestra; no es exprimido.\n- Titulante: se conserva la denominación informada (ferrocianuro) como pendiente, frente a ferricianuro en el método de referencia.\n- La preparación informada no basta para afirmar que se mide índigo total; esa precisión requiere el método completo.\n',encoding='utf8')
print('Versión 5 creada')
