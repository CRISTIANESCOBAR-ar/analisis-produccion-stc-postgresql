from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from pathlib import Path
import re
out=Path('outputs/manual_tono_indigo_20261021');doc=Document();sec=doc.sections[0]
sec.page_height=Cm(29.7);sec.page_width=Cm(21);sec.top_margin=Cm(1.65);sec.bottom_margin=Cm(1.6);sec.left_margin=Cm(1.8);sec.right_margin=Cm(1.8)
sec.header_distance=Cm(.7);sec.footer_distance=Cm(.7)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2','Heading 3','List Bullet','List Number']:
 st=doc.styles[name];st.font.name='Arial';st.font.color.rgb=RGBColor.from_string('000000');st.font.size=Pt(10.5);st.paragraph_format.space_after=Pt(6)
 st.paragraph_format.line_spacing=1.08
for name,size in [('Title',25),('Heading 1',19),('Heading 2',12),('Subtitle',12)]:doc.styles[name].font.size=Pt(size)
doc.styles['Title'].font.bold=True;doc.styles['Heading 1'].font.bold=True;doc.styles['Heading 2'].font.bold=True
header=sec.header.paragraphs[0];header.text='SANTANA STC   /   FORMACIÓN EN CALIDAD Y TEÑIDO';header.runs[0].font.size=Pt(8)
f=sec.footer.paragraphs[0];f.alignment=WD_ALIGN_PARAGRAPH.RIGHT
f.add_run('Manual de tono índigo  •  Edición 21 octubre 2026  |  ').font.size=Pt(8)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');f._p.append(fld)
BLUE='234E80';TEAL='176B62';AMBER='9B5A00';RED='A52A2A'
def p(text,style=None):
 pp=doc.add_paragraph(style=style)
 for i,part in enumerate(re.split(r'(\*\*.*?\*\*)',text)):
  rr=pp.add_run(part[2:-2] if part.startswith('**') else part)
  if part.startswith('**'):rr.bold=True;rr.font.color.rgb=RGBColor.from_string(BLUE)
 return pp
def bullet(text):return p(text,'List Bullet')
def h(text):doc.add_heading(text,2)
def page(title,kicker):
 doc.add_page_break();doc.add_heading(title,1);pp=p(kicker);pp.runs[0].italic=True;pp.runs[0].font.color.rgb=RGBColor.from_string('000000')
def table(headers,rows,widths):
 t=doc.add_table(rows=1,cols=len(headers));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
 for c,w in zip(t.columns,widths):c.width=Cm(w)
 for c,txt,w in zip(t.rows[0].cells,headers,widths):c.width=Cm(w);c.text=txt
 rpt=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(rpt)
 for row in rows:
  cells=t.add_row().cells
  for c,txt,w in zip(cells,row,widths):c.width=Cm(w);c.text=str(txt)
 for i,row in enumerate(t.rows):
  pr=row._tr.get_or_add_trPr();cant=OxmlElement('w:cantSplit');pr.append(cant)
  for j,c in enumerate(row.cells):
   c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   tcpr=c._tc.get_or_add_tcPr();shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'234E80' if i==0 else ('EFF4F9' if i%2 else 'FFFFFF'));tcpr.append(shade)
   borders=OxmlElement('w:tcBorders')
   for edge in ['top','left','bottom','right']:
    e=OxmlElement('w:'+edge);e.set(qn('w:val'),'single');e.set(qn('w:sz'),'4');e.set(qn('w:color'),'D9D9D9');borders.append(e)
   tcpr.append(borders);m=OxmlElement('w:tcMar')
   for edge in ['top','left','bottom','right']:
    e=OxmlElement('w:'+edge);e.set(qn('w:w'),'85');e.set(qn('w:type'),'dxa');m.append(e)
   tcpr.append(m)
   for pp in c.paragraphs:
    pp.paragraph_format.space_after=Pt(2);pp.paragraph_format.space_before=Pt(2);pp.paragraph_format.line_spacing=1.02
    if i==0 or j==0:pp.alignment=WD_ALIGN_PARAGRAPH.CENTER
    for r in pp.runs:r.font.size=Pt(9.5);r.bold=i==0;r.font.color.rgb=RGBColor.from_string('FFFFFF' if i==0 else '000000')
 doc.add_paragraph().paragraph_format.space_after=Pt(0)
 return t
