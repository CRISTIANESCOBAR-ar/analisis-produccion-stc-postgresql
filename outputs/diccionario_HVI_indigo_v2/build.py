from docx import Document
from docx.shared import Cm,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from pathlib import Path
out=Path('outputs/diccionario_HVI_indigo_v2');d=Document();s=d.sections[0]
s.page_width=Cm(21);s.page_height=Cm(29.7);s.top_margin=Cm(1.6);s.bottom_margin=Cm(1.5);s.left_margin=Cm(1.8);s.right_margin=Cm(1.8);s.header_distance=Cm(.7);s.footer_distance=Cm(.7)
for name in ['Normal','Title','Subtitle','Heading 1','Heading 2','List Bullet']:
 st=d.styles[name];st.font.name='Arial';st.font.color.rgb=RGBColor(0,0,0);st.font.size=Pt(10.5);st.paragraph_format.space_after=Pt(4);st.paragraph_format.line_spacing=1.04
for name,size in [('Title',25),('Heading 1',18),('Heading 2',13),('Subtitle',11)]:d.styles[name].font.size=Pt(size)
for st in d.styles:
 for b in list(st.element.iter(qn('w:pBdr'))):b.getparent().remove(b)
h=s.header.paragraphs[0];h.text='SANTANA STC   •   DICCIONARIO DE CONSULTA';h.runs[0].font.size=Pt(8)
f=s.footer.paragraphs[0];f.alignment=WD_ALIGN_PARAGRAPH.RIGHT;f.add_run('HVI y teñido índigo  |  Versión 2  |  ').font.size=Pt(8)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');f._p.append(fld)
def text(t,bold=False,color=None):
 p=d.add_paragraph();r=p.add_run(t);r.bold=bold
 if color:r.font.color.rgb=RGBColor.from_string(color)
 return p
labels=[('Qué mide','6D28D9','F5F0FF'),('Cómo leerlo','315777','F0F5FA'),('Por qué importa','985400','FFF3CD'),('Mirar junto con','176B62','EFF8F5')]
def entry(name,lines):
 p=d.add_heading(name,2);p.paragraph_format.space_before=Pt(9);p.paragraph_format.space_after=Pt(4)
 for i,((label,c,fill),t) in enumerate(zip(labels,lines)):
  p=d.add_paragraph();p.paragraph_format.keep_with_next=i<3;p.paragraph_format.keep_together=True;p.paragraph_format.left_indent=Cm(.2);p.paragraph_format.right_indent=Cm(.2);p.paragraph_format.space_after=Pt(3)
  r=p.add_run(label+'  ');r.bold=True;r.font.color.rgb=RGBColor.from_string(c);p.add_run(t)
  pp=p._p.get_or_add_pPr();sh=OxmlElement('w:shd');sh.set(qn('w:fill'),fill);pp.append(sh)
def page(title,sub,entries,source):
 d.add_page_break();d.add_heading(title,1);p=text(sub);p.runs[0].italic=True
 for a,b in entries:entry(a,b)
 p=text('Base técnica  '+source);p.runs[0].font.size=Pt(8);p.paragraph_format.space_before=Pt(5)
d.add_heading('Diccionario de HVI y teñido índigo',0)
d.add_paragraph('Qué significa cada variable y por qué importa para el tono','Subtitle')
text('Una guía para consultar una variable en pocos segundos. Cada entrada usa la misma estructura y palabras sencillas. Está pensada para laboratorio, hilandería, teñido y calidad.')
entry('Cómo usar cada entrada',[
'Una definición breve del dato o de la condición de proceso.',
'Qué suele indicar un cambio. Alto o bajo no significa automáticamente bueno o malo.',
'Cómo puede relacionarse con la apariencia del hilo o del tejido.',
'Qué otro dato ayuda a interpretarlo sin sacar conclusiones apresuradas.'])
d.add_heading('Dónde encontrar cada tema',2)
for t in ['Página 2   Finura madurez y confiabilidad  •  MIC MAT SCI MST',
'Página 3   Color del algodón y partículas  •  Rd +b TIPO TrCNT',
'Página 4   Limpieza y longitud  •  TrAR TRID UHML UI',
'Página 5   Respuesta mecánica y título  •  SF STR ELG Título',
'Página 6   Preparación y recorrido  •  Torsión Humectación Pick up Velocidad',
'Página 7   Mediciones del baño  •  Índigo Hidro pH mV',
'Página 8   Oxidación y color final  •  Oxidación mbar L*a*b* ΔE',
'Página 9   Palabras del sistema y fuentes de consulta']:
 p=d.add_paragraph(t,style='List Bullet');p.paragraph_format.space_after=Pt(7)
