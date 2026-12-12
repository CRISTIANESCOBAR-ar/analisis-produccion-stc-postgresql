"""Print setup and calculated-column metadata missing in artifact-tool's API."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import xml.etree.ElementTree as ET
folder=Path(__file__).parent
file=folder/'Spot_Check_Facundo_0565506.xlsx'
layout=json.loads((folder/'layout.json').read_text())
ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
ET.register_namespace('x',ns)
def tag(name):return '{'+ns+'}'+name
with ZipFile(file) as z:entries={n:z.read(n) for n in z.namelist()}
wb=ET.fromstring(entries['xl/workbook.xml'])
dn=ET.SubElement(wb,tag('definedNames'))
for i,(sheet,area) in enumerate([(layout['summaryName'],'$A$1:$N$38'),(layout['cardsName'],'$A$1:$M$'+str(layout['plan'][-1]['footer']+6))]):
    ET.SubElement(dn,tag('definedName'),{'name':'_xlnm.Print_Area','localSheetId':str(i)}).text=f"'{sheet}'!{area}"
ET.SubElement(wb,tag('calcPr'),{'calcId':'191029','fullCalcOnLoad':'1','forceFullCalc':'1'})
entries['xl/workbook.xml']=ET.tostring(wb,encoding='utf-8',xml_declaration=True)
for i in [1,2]:
    name=f'xl/worksheets/sheet{i}.xml';s=ET.fromstring(entries[name])
    pr=s.find(tag('sheetPr'))
    if pr is None:pr=ET.Element(tag('sheetPr'));s.insert(0,pr)
    ET.SubElement(pr,tag('pageSetUpPr'),{'fitToPage':'1'})
    views=s.find(tag('sheetViews'))
    if views is not None:
        for v in views:v.set('showGridLines','0')
    insert=len(s)
    for j,e in enumerate(s):
        if e.tag in [tag('tableParts'),tag('extLst')]:insert=j;break
    s.insert(insert,ET.Element(tag('pageMargins'),{'left':'0.3','right':'0.3','top':'0.3','bottom':'0.3','header':'0.15','footer':'0.15'}))
    s.insert(insert+1,ET.Element(tag('pageSetup'),{'paperSize':'9','orientation':'landscape','fitToWidth':'1','fitToHeight':'1' if i==1 else '0'}))
    if i==2:
        breaks=ET.Element(tag('rowBreaks'),{'count':'17','manualBreakCount':'17'})
        for p in layout['plan'][1:]:ET.SubElement(breaks,tag('brk'),{'id':str(p['top']-2),'min':'0','max':'16383','man':'1'})
        s.insert(insert+2,breaks)
    entries[name]=ET.tostring(s,encoding='utf-8',xml_declaration=True)
cards=ET.fromstring(entries['xl/worksheets/sheet2.xml'])
cells={c.get('r'):c for c in cards.iter(tag('c'))}
for p in layout['plan']:
    name=next(n for n in entries if n.startswith('xl/tables/') and n.endswith('.xml') and ET.fromstring(entries[n]).get('name')==p['tableName'])
    table=ET.fromstring(entries[name]);col=list(table.find(tag('tableColumns')))[6]
    ET.SubElement(col,tag('calculatedColumnFormula')).text=cells['M'+str(p['start'])].find(tag('f')).text
    entries[name]=ET.tostring(table,encoding='utf-8',xml_declaration=True)
temp=file.with_suffix('.tmp.xlsx')
with ZipFile(temp,'w',ZIP_DEFLATED) as z:
    for name,data in entries.items():z.writestr(name,data)
temp.replace(file)
import openpyxl
w=openpyxl.load_workbook(file,data_only=False)
assert w.sheetnames==[layout['summaryName'],layout['cardsName']]
assert len(w.worksheets[1].tables)==18
assert len(w.worksheets[1].row_breaks.brk)==17
assert all(t.tableColumns[-1].calculatedColumnFormula is not None for t in w.worksheets[1].tables.values())
assert not [(s.title,c.coordinate,c.value) for s in w for row in s for c in row if c.data_type=='e']
v=openpyxl.load_workbook(file,data_only=True);s=v.worksheets[0]
assert s['E30'].value==129 and s['F30'].value==129
assert s['H30'].value in [None,''] and s['N30'].value=='Pendiente'
assert sum(s.cell(r,3).value for r in range(12,30))==1962
print('Final XLSX verified: 2 sheets, 18 expandable tables, native calculated columns, 17 page breaks, 129 source points, no audit results or formula errors.')