# 1
p('GUÍA DE CONSULTA PARA PRODUCCIÓN Y LABORATORIO').runs[0].font.color.rgb=RGBColor.from_string(TEAL)
doc.add_heading('Cómo se forma el tono azul índigo',0)
p('Del algodón al hilo teñido y su evaluación en colchas','Subtitle')
p('El tono que vemos resulta de **la materia prima, la preparación del hilo, las condiciones de teñido y el lavado posterior**. Este manual ayuda a reconocer qué mide cada dato y qué comprobar cuando una muestra se ve menos azul o más blanca.')
p('Dirigido a personas de laboratorio, hilandería, teñido y calidad que necesitan compartir un mismo criterio. Se aplica al teñido continuo de urdimbre **en manta en la línea Benninger de la planta**. Los ejemplos proceden de NUUK y LUCY A; no constituyen una receta de operación.')
h('El recorrido del material')
for title,txt in [
('1  Algodón en fardos','El HVI describe la fibra cruda. La recepción NFE identifica el lote de materia prima.'),
('2  Mezcla y consumo','MISTURA y SEQ identifican las mezclas y secuencias que alimentan el Blendomat. Los consumos MIST vinculan el algodón con LOTE_FIAC.'),
('3  Hilatura y urdido','Las fibras se transforman en hilo. El título, la torsión y la regularidad influyen en su estructura. El urdido prepara los hilos paralelos.'),
('4  Humectación y teñido','La manta de hilos se prepara y atraviesa las etapas de impregnación, exprimido y oxidación de la línea.'),
('5  Salida del hilo teñido','El enjuague y secado completan el recorrido de teñido. Cuando corresponda, se controla también el efecto de la goma.'),
('6  Tejido y colcha lavada','La trama, la construcción y el lavado modifican la apariencia. Esta evaluación es posterior a la salida del hilo teñido.')]:
 pp=p('**'+title+'**  '+txt);pp.paragraph_format.space_after=Pt(8)
