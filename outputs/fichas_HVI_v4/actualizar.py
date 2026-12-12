from docx import Document
from pathlib import Path
p=Path('outputs/fichas_HVI_v4');d=Document('outputs/fichas_HVI_v3/Diccionario_HVI_Indigo_fichas_v3.docx')
def replace(par,text):
 rs=list(par.runs)
 if rs:
  rs[0].text=text
  for r in rs[1:]:r.text=''
 else:par.add_run(text)
def field(par,label,text):
 rs=list(par.runs)
 rs[0].text=label+'\n'
 if len(rs)>1:
  rs[1].text=text
  for r in rs[2:]:r.text=''
 else:par.add_run(text)
for pp in d.paragraphs:
 if pp.text=='Cada medición corresponde a una muestra tomada en un punto y una hora determinados. Interpretarlas juntas.':
  replace(pp,'Las cajas recirculan con el tanque mix. El laboratorio toma una muestra del baño circulante y la titula automáticamente con Titrino. La curva permite determinar índigo e hidrosulfito en g/L. Cada resultado corresponde al punto y la hora de muestreo. [8]')
 if pp.text.startswith('Atención  No ajustar dosis por un ensayo aislado.'):
  replace(pp,'Procedimiento de índigo e hidrosulfito informado por laboratorio el 26/10/2026. pH y mV: pendiente confirmar cómo se miden en planta. Comparar con los rangos de trabajo validados. Fuentes [4] [6] [8].')
for table in d.tables:
 for row in table.rows:
  for cell in row.cells:
   title=cell.paragraphs[0].text
   if title.startswith('Índigo  '):
    replace(cell.paragraphs[1],'Concentración de índigo en el baño circulante, determinada por titulación automática con Titrino y expresada en g/L.')
    field(cell.paragraphs[2],'Cómo leerlo','Se compara con el rango establecido para el artículo y la receta. Un valor mayor indica mayor concentración según el método utilizado.')
    field(cell.paragraphs[3],'Posible efecto en el proceso','Si se aparta del rango de trabajo, el tono puede alejarse del objetivo. Su estabilidad ayuda a mantener un teñido uniforme; no garantiza por sí sola el tono final.')
    field(cell.paragraphs[4],'Mirar junto con','Hidrosulfito, pH, mV, velocidad y condiciones de impregnación y oxidación.')
   if title.startswith('Hidro  '):
    replace(cell.paragraphs[0],'Hidrosulfito  Agente reductor')
    replace(cell.paragraphs[1],'Concentración de hidrosulfito en el baño circulante, determinada por titulación automática con Titrino y expresada en g/L.')
    field(cell.paragraphs[2],'Cómo leerlo','Se compara con el rango de trabajo. Bajo significa insuficiente respecto de ese rango, no cualquier descenso de la medición.')
    field(cell.paragraphs[3],'Posible efecto en el proceso','Permite transformar y mantener el índigo en su forma soluble para que impregne el hilo. Una concentración insuficiente puede comprometer el teñido.')
    field(cell.paragraphs[4],'Mirar junto con','Índigo, pH, mV, temperatura y reposiciones del baño.')
for pp in d.sections[0].footer.paragraphs:
 for r in pp.runs:r.text=r.text.replace('Versión 3','Versión 4')
pp=d.add_paragraph('[8] Procedimiento de planta: devolución de la responsable de laboratorio Nicole, 26/10/2026. Confirma muestra de baño circulante y titulación automática Titrino de índigo e hidrosulfito.');pp.paragraph_format.space_after=0
from docx.shared import Pt
for r in pp.runs:r.font.size=Pt(7.5)
d.core_properties.comments='Versión 4: incorporación de la devolución de laboratorio del 26/10/2026. Alcance analítico del índigo y procedimiento local de pH y mV pendientes de confirmar.'
d.save(p/'Diccionario_HVI_Indigo_fichas_v4.docx')
message='''Hola Nicole, muchas gracias por tomarte el tiempo de revisar el diccionario y explicarnos cómo trabajan. Tu aporte nos ayudó a reemplazar las dudas generales por el procedimiento real del laboratorio: muestra del baño circulante, titulación con Titrino y resultados de índigo e hidrosulfito en g/L. También quedó mucho más clara la función del hidro y por qué ambas concentraciones son importantes para obtener el tono buscado. Ya lo incorporamos a las fichas.

Para completar las definiciones, ¿nos ayudarías con estas tres consultas?

1. ¿Cómo miden el pH y los mV que figuran en las planillas? ¿Con qué equipo y en qué momento: directamente en el baño o sobre la muestra? En particular, ¿los mV son una lectura del baño antes de titular o un valor obtenido durante la titulación?

2. Para el ensayo de índigo, ¿titulan la muestra tal como la toman o le agregan algún producto o hacen una preparación previa? Queremos precisar si el resultado incluye todo el índigo presente o el que ya está soluble. Si tienen un procedimiento o nombre del método del Titrino, con eso podemos revisarlo sin pedirte que lo transcribas.

3. En las planillas de LUCY A aparece una columna “mbar”. ¿Qué equipo o punto de la máquina representa?

Con respuestas breves alcanza. La idea es que el diccionario describa fielmente su trabajo y sea fácil de entender para quienes no conocemos todos los detalles. ¡Gracias de nuevo por ayudarnos a mejorarlo!'''
(p/'Mensaje_para_Nicole.txt').write_text(message,encoding='utf-8')
print('DOCX actualizado y mensaje preparado')