d.add_heading('Tres datos diferentes',2)
text('HVI describe el algodón crudo. Los g/l describen el baño. La evaluación visual y L*a*b* describen el material observado.',True,'6D28D9')
text('El foco es el teñido de hilos paralelos en manta en la línea Benninger. Cuando hablamos de tejido o colcha, nos referimos a una evaluación posterior al teñido del hilo.')
text('Los colores identifican el tipo de explicación; no indican severidad ni aprobación. Los límites de trabajo dependen del artículo, la receta y el método del laboratorio.',False,'985400')
page('Finura madurez y confiabilidad','Estos datos ayudan a entender la fibra y la calidad de su evaluación.',[
('MIC  Micronaire',[
'Una combinación de la finura y la madurez de la fibra, obtenida mediante un ensayo de paso de aire.',
'Un MIC bajo puede corresponder a fibra fina, inmadura o ambas. Un MIC alto no demuestra por sí solo mayor madurez.',
'Cambios de MIC pueden acompañar diferencias en la estructura del hilo y en la apariencia teñida.',
'MAT, título del hilo, regularidad y variación entre los fardos de la mezcla.']),
('MAT  Madurez',[
'Qué tan desarrollada está la pared de la fibra. En HVI es un indicador calculado; confirmar la escala utilizada.',
'Un valor menor indica menor madurez según el método. No es el porcentaje de celulosa ni la edad del algodón.',
'La fibra inmadura puede favorecer neps y diferencias de apariencia después del teñido.',
'MIC, presencia de neps y dispersión dentro de la mezcla.']),
('SCI  Aptitud para hilatura',[
'Un índice calculado que combina varias propiedades HVI para resumir la aptitud de la fibra para hilar.',
'Un valor mayor suele indicar mejor aptitud dentro del mismo sistema de cálculo.',
'Ayuda a seleccionar materia prima para hilatura. No es una nota de tono ni garantiza un teñido uniforme.',
'Los HVI individuales y el comportamiento real del hilo.']),
('MST  Humedad del ensayo',[
'El agua presente en la fibra durante la evaluación HVI; confirmar cómo se expresa.',
'Comparar ensayos con el mismo acondicionamiento y método. Más humedad no significa mejor algodón.',
'La humedad influye en las propiedades medidas. Una muestra mal acondicionada dificulta comparar resultados.',
'Condiciones del laboratorio y calibración. No confundir con la humedad del hilo al entrar al teñido.'])], '[1] [2] [3]')
page('Color del algodón y partículas','Describen el fondo y la apariencia de la materia prima antes de teñir.',[
('Rd  Reflectancia del algodón',[
'Cuánta luz refleja la muestra de algodón crudo: ayuda a describir su claridad frente a un aspecto más gris.',
'Un Rd mayor indica mayor reflectancia. No significa necesariamente más brillo superficial.',
'El fondo del algodón puede contribuir a diferencias de apariencia, según cuánto lo modifique o cubra el proceso.',
'+b y preparación del hilo. Rd no equivale al L* del tejido.']),
('+b  Amarillez del algodón',[
'Qué tan amarillento es el algodón antes de teñirlo.',
'Un valor mayor indica más amarillez. Por sí solo no demuestra envejecimiento ni identifica la causa.',
'El fondo amarillento puede contribuir a que el azul se vea diferente. Su efecto depende de preparación, teñido y lavado.',
'Rd y condiciones de teñido. El +b del HVI no es el b* del tejido.']),
('TIPO  Clasificación comercial',[
'Una categoría de calidad o color según el sistema de clasificación adoptado.',
'Es un código: confirmar qué significa cada categoría. Un promedio de códigos puede perder su significado.',
'Ayuda a describir y seleccionar materia prima, pero no predice por sí solo el tono índigo.',
'La tabla de equivalencias del laboratorio, Rd, +b y criterios locales de clasificación.']),
('TrCNT  Cantidad de partículas',[
'Cuántas partículas de impurezas detecta el ensayo en el área observada.',
'Un conteo mayor significa más partículas detectadas; no necesariamente partículas más grandes.',
'Las impurezas pueden afectar limpieza y apariencia. El dato crudo no muestra cuánto quedará en el hilo.',
'TrAR. Muchas partículas con poca área total sugieren partículas pequeñas, sin identificar su composición.'])], '[1] [2] [3]')
page('Limpieza y longitud','Ayudan a describir qué entra a hilatura y cómo se distribuyen las fibras.',[
('TrAR  Área de impurezas',[
'El porcentaje del área observada que ocupan las partículas detectadas.',
'Un valor mayor indica más superficie ocupada por impurezas; no es su porcentaje en peso.',
'Permite describir la limpieza de la fibra. El resultado final también depende de los procesos de limpieza.',
'TrCNT. Pocas partículas con mucha área sugieren partículas mayores; no garantizan una limpieza más fácil.']),
('TRID  Grado de impurezas',[
'Un código o grado asociado a impurezas en el sistema de origen. Su definición local debe confirmarse.',
'Consultar el catálogo del laboratorio antes de asignar significados a sus números.',
'Puede ayudar a clasificar lotes. No es una medida directa del tono ni debe convertirse automáticamente en una dosis de limpieza.',
'TrAR, TrCNT y la equivalencia entre el equipo HVI y el CSV.']),
('UHML  Longitud de las fibras largas',[
'La longitud media de la mitad más larga de las fibras, según el método HVI.',
'Un valor mayor indica mayor longitud. Verificar si está expresado en milímetros o pulgadas.',
'La longitud interviene en la formación y el comportamiento del hilo. Su relación con el tono es principalmente indirecta.',
'UI, SF, título y regularidad del hilo.']),
('UI  Uniformidad de longitud',[
'Qué tan parejas son las longitudes de las fibras. Se calcula relacionando longitud media y UHML.',
'Un UI mayor indica mayor uniformidad de longitud. Un valor bajo no identifica por sí solo la causa.',
'Una mezcla con longitudes desparejas puede dificultar obtener un hilo regular y una apariencia pareja.',
'SF y UHML. No confundir uniformidad de longitud con uniformidad de color.'])], '[1] [2] [3]')
page('Respuesta mecánica y título','Estas propiedades ayudan a entender el hilo que llegará a la máquina.',[
('SF  Fibras cortas',[
'Un índice o estimación de fibras cortas; en HVI suele referirse a menos de 12,7 mm.',
'Un valor mayor indica más fibra corta según el método. No intercambiar resultados de equipos distintos sin verificar equivalencia.',
'Puede acompañar mayor vellosidad, desperdicio o irregularidad, que cambian la apariencia del hilo.',
'UI, UHML y resultados de regularidad y vellosidad del hilo.']),
('STR  Resistencia de la fibra',[
'La fuerza necesaria para romper un haz de fibras, relacionada con su masa lineal; suele expresarse en g/tex.',
'Un valor mayor indica mayor tenacidad del haz bajo las condiciones del ensayo.',
'Ayuda a evaluar el riesgo mecánico del material. No permite calcular directamente la resistencia del hilo ni su tono.',
'ELG, humedad del ensayo y pruebas de resistencia del hilo real.']),
('ELG  Alargamiento a rotura',[
'Cuánto se estira el haz de fibras antes de romperse; normalmente se expresa en porcentaje.',
'Un valor mayor indica más alargamiento antes de la rotura. No mide cuánto recupera después de estirarse.',
'Contribuye al comportamiento mecánico. Su efecto sobre apariencia suele ser indirecto, por continuidad y regularidad del proceso.',
'STR, tensiones y roturas. Evitar usar elasticidad como sinónimo exacto.']),
('Título  Grosor del hilo',[
'La relación entre longitud y masa que describe el grosor del hilo.',
'En Ne, un número mayor indica hilo más fino. En tex ocurre al revés: mayor número significa más grueso.',
'Cambia la estructura, la superficie y la cantidad de fibras por sección; puede modificar la respuesta al teñido.',
'Torsión, MIC, regularidad y construcción del tejido. No comparar bases distintas como si fueran equivalentes.'])], '[1] [2] [3] [5]')
page('Preparación y recorrido','Explican cómo el baño entra en contacto con el hilo y cuánto tiempo actúa.',[
('Torsión  Vueltas del hilo',[
'Las vueltas por unidad de longitud que mantienen unidas las fibras.',
'Más torsión suele compactar más el hilo; comparar siempre junto con título y tipo de hilatura.',
'La estructura cambia cómo entra el líquido y cómo queda distribuido el colorante, y puede afectar el resultado del lavado.',
'Título, humectación y sección del hilo cuando se disponga de ella.']),
('Humectación  Facilidad para mojarse',[
'Qué tan fácil y uniformemente el líquido moja el material.',
'Una prueba lenta o despareja indica dificultad de humectación bajo ese procedimiento.',
'Si partes del hilo se mojan de forma distinta, el teñido puede resultar desigual aun con el baño correctamente analizado.',
'Preparación, ceras o residuos, temperatura, productos humectantes y método de ensayo.']),
('Pick up  Baño retenido',[
'Cuánto líquido queda en el material respecto de su peso seco, normalmente expresado en porcentaje.',
'Mayor pick up significa más líquido retenido. No equivale a mayor concentración del baño.',
'A igual concentración, retener distinta cantidad de líquido puede cambiar el aporte de baño. El resultado depende también de absorción y etapas posteriores.',
'Exprimido, estado de rodillos, velocidad y material. La presión nominal no sustituye una medición de retención.']),
('Velocidad  Ritmo de paso',[
'Cuánto material avanza por unidad de tiempo; confirmar la unidad del registro, habitualmente m/min.',
'Con el mismo recorrido, más velocidad significa menos tiempo en cada tramo de inmersión y exposición al aire.',
'Cambia los tiempos disponibles para mojar, aplicar colorante y oxidar. No existe una regla universal de más lento igual a más oscuro.',
'Cajas activas, recorrido, paradas, humectación y oxidación.'])], '[4] [5] y síntesis técnica del proceso')
page('Mediciones del baño','Son condiciones de una muestra tomada en un punto y una hora determinados.',[
('Índigo  Concentración en g por litro',[
'La cantidad de índigo que informa el método analítico por litro de muestra de baño.',
'Un valor mayor significa mayor concentración según ese método. Confirmar si mide índigo total u otra fracción.',
'Puede cambiar el aporte de colorante, pero no indica cuánto quedó finalmente en el hilo ni su tono después del lavado.',
'Hidro, pH, mV, retención de baño, caja y hora.']),
('Hidro  Agente reductor',[
'En las planillas figura como concentración de hidro. Confirmar si es hidrosulfito residual y cómo se determina.',
'Un valor menor puede reflejar consumo, dilución u otra condición. El ensayo aislado no decide la dosificación.',
'El reductor ayuda a mantener el índigo en una forma soluble que puede aplicarse al hilo.',
'pH, mV, temperatura, reposiciones y hora de muestreo.']),
('pH  Condición ácido alcalina',[
'Qué tan ácida o alcalina es la muestra de baño.',
'Un pH mayor indica mayor alcalinidad. La escala no es lineal y no equivale a gramos de soda.',
'Interviene en la química y el comportamiento del índigo. Un pH parecido no garantiza el mismo resultado de teñido.',
'Hidro, mV, temperatura, calibración y receta validada.']),
('mV  Potencial de oxidación reducción',[
'La lectura eléctrica con la que se sigue la condición reductora u oxidante de la muestra.',
'Con el mismo electrodo, pH y procedimiento, una lectura más negativa suele indicar mayor carácter reductor.',
'Ayuda a controlar el estado del baño; no mide directamente la concentración de índigo ni el azul depositado.',
'Hidro, pH, electrodo de referencia, temperatura y punto de medida. No trasladar límites entre métodos diferentes.'])], '[4] [6] y método analítico a confirmar con el laboratorio')
page('Oxidación y color final','El resultado debe evaluarse sobre el material y en una etapa definida.',[
('Oxidación  Desarrollo del azul',[
'La transformación del índigo reducido y soluble a su forma azul insoluble; aquí se describe una etapa, no un dato HVI.',
'Evaluar la exposición efectiva al aire y la uniformidad. Más tiempo no garantiza siempre un resultado mejor.',
'Permite desarrollar el azul entre etapas de aplicación. Una condición distinta puede cambiar el resultado.',
'Velocidad, recorrido al aire, ventilación, arranques y condición reductora.']),
('mbar  Unidad de presión',[
'Una unidad de presión. El encabezado por sí solo no dice qué presión se registró ni en qué equipo.',
'Antes de interpretar alto o bajo, identificar el sensor, su ubicación y si la lectura es absoluta o relativa.',
'No se puede asociar esa columna al exprimido ni al tono sin saber qué representa. Solo LUCY A la contiene en los archivos recibidos.',
'Diccionario del registro y documentación del equipo.']),
('L a b  Coordenadas del color',[
'En CIELAB, L* describe claridad; a* el eje verde rojo; b* el eje azul amarillo.',
'L* mayor indica más claro. a* positivo va hacia rojo y negativo hacia verde; b* positivo hacia amarillo y negativo hacia azul.',
'Permiten precisar si la muestra es más clara, menos azul o tiene otro matiz. Son datos del material medido.',
'Patrón, etapa, lavado e instrumento. El b* del tejido no equivale al +b del HVI.']),
('Delta E  Diferencia de color',[
'Una cifra que resume la diferencia de color entre muestra y patrón mediante una fórmula definida.',
'Un valor mayor representa una diferencia mayor dentro del mismo método. Indicar la fórmula y tolerancia acordada.',
'Ayuda a comparar muestras; por sí solo no dice si la diferencia es de claridad o de matiz, ni cuál fue su causa.',
'ΔL*, Δa* y Δb*, calculados como muestra menos patrón, y evaluación visual en cabina.'])], '[4] [6] [7] y encabezados de las planillas de planta')
d.add_page_break();d.add_heading('Palabras del sistema y fuentes',1)
d.add_heading('Para identificar correctamente el material',2)
for title,t in [
('NFE','Ingreso de materia prima en el sistema. Contiene los datos del lote que luego pueden copiarse a los consumos.'),
('MIST','Movimiento de consumo de algodón. Usarlo para reconstruir qué materia prima entró a cada lote de hilo.'),
('MISTURA y SEQ','Identifican la mezcla y sus secuencias. Se necesita también la fecha o campaña para evitar cruces históricos.'),
('LOTE_FIAC','Identifica el lote de hilo. No confundir con LOTE de materia prima.'),
('PESO y QTDE','PESO permite ponderar por kilos; QTDE informa cantidad de fardos. No son intercambiables.'),
('Rolada y plegador','Identifican producción y ayudan a vincular laboratorio con la muestra. Agregar rollo y metros cuando se conozcan.'),
('Manta y colcha','Manta es el conjunto de hilos paralelos en la línea. Colcha es el conjunto de muestras lavadas para comparar apariencia.')]:
 p=d.add_paragraph();r=p.add_run(title+'  ');r.bold=True;r.font.color.rgb=RGBColor.from_string('6D28D9');p.add_run(t)
