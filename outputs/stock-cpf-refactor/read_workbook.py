from pathlib import Path
import json, zipfile
import openpyxl

root = Path(__file__).parent
wb = openpyxl.load_workbook(root / 'Stock_CPF_original.xlsm', read_only=False, data_only=False, keep_vba=True)
data = {}
for ws in wb:
    cells = []
    for row in ws:
        for c in row:
            if c.value is not None:
                cells.append({'cell': c.coordinate, 'value': c.value, 'type': c.data_type})
    data[ws.title] = {'cells': cells, 'merges': list(map(str, ws.merged_cells.ranges))}
(root/'workbook_cells.json').write_text(json.dumps(data, ensure_ascii=False, indent=2, default=str), encoding='utf-8')
for name in ['Menu', 'Stock_CPF', 'Stock_HVI', 'Stock Resumen', 'Resumen CALIDAD', 'CARTEL']:
    print('\n' + name)
    for c in data[name]['cells']:
        row = int(''.join(filter(str.isdigit, c['cell'])))
        if row < 18 or name == 'Stock_HVI':
            print(c['cell'], '=', c['value'])
with zipfile.ZipFile(root/'Stock_CPF_original.xlsm') as z:
    for n in z.namelist():
        if 'customUI' in n and n.endswith('.xml'):
            (root/Path(n).name).write_bytes(z.read(n))
