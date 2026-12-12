from pathlib import Path
import zipfile, hashlib, json, re, csv

ROOT = Path(__file__).parent
original = ROOT/'Stock_CPF_original.xlsm'
native = ROOT/'Stock_CPF_native_build.xlsm'
final = ROOT/'Stock_CPF_refactor_revision.xlsm'
def digest(data): return hashlib.sha256(data).hexdigest()
with zipfile.ZipFile(original) as old, zipfile.ZipFile(native) as new, zipfile.ZipFile(final,'w') as out:
    vba = new.read('xl/vbaProject.bin')
    for info in old.infolist():
        out.writestr(info, vba if info.filename == 'xl/vbaProject.bin' else old.read(info.filename))
with zipfile.ZipFile(original) as old, zipfile.ZipFile(final) as new:
    assert set(old.namelist()) == set(new.namelist())
    changed = [name for name in old.namelist() if old.read(name) != new.read(name)]
    assert changed == ['xl/vbaProject.bin'], changed
    assert new.testzip() is None
    checks = {'changed_parts':changed,'all_other_parts_byte_identical':True,'zip_crc_ok':True,
              'original_sha256':digest(original.read_bytes()),'final_sha256':digest(final.read_bytes())}
    (ROOT/'package-verification.json').write_text(json.dumps(checks,indent=2),encoding='utf-8')

pattern = re.compile(r'(?im)^(?:(?:Public|Private)\s+)?(?:Sub|Function)\s+(\w+)\b[^\n]*\n.*?^End (?:Sub|Function)\s*$',re.S|re.M)
rows=[]
protected = {'Ingresos_DMP','Crear_Tabla_tb_ENTRADAS_DMP','Salidas_DMP','Crear_Tabla_tb_SALIDAS_DMP',
             'Exportar_Entradas_A_tb_Salidas_CPF','Actualizar','Id_Iniciar_frm_clicked','id_Entradas','id_Salidas','id_TEST_SGS_clicked'}
for p in sorted((ROOT/'original-vba').glob('*')):
    if p.suffix not in ['.bas','.cls','.frm']: continue
    old = p.read_text(encoding='cp1252')
    newpath = ROOT/'refactored-vba'/p.name
    new = newpath.read_text(encoding='utf-8') if newpath.exists() else old
    news = {m[1]:m[0] for m in pattern.finditer(new)}
    found=False
    for m in pattern.finditer(old):
        found=True
        tables=sorted(set(re.findall(r'(?i)\btb_[A-Za-z_0-9]+',m[0])))
        excluded = p.stem.startswith('mod_SQL_Update_') or m[1] in protected
        if excluded: assert m[0] == news[m[1]], (p.name,m[1])
        status = 'Conservada: Access/importacion' if excluded else 'Refactorizada' if news.get(m[1]) != m[0] else 'Conservada'
        if p.stem.startswith('Módulo'): status='Conservada: macro grabada sin invocacion identificada'
        rows.append({'modulo':p.stem,'procedimiento':m[1],'linea_original':old[:m.start()].count('\n')+1,
                     'estado':status,'tablas':'; '.join(tables),'lineas':len(m[0].splitlines())})
    if not found:
        rows.append({'modulo':p.stem,'procedimiento':'(sin procedimientos)','linea_original':'','estado':'Sin logica ejecutable','tablas':'','lineas':0})
with (ROOT/'inventario_macros.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=rows[0]);writer.writeheader();writer.writerows(rows)
stats={'componentes_originales':len([p for p in (ROOT/'original-vba').glob('*') if p.suffix in ['.bas','.cls','.frm']]),
       'procedimientos_originales':sum(r['procedimiento']!='(sin procedimientos)' for r in rows),
       'procedimientos_refactorizados':sum(r['estado']=='Refactorizada' for r in rows),
       'procedimientos_preservados_access':sum(r['estado']=='Conservada: Access/importacion' for r in rows)}
(ROOT/'audit-stats.json').write_text(json.dumps(stats,indent=2),encoding='utf-8')
print(json.dumps(stats)); print('Only vbaProject.bin changed; all worksheet and UI package parts byte-identical.')
