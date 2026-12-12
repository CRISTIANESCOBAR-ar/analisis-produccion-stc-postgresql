from pathlib import Path
from zipfile import ZipFile
import xml.etree.ElementTree as E
from pypdf import PdfReader
p=Path(__file__).resolve().parents[1]
ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with ZipFile(p/'Respaldo_Cierre_Calidad_Noviembre_2026.xlsx') as z:
    strings=[]
    if 'xl/sharedStrings.xml' in z.namelist():
        strings=[''.join(x.itertext()) for x in E.fromstring(z.read('xl/sharedStrings.xml'))]
    root=E.fromstring(z.read('xl/worksheets/sheet4.xml'))
    for address in ('B6','B8'):
        c=root.find(f'.//m:c[@r="{address}"]',ns)
        v=c.find('m:v',ns)
        value=strings[int(v.text)] if c.get('t')=='s' else (v.text if v is not None else ''.join(c.itertext()))
        print('Partida',address,repr(value),'tipo',c.get('t'))
    root=E.fromstring(z.read('xl/worksheets/sheet1.xml'))
    for address in ('C9','C10','C16','K26','C28'):
        c=root.find(f'.//m:c[@r="{address}"]',ns)
        print('Resumen',address,'formula',c.find('m:f',ns).text,'valor',c.find('m:v',ns).text)
pdf=p.parents[1]/'output/pdf/Informe_Cierre_Calidad_Noviembre_2026.pdf'
r=PdfReader(pdf)
assert len(r.pages)==4
assert '1.066.936,99' in r.pages[0].extract_text()
print('PDF 4 paginas verificado')