d.add_heading('Fuentes técnicas',2)
refs=[
('[1] USDA  Cotton Classing Services','https://www.ams.usda.gov/services/grading/cotton-classing'),
('[2] Delhom y colaboradores  The Classification of Cotton  2020','https://www.cotton.org/journal/2020-24/4/upload/JCS24-189.pdf'),
('[3] Uster  Description of all quality parameters  2014','https://www.uster.com/fileadmin/user_upload/SE-562_Description_of_all_quality_parameters_measured_by_UT_fiber_and_yarn_testing_equipment_1.pdf'),
('[4] CottonWorks  Denim Construction','https://cottonworks.com/learning-hub/denim/denim-construction/'),
('[5] CottonWorks  Denim Basics','https://cottonworks.com/learning-hub/denim/denim-basics/'),
('[6] RedElec  Reduction of indigo','https://www.redelec.ch/en/technology-en-2/applications-en/reduction-of-indigo.html'),
('[7] Konica Minolta  Color Spaces','https://sensing.konicaminolta.us/us/learning-center/color-measurement/color-spaces/')]
for a,b in refs:
 p=text(a,True);p.paragraph_format.space_after=Pt(1);p.runs[0].font.size=Pt(8.5)
 p=text(b,False,'315777');p.paragraph_format.space_after=Pt(4);p.runs[0].font.size=Pt(8)
text('Contexto local: vista analisis calidad fibra, documentación Benninger y planillas históricas aportadas por el usuario. Las explicaciones de efectos son orientativas; no se asignan límites universales ni correcciones automáticas. Consultar al laboratorio ante un valor incoherente.').runs[0].font.size=Pt(9)
d.core_properties.title='Diccionario de HVI y teñido índigo';d.core_properties.author='';d.core_properties.subject='Versión 2 de consulta rápida para producción y laboratorio'
d.save(out/'Diccionario_visual_HVI_Indigo_v2.docx');print('DOCX creado')
