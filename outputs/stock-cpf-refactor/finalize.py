from pathlib import Path
import re, json, zipfile, hashlib
import openpyxl

root=Path(__file__).parent
original=root/'original-vba'
verified=root/'verified-vba'
pattern=re.compile(r'(?im)^(?:(?:Public|Private)\s+)?(?:Sub|Function)\s+(\w+)\b[^\n]*\n.*?^End (?:Sub|Function)\s*$',re.S|re.M)
protected={'Ingresos_DMP','Crear_Tabla_tb_ENTRADAS_DMP','Salidas_DMP','Crear_Tabla_tb_SALIDAS_DMP',
           'Exportar_Entradas_A_tb_Salidas_CPF','Actualizar','Id_Iniciar_frm_clicked','id_Entradas','id_Salidas','id_TEST_SGS_clicked'}
verified_names=[]
for p in original.glob('*'):
    if p.suffix not in ['.bas','.cls','.frm']: continue
    v=verified/p.name
    assert v.exists(),p.name
    old=p.read_text(encoding='cp1252'); new=v.read_text(encoding='cp1252')
    if p.stem.startswith('mod_SQL_Update_') or p.stem.startswith('Módulo') or p.suffix in ['.cls','.frm']:
        assert old==new, p.name
    oldprocs={m[1]:m[0].rstrip() for m in pattern.finditer(old)}
    newprocs={m[1]:m[0].rstrip() for m in pattern.finditer(new)}
    for name in protected:
        if name in oldprocs:
            assert oldprocs[name]==newprocs[name],(p.name,name)
            verified_names.append(p.stem+'.'+name)
hashes=json.loads((root/'source-hashes.json').read_text(encoding='utf-8-sig'))
assert hashes['Original']==hashes['Backup'],'Original changed'
log=(root/'native-tests.txt').read_text(encoding='utf-8-sig')
assert 'PASS: 24 independent checks' in log
assert 'PASS: 7 empty-data checks' in log
results=[l for l in log.splitlines() if '| seconds=' in l]
assert len(results)==40,len(results)
assert all('restored=Verdadero' in l for l in results)
assert all(' | OK | ' in l for l in results if not l.startswith('EXPECTED'))
populated=openpyxl.load_workbook(root/'Stock_CPF_test_populated.xlsm',read_only=True,data_only=True)
empty=openpyxl.load_workbook(root/'Stock_CPF_test_only.xlsm',read_only=True,data_only=True)
assert populated['Stock_CPF']['H9'].value==2500
assert empty['Stock_CPF']['D7'].value==0
# Inspect only cells authored by the new queries, separately from legacy formulas.
authored={'Stock_CPF':['B9','D9','G9','H9'],'Stock_HVI':['C6','C7','D12','E12','F12','F13','F14'],
          'CARTEL':['L2','B4','D12','H12','B22','B32','B42'],
          'Stock Resumen':['D8','E8','G8','H8','I8','J8','K11','L11','M14','N14'],
          'Ingresos':['F7','I7','F8','I8'],'Salidas':['C7','G7','C8','G8','D9'],
          'Color Por Mezcla':['B8','I8'],'CONSUMOS DENIM':['F7','G7','H7']}
errors=[]
for s,cs in authored.items():
    for c in cs:
        if populated[s][c].data_type=='e':errors.append((s,c,populated[s][c].value))
assert not errors, errors
proof={'original_unchanged':True,'protected_exported_procedures':verified_names,
       'all_five_import_modules_identical':True,'legacy_modules_and_document_classes_identical':True,
       'native_calls':40,'restored_state_on_all_calls':True,'independent_value_checks':24,'empty_checks':7,
       'expected_errors':['ambiguous NF','missing database'],'authored_cell_error_scan':errors,
       'complete_project_compilation':'Blocked by preserved private calls in Actualizar; tests isolate this procedure only in disposable copy',
       'real_database_validation':'Unavailable: incompatible stock table and missing source/derived tables'}
(root/'verificacion_final.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2),encoding='utf-8')
with zipfile.ZipFile(root/'Revision_macros_CPF.zip','w',zipfile.ZIP_DEFLATED) as z:
    for name in ['Informe_refactorizacion.txt','inventario_macros.csv','native-tests.txt','cambios-vba.diff','access-schema.txt','verificacion_final.json','package-verification.json']:
        z.write(root/name,name)
    for p in (root/'refactored-vba').glob('*'):
        native_source=verified/p.name
        assert native_source.exists(),p.name
        z.write(native_source,'VBA/'+p.name)
print('Verified preserved source, 40 native calls, 31 value/empty checks, two expected errors, and unchanged original.')
print('Final deliverables:', 'Stock_CPF_refactor_revision.xlsm', 'Informe_refactorizacion.txt', 'Revision_macros_CPF.zip')