h('Tres datos que deben mantenerse separados')
bullet('**HVI** describe el algodón antes de teñir. **g/l de índigo** describe una muestra de baño. **L*a*b* o evaluación visual** describe el color del material observado.')
bullet('Una diferencia entre dos roladas es una señal para investigar; **no identifica por sí sola la causa**.')
p('Lectura rápida: HVI en páginas 2 y 3; teñido en 4 y 5; muestras reales en 6; método de revisión en 7. Fuentes y glosario en 8.').runs[0].font.size=Pt(9)
#2
page('HVI que conviene mirar primero','La fibra es el sustrato que recibirá el colorante')
p('HVI significa instrumentación de alto volumen. Sus resultados describen una muestra de algodón. Para estudiar tono, revisamos primero **MIC, MAT, Rd y +b**, junto con su dispersión y representatividad. Esta prioridad es de investigación, no una escala universal de causalidad. [1–3]')
table(['Variable','Qué expresa','Cómo usarla al revisar tono'],[
('MIC','Micronaire combina finura y madurez; no mide exclusivamente una de ellas.','Un cambio puede acompañar diferencias de estructura y respuesta al proceso. Comparar con MAT y con el hilo real.'),
('MAT','Indicador de madurez de la fibra; confirmar método y escala del laboratorio.','Una proporción de fibra inmadura puede favorecer apariencia desigual. El promedio puede ocultar poblaciones distintas.'),
('Rd o RD','Reflectancia del algodón crudo. Un valor mayor indica mayor reflectancia en ese ensayo.','Describe el fondo de partida; no equivale a luminosidad L* del tejido ni a concentración de índigo.'),
('+b','Amarillez instrumental del algodón crudo. Un valor mayor indica más amarillez en esa escala.','Puede contribuir a diferencias de fondo. Su efecto visible depende de preparación, cobertura de índigo y lavado.')],[2,5.5,9.9])
h('Por qué más amarillo no demuestra menos azul')
p('La fibra y el teñido aportan información distinta. Un cambio de **+b** puede coexistir con cambios de **concentración, humectación o exprimido**. Además, la preparación modifica el fondo crudo que llega al baño. Por eso no existe una conversión válida del tipo “un punto de +b produce tantos puntos de tono”.')
h('Promedio y dispersión')
p('Dos mezclas pueden tener el mismo promedio y distinta variación entre fardos. Esa variación puede aparecer como irregularidad aunque el promedio parezca aceptable. Revisar **mínimos, máximos, peso de los registros observados y secuencias afectadas**.')
p('**Ejemplo didáctico de ponderación:** 100 kg con MIC 4,0 y 300 kg con MIC 5,0 dan un MIC medio de 4,75. Promediar los dos registros sin peso daría 4,50 y representaría mal la mezcla.')
p('Fórmula de resumen por peso: **Σ valor × PESO / Σ PESO**, usando únicamente registros numéricos válidos para esa variable. Informar también el peso excluido. Este cálculo resume la mezcla; no reemplaza un ensayo del material mezclado.')
p('**No confundir +b de HVI con b* de CIELAB.** Son magnitudes y métodos diferentes; no se restan ni se convierten directamente.').runs[0].font.color.rgb=RGBColor.from_string(RED)
#3
page('Otros HVI y calidad del dato','Su influencia suele ser indirecta o requiere conocer la codificación local')
table(['Variable','Qué revisar','Relación posible con el proceso'],[
('UHML','Longitud media de la mitad más larga; verificar mm o pulgadas.','Ayuda a describir la fibra que forma el hilo.'),
('UI','Uniformidad de longitud, normalmente en %.','Se relaciona con la regularidad de la materia prima.'),
('SF','Índice o contenido de fibra corta según el equipo.','Puede acompañar irregularidad, vellosidad y desperdicios. No equiparar automáticamente todos los métodos.'),
('STR','Resistencia del haz, usualmente g/tex.','Puede afectar roturas y continuidad; no mide fuerza de color.'),
('ELG','Elongación a rotura, normalmente en %.','Propiedad mecánica; estudiar junto con tensión y roturas.'),
('MST','Humedad del ensayo; confirmar base y método.','Importa para comparar ensayos acondicionados. No es humedad del hilo al teñir.'),
('TrCNT y TrAR','Conteo y área de impurezas en la muestra.','Describen limpieza de la fibra; no miden directamente suciedad residual después de preparar el hilo.'),
('SCI','Índice compuesto orientado al comportamiento en hilatura.','No es una calificación de aptitud para índigo ni de tono.'),
('TIPO y TRID','Confirmar definición, escala y catálogo del sistema.','Pueden ser códigos o clasificaciones. No tratarlos como cantidades continuas ni promediarlos sin validación.')],[2.2,6.5,8.7])
p('Las definiciones normalizadas de longitud, resistencia, color e impurezas se apoyan en [1–3]. Las abreviaturas del CSV deben contrastarse con el diccionario del laboratorio.')
h('Cómo evitar que un error se convierta en una explicación')
bullet('**Validar antes de calcular:** separador decimal, unidad, campo vacío, valor fuera de escala y coherencia con ensayos vecinos.')
bullet('**Conservar el original:** MAT 0,08 o un +b extraordinario requieren revisión; no permiten inferir automáticamente el valor correcto.')
bullet('**Seguir el origen:** un dato NFE puede copiarse a muchos MIST. Varias apariciones del error no son mediciones independientes.')
bullet('**Documentar toda corrección:** valor original, valor confirmado, variable, lote, responsable, fecha y fundamento. Si es estimado, indicarlo expresamente.')
p('Para los cálculos usar **MIST del lote y campaña correctos**, ponderados por PESO. QTDE ayuda a comprobar fardos, pero no sustituye los kilos. Evitar duplicar NFE y MIST en el mismo promedio o mezclar reutilizaciones históricas del mismo LOTE_FIAC.')
#4
page('Qué nos dice el laboratorio del baño','Una medición describe una condición en una hora y un punto de muestreo')
p('El índigo oxidado es insoluble. La **reducción** permite su aplicación en una forma soluble; la **oxidación** posterior vuelve a desarrollar el azul. La manta atraviesa las etapas previstas por la máquina y receta. Este principio químico también se usa en otros sistemas de teñido, pero no implica que sus recorridos o ajustes sean iguales. [4, 5]')
table(['Medición','Qué significa','Qué comprobar'],[
('Índigo en g/l','Cantidad analítica reportada por litro de muestra de baño.','Método, base de expresión, caja, punto y hora. Confirmar si determina índigo total o una fracción específica.'),
('Hidro en g/l','En los archivos se identifica como hidro. Confirmar si es hidrosulfito residual y cómo se titula.','Un valor bajo puede indicar consumo o pérdida de capacidad reductora. Leerlo junto con pH y mV; no cambiar dosificación por un dato aislado.'),
('pH','Indica la condición ácido alcalina de la muestra.','Influye en el equilibrio químico del baño. Registrar temperatura, calibración y demora de medición.'),
('mV','Lectura del potencial de oxidación reducción del sistema de medida.','Comparar con el mismo electrodo de referencia y procedimiento. Más negativo suele indicar mayor carácter reductor bajo condiciones comparables.')],[2.5,6.3,8.6])
h('Las variables se interpretan juntas')
bullet('**Índigo estable con hidro o mV variables:** investigar el estado reductor, la muestra y las adiciones. La concentración sola no describe todo el baño.')
bullet('**pH parecido entre roladas:** no garantiza igual humectación, reducción, retención de baño ni oxidación.')
bullet('**Un salto puntual:** conservar la hora, revisar el ensayo y buscar reposiciones, paradas o cambios de caja. Evitar borrarlo mediante un promedio.')
p('**No hay un límite universal de pH, hidro o mV aplicable a todas las máquinas.** Los objetivos deben provenir de la receta validada, el producto, el método analítico y la experiencia documentada de la planta. Este manual no prescribe consignas.')
p('En NUUK 5520 aparece **−7645 mV** en otro plegador. Es un dato a verificar; no se convierte automáticamente en −764 o −765. Las mediciones del plegador 03 son −765 y −769 mV.')
#5
page('Lo que el baño no mide','El hilo debe mojarse recibir colorante oxidarse y salir de forma uniforme')
h('Preparación y estructura del hilo')
p('La limpieza y la humectación determinan cómo llega el líquido al material. Una manta que se moja de forma desigual puede teñirse de manera desigual aun con un análisis de baño correcto. El **título, la torsión, la compactación, la regularidad y la vellosidad** también cambian la superficie y la respuesta del hilo. [4, 6]')
table(['Condición','Por qué importa','Registro útil'],[
('Humectación y preparación','Permiten que el baño contacte el hilo de manera uniforme.','Prueba de humectación, químicos, temperatura, tiempo y condiciones de entrada.'),
('Exprimido y retención de baño','El líquido retenido depende de rodillos, carga y material. La presión nominal no mide por sí sola el pick up.','Presión o carga identificada, estado de rodillos y retención medida cuando sea posible.'),
('Velocidad e inmersión','Con igual recorrido, variar la velocidad cambia tiempos de contacto y exposición al aire.','Velocidad real, recorrido activo, cajas en uso y paradas.'),
('Oxidación','Convierte el colorante aplicado a su forma azul insoluble.','Tiempo y recorrido al aire, ventilación y comportamiento en arranques.'),
('Enjuague secado y goma','Cambian residuos, humedad y apariencia al salir.','Condiciones reales y etapa exacta donde se tomó la muestra.')],[3,7.2,7.2])
p('**mbar no identifica por sí solo una función de máquina.** LUCY A tiene esa columna y NUUK no. Antes de asociarla al exprimido, confirmar qué sensor representa, dónde está y cómo se interpreta. La documentación Benninger distingue varios controles de proceso. [7]')
h('Por qué la colcha puede verse distinta después de lavar')
p('El índigo puede concentrarse en la periferia del hilo y conservar un centro más claro. La abrasión y el lavado cambian cuánto de ese contraste queda visible. **Dos hilos de apariencia inicial parecida pueden responder de modo diferente al lavado.** [4, 6]')
p('En el tejido también intervienen la trama y la construcción. Para comparar colchas, mantener **el mismo lavado, secado, cara, orientación, iluminación y acondicionamiento**, y registrar las diferencias que no puedan igualarse.')
#6
page('Qué muestran nuestras ocho muestras','Datos observados por rolada y plegador con la identificación aportada por producción')
p('Se localizaron **14 mediciones**, todas con Evento N y velocidad mayor que cero. Los promedios siguientes son aritméticos por medición; no representan necesariamente todo el plegador ni el punto exacto del rollo cortado.')
table(['Artículo','Rolada y plegador','n','Índigo g/l media y rango','Hidro g/l media','pH rango'],[
('NUUK','5520 / 03','2','7,40  |  7,38–7,42','0,73','11,06–11,07'),
('NUUK','5594 / 03','2','4,63  |  4,01–5,24','0,61','11,10–11,11'),
('NUUK','5629 / 19','3','4,81  |  4,70–4,95','0,70','10,98–11,08'),
('NUUK','5633 / 12','2','4,90  |  4,85–4,95','0,79','11,06–11,07'),
('LUCY A','5427 / 10','1','7,02','0,71','11,06'),
('LUCY A','5587 / 03','2','5,50  |  5,49–5,50','1,40','11,04–11,06'),
('LUCY A','5608 / 03','1','6,49','1,25','11,06'),
('LUCY A','5616 / 23','1','6,24','1,32','10,99')],[2,3.1,.7,4.8,3.3,3.5])
h('Un promedio que puede ocultar un cambio')
p('En **5594 / 03**, el 09/08/2026 a las 15:00 se anotaron **4,01 g/l de índigo y 0,26 g/l de hidro**. A las 15:40 figuran **5,24 y 0,96 g/l**, respectivamente. La categoría histórica “Media” no describe por sí sola ambos momentos. Revisar ensayo, evento y tramo antes de asignar una condición a la muestra.')
h('Comparaciones que ayudan a investigar')
bullet('**NUUK 5629 / 19 frente a 5633 / 12:** medias de índigo próximas, pero velocidades registradas de 35 y 30. El HVI orientativo tiene Rd y +b próximos; esto ayuda a plantear una comparación, sin aislar causalidad.')
bullet('**LUCY A:** las medias de baño conservan el orden 5427 > 5608 > 5616 > 5587. Falta comprobar el orden del tono medido después del mismo lavado.')
bullet('**5594 y 5587 comparten el lote de hilo 129** según el análisis previo, pero pertenecen a bases y títulos distintos. No forman un ensayo con sustrato equivalente.')
p('**Estado de la evidencia:** contamos con HVI orientativo de lotes y mediciones de baño; todavía no con resultados instrumentales de color de estas ocho colchas. Las categorías superior, media e inferior fueron aportadas por producción y no son resultados de tono medido.')
p('Fuentes locales: planillas históricas entregadas el 21/10/2026, relación rolada/plegador y análisis de HVI extraído el 16/10/2026. [8]')
#7
page('Cómo revisar una diferencia de tono','Secuencia práctica para investigar sin atribuir la causa antes de tiempo')
for title,txt in [
('1  Identificar la muestra','Registrar artículo, base, rolada, plegador, partida o rollo, metros o posición, cara y estado del material. El plegador reduce la incertidumbre; el tramo permite acercarse al momento exacto.'),
('2  Confirmar la diferencia','Observar juntas las muestras en cabina adecuada. Si hay espectrofotómetro, medir en varios puntos y conservar valores individuales además del promedio.'),
('3  Verificar la comparabilidad','Comprobar lavado y secado, estructura del tejido, trama, acondicionamiento y configuración instrumental. Documentar cualquier condición distinta.'),
('4  Revisar la evolución del baño','Usar registros cercanos al tramo, con hora y caja. Examinar índigo, hidro, pH, mV, velocidad, paradas, adiciones y disponibilidad de datos de preparación y exprimido.'),
('5  Reconstruir el sustrato','Vincular rolada y plegador con los lotes de hilo realmente utilizados. Después revisar MIST, mezclas y secuencias anteriores a la producción; ponderar por PESO y comprobar cobertura.'),
('6  Escribir una conclusión proporcional','Separar lo observado, la hipótesis y lo pendiente. Una asociación entre +b y tono no demuestra una causa cuando también cambian baño o sustrato.')]:
 h(title);p(txt)
