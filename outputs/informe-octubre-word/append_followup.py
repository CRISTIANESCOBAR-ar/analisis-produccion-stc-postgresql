from docx import Document
from docx.shared import Cm, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from pathlib import Path
src=Path('C:/stc-produccion-v2/outputs/Informe_octubre_2026_Open_End_revisado.docx')
out=Path('C:/stc-produccion-v2/outputs/Informe_octubre_2026_Open_End_con_seguimiento.docx')
image=Path('C:/Users/crist/AppData/Local/Temp/codex-clipboard-c7634d5f-943a-436a-b9dd-8ad35b0dadb5.png')
doc=Document(src)
doc.add_page_break()
doc.add_heading('Seguimiento del título y uso del algodón',level=1)
p=doc.add_paragraph();p.add_run('Controlar el título evita entregar más fibra por metro de hilo que la prevista en la especificación.').bold=True
for text in [
 'La aplicación de seguimiento de laboratorio se desarrolló inicialmente para mantener el título Ne dentro de los parámetros del objetivo. Este control también protege el uso del algodón, la materia prima de mayor costo de la hilandería: para una misma longitud, un Ne inferior al nominal representa un hilo más grueso y una mayor masa de fibra entregada.',
 'La serie de OE 7 para Ne 10 muestra numerosos registros iniciales por debajo del objetivo y una concentración posterior más cercana a Ne 10, aunque persisten valores fuera de tolerancia. Producir más grueso de lo especificado supone aportar más algodón por metro. El seguimiento permite detectar ese exceso y orientar los ajustes hacia el título objetivo.',
 'La diferencia estimada de 4.374 kg de octubre tiene un sentido favorable en términos de masa por longitud: el título medido indica menos algodón en el hilo que el calculado con el Ne nominal. Esto no equivale a un ahorro histórico comprobado de 4.374 kg ni demuestra que todo el efecto sea atribuible a la aplicación. El beneficio operativo consiste en evitar excesos de fibra y sostener el título dentro de la tolerancia de ±1,5 %, sin buscar un hilo más fino fuera de especificación.'
]:doc.add_paragraph(text)
p=doc.add_paragraph();p.paragraph_format.space_before=Pt(7);p.paragraph_format.space_after=Pt(5)
r=p.add_run('Evolución del título medido en OE 7 para Ne nominal 10');r.bold=True;r.font.size=Pt(10)
p.paragraph_format.keep_with_next=True
p=doc.add_paragraph();p.alignment=WD_ALIGN_PARAGRAPH.CENTER;p.paragraph_format.space_after=Pt(5)
p.add_run().add_picture(str(image),width=Cm(17))
p=doc.add_paragraph('Serie mostrada del 29/10/2025 al 31/10/2026. La línea verde identifica el objetivo Ne 10; las líneas rojas punteadas marcan la tolerancia ±1,5 %. El gráfico ilustra un caso de seguimiento y no cuantifica por sí solo el ahorro mensual de toda la hilandería.')
p.paragraph_format.space_after=Pt(0)
for r in p.runs:r.font.size=Pt(9)
doc.save(out)
print(out)