h('Cómo expresar el color con claridad')
p('En CIELAB, **L*** describe claridad, **a*** el eje verde rojo y **b*** el eje azul amarillo. Definir siempre Δ = muestra − patrón: ΔL* positivo indica más claro; Δb* positivo indica desplazamiento hacia amarillo o menor componente azul. **“Más blanco” y “menos azul” no son sinónimos instrumentales.** [9]')
p('Solicitar L*, a*, b*, diferencias contra un patrón definido y ΔE con su fórmula. Registrar iluminante, observador, geometría, apertura, inclusión o exclusión especular, número de capas y repeticiones. Si se informa K/S o fuerza relativa, dejar constancia del método y longitud de onda; no convertirlo automáticamente a gramos de índigo.')
p('**Ejemplo de conclusión prudente:** “La muestra es más clara después del lavado común. En su tramo se registró menor concentración de baño. Es compatible con una contribución del teñido, pero faltan datos de retención y estructura para cuantificarla”. Es una forma de redactar, no un resultado ya demostrado en estas colchas.')
#8
page('Glosario y fuentes para consultar','La guía explica relaciones y criterios de revisión sin sustituir recetas ni métodos de ensayo')
table(['Término','Significado en esta guía'],[
('Manta','Conjunto de hilos de urdimbre paralelos que recorre la línea; no es todavía tejido.'),
('Sustrato','Material que recibe el colorante: aquí el hilo preparado.'),
('Plegador','Identificador de producción aportado para vincular las muestras. Confirmar su correspondencia física con rollos y metros.'),
('Pick up','Líquido retenido respecto del peso seco del material; suele expresarse en %. No equivale a presión del rodillo.'),
('Colcha','Conjunto de muestras identificadas lavadas para comparar apariencia bajo un procedimiento común.'),
('Desvío y causa','Un desvío es una diferencia o dato observado. Una causa requiere evidencia del mecanismo y control de alternativas.')],[3,14.4])
h('Fuentes técnicas')
sources=[
('[1] Cotton Incorporated','US Upland Cotton Classification. Definiciones de micronaire, color e impurezas.','https://www.cottoninc.com/cotton-production/quality/classification-of-cotton/classification-of-upland-cotton/'),
('[2] Delhom y colaboradores 2020','The Classification of Cotton. Journal of Cotton Science 24, 189–196. Longitud, uniformidad, resistencia y trazabilidad.','https://www.cotton.org/journal/2020-24/4/upload/JCS24-189.pdf'),
('[3] Uster Technologies','HVI y descripción de parámetros. Confirmar equivalencia con el equipo y diccionario local.','https://www.uster.com/fileadmin/user_upload/SE-562_Description_of_all_quality_parameters_measured_by_UT_fiber_and_yarn_testing_equipment_1.pdf'),
('[4] CottonWorks','Denim Construction. Preparación, reducción, oxidación y distribución periférica del índigo.','https://cottonworks.com/learning-hub/denim/denim-construction/'),
('[5] RedElec Technologie','Reduction of indigo. Principio químico de reducción y oxidación.','https://www.redelec.ch/en/technology-en-2/applications-en/reduction-of-indigo.html'),
('[6] CottonWorks','Denim Basics. Efectos de estructura y torsión del hilo sobre apariencia y abrasión.','https://cottonworks.com/learning-hub/denim/denim-basics/'),
('[7] Benninger documentación de planta','301927 Diálogo INDIGO y Gestão receitas INDIGO. Documentación aportada por el usuario; no se presumen consignas actuales.',''),
('[8] Datos locales','Datos historicos U10-1-4760561.xlsx y Datos historicos U12.5-5696560.xlsx, hojas históricas. Filas de las muestras: LUCY A 86, 233–234, 302, 371; NUUK 128–129, 213–214, 407–409, 444–445. HVI: Analisis_HVI_NUUK_LUCY_A.md, 16/10/2026.',''),
('[9] Konica Minolta','Color Spaces. Significado de coordenadas y diferencias CIELAB.','https://sensing.konicaminolta.us/us/learning-center/color-measurement/color-spaces/')]
for title,txt,url in sources:
 pp=p('**'+title+'**  '+txt);pp.paragraph_format.space_after=Pt(3)
 for r in pp.runs:r.font.size=Pt(9)
 if url:
  pp=doc.add_paragraph();pp.paragraph_format.space_after=Pt(5);rr=pp.add_run(url);rr.font.size=Pt(8);rr.font.color.rgb=RGBColor.from_string(BLUE)
p('Las relaciones operativas y los pasos de investigación son una síntesis técnica aplicada al caso. No se asignan tolerancias ni ajustes automáticos. **La aprobación de recetas y las correcciones de datos corresponden a los responsables de planta y laboratorio.**').runs[0].font.size=Pt(9)
doc.core_properties.title='Cómo se forma el tono azul índigo';doc.core_properties.subject='Manual de variables HVI y laboratorio para teñido en manta';doc.core_properties.author='Santana STC';doc.core_properties.keywords='HVI, índigo, Benninger, tono, colchas'
for st in doc.styles:
 for border in list(st.element.iter(qn('w:pBdr'))):border.getparent().remove(border)
doc.save(out/'Manual_visual_HVI_y_tono_Indigo.docx')
print(out/'Manual_visual_HVI_y_tono_Indigo.docx')
