"""Refactor only the reporting procedures. Never rewrite Access import procedures."""
from pathlib import Path
import re, json, hashlib, difflib

ROOT = Path(__file__).parent
ORIG = ROOT/'original-vba'
OUT = ROOT/'refactored-vba'
cells = json.loads((ROOT/'workbook_cells.json').read_text(encoding='utf-8'))

def read(name):
    return (ORIG/(name+'.bas')).read_text(encoding='cp1252')

def write(name, code):
    (OUT/(name+'.bas')).write_text(code, encoding='utf-8')

def procedures(code):
    return list(re.finditer(r'(?im)^(?:(?:Public|Private)\s+)?(?:Sub|Function)\s+(\w+)\b[^\n]*\n.*?^End (?:Sub|Function)\s*$', code, re.S|re.M))

def replace_proc(code, name, replacement):
    for p in procedures(code):
        if p[1].lower() == name.lower():
            return code[:p.start()]+replacement.rstrip()+ '\n' +code[p.end():]
    return code+'\n'+replacement.rstrip()+'\n'

def guard(p):
    """Scope owns ADO objects and Excel state, including all early-exit paths."""
    name = re.search(r'(?:Sub|Function)\s+(\w+)', p)[1]
    first, body = p.split('\n', 1)
    body = re.sub(r'^End Sub\s*$', '', body, flags=re.M).rstrip()
    body = re.sub(r'(?im)^\s*Application.ScreenUpdating\s*=\s*(True|False)\s*$', '', body)
    body = re.sub(r'(?im)^\s*On Error GoTo 0\s*$', '\n    On Error GoTo CPF_Fail', body)
    body = re.sub(r'(?im)^\s*On Error Resume Next\s*$', '\n    On Error GoTo CPF_Fail', body)
    body = re.sub(r'(?im)^.*\.PrintQuality = .*$', '', body)
    body = re.sub(r'(?i)\bExit Sub\b', 'GoTo CPF_Exit', body)
    # Use a shared validated, read-only connection and remove irrelevant XLSX prerequisites.
    body = re.sub(r'(?ims)^\s*CarpetaArchivos = wks_Menu.Range\("D7"\).Value.*?^\s*ConAccess.Open[^\n]*\n\s*"Data Source="[^\n]*', '\n    Set ConAccess = CPF_OpenRead(ThisWorkbook)\n    cpfContext.Track ConAccess', body)
    body = body.replace('adOpenKeyset, adLockOptimistic', 'adOpenStatic, adLockReadOnly')
    body = re.sub(r'(?im)^(\s*Set (\w+) = New ADODB.Recordset)\s*$', lambda m:m[0]+'\n    cpfContext.Track '+m[2]+'\n    '+m[2]+'.CursorLocation = adUseClient', body)
    # Integer counters cannot address more than 32767 rows. Earlier comma declarations were Variants.
    body = re.sub(r'(?im)^(Dim [^\n]+) As Integer$', lambda m:m[1]+' As Long', body)
    # Correct explicitly selected R1C1 assignment rather than relying on Value's coercion.
    body = re.sub(r'(?im)(\.Range\([^\n]+\))\.Value = ("=.+)$', r'\1.FormulaR1C1 = \2', body)
    return first+'''
    Dim cpfContext As CPF_Context
    Dim cpfError As Long, cpfDescription As String
    On Error GoTo CPF_Fail
    Set cpfContext = New CPF_Context
'''+body+f'''
    GoTo CPF_Exit
CPF_Fail:
    cpfError = Err.Number: cpfDescription = Err.Description
CPF_Exit:
    Set cpfContext = Nothing
    If cpfError <> 0 Then Err.Raise cpfError, "{name}", cpfDescription
End Sub
'''

def common_transforms(code):
    # Data-only refresh: never delete Excel rows or shift unrelated formulas/objects.
    ownership = {'wks_Denim':(7,'AO'), 'wks_Consumos':(6,'N'), 'wks_Misturas':(6,'N'),
                 'wks_Entradas':(7,'Q'), 'wks_Salidas':(7,'S'), 'wks_CPF_vs_SGS':(7,'K'), 'wks_Color':(8,'M')}
    for ws,(row,col) in ownership.items():
        pattern = r'(With '+ws+r'\s*\n)\s*\.Rows\("\d+:\d+"\).Delete[^\n]*'
        code = re.sub(pattern, r'\1        CPF_ClearData '+ws+', '+str(row)+', "'+col+'"', code)
    code = code.replace('rs_Denim.MoveFirst','If Not rs_Denim.EOF Then rs_Denim.MoveFirst')
    # SQL uses an inclusive start and the exclusive first instant of the next month.
    code = re.sub(r'Fecha_Inicial = (?:CDate\()?Month\(Mes\).*', 'Fecha_Inicial = CPF_SqlDate(CPF_MonthStart(Mes))', code)
    code = re.sub(r'Fecha_Final = Month\(Mes\).*', 'Fecha_Final = CPF_SqlDate(DateAdd("m", 1, CPF_MonthStart(Mes)))', code)
    code = re.sub(r'(?i)(\)?)<=#(" & Fecha_Final)', r'\1<#\2', code)
    # Guard rates in authored procedure formulas while keeping supplied 0..100 units.
    lines = []
    for line in code.splitlines():
        if 'FormulaR1C1 = "=' in line and '/' in line and not line.lstrip().startswith("'"):
            left,rhs = line.split('FormulaR1C1 = ',1)
            if not rhs.startswith('"=IFERROR('):
                line = left+'FormulaR1C1 = "=IFERROR(" & Mid$('+rhs+', 2) & ",""n.a."")"'
        lines.append(line)
    return '\n'.join(lines)+'\n'

# Preserve the worksheet's actual summary/cartel formulas instead of the broken example implementation.
stock = (OUT/'mod_SQL_Consulta_STOCK.bas').read_text(encoding='utf-8').split('\nPublic Sub CPF_UpdateStockViews')[0]
view = ['Public Sub CPF_UpdateStockViews(ByVal lastRow As Long)', '    Dim rowEnd As Long',
        '    rowEnd = lastRow', '    If rowEnd < 7 Then rowEnd = 7']
for sheet in ['Resumen CALIDAD','Stock Resumen','CARTEL']:
    for c in cells[sheet]['cells']:
        value = c['value']
        rate_cells = ({f'{col}{r}' for col in ['D','H'] for r in range(7,15)} if sheet == 'Resumen CALIDAD' else
                      {f'{col}{r}' for col in ['H','J','L'] for r in range(7,14)} | {f'{col}{r}' for col in ['F','J','L'] for r in [17,18]} if sheet == 'Stock Resumen' else set())
        if not isinstance(value,str) or not value.startswith('=') or ('Stock_CPF!' not in value and c['cell'] not in rate_cells):
            continue
        # Only the stock-dependent areas owned by this module.
        value = re.sub(r'\$34\b', '$" & rowEnd & "', value.replace('"','""'))
        if sheet == 'CARTEL':
            value = '=IFERROR('+value[1:]+',""Sin ingreso"")'
        elif '/' in value:
            value = '=IFERROR('+value[1:]+',""n.a."")'
        view.append(f'    ThisWorkbook.Worksheets("{sheet}").Range("{c["cell"]}").Formula = "{value}"')
view += ['    CPF_UpdateHVI lastRow', 'End Sub']
write('mod_SQL_Consulta_STOCK', stock+'\n'+'\n'.join(view)+'\n')

readonly = ['mod_SQL_Consulta_DENIM','mod_SQL_Consulta_VENTA','mod_SQL_Consulta_MISTURAS',
            'mod_SQL_Consulta_MOVIMIENTOS','mod_SQL_Consulta_CONSUMOS_DMP','mod_SQL_Color_MEZCLAS',
            'mod_SQL_Entradas_DMP_Mes','mod_SQL_Salidas_DMP_Mes','mod_SQL_SGS']
protected_procs = {'Ingresos_DMP','Crear_Tabla_tb_ENTRADAS_DMP','Salidas_DMP','Crear_Tabla_tb_SALIDAS_DMP',
                   'Exportar_Entradas_A_tb_Salidas_CPF'}
for mod in readonly:
    code = read(mod)
    for p in reversed(procedures(code)):
        if p[1] in protected_procs: continue
        new = common_transforms(p[0])
        new = guard(new)
        code = code[:p.start()]+new+code[p.end():]
    # Only counters shared by reporting routines; Access writers do not use these variables.
    code = code.replace('Dim INGRESOS As Integer','Dim INGRESOS As Long').replace('Dim EGRESOS As Integer','Dim EGRESOS As Long')
    if mod in ['mod_SQL_Consulta_DENIM','mod_SQL_Consulta_VENTA']:
        dest = 'DENIM' if mod.endswith('DENIM') else 'VENTA'
        # Reload persisted selection after a VBA reset, avoiding mixture 0000000000.
        code = code.replace('MX = Format(MX_'+dest+', "0000000000")', 'MX = Format(ThisWorkbook.Worksheets("Menu").Range("'+('D21' if dest=='DENIM' else 'D23')+'").Value2, "0000000000")')
        # Sum repeated mixture-lot rows before the join so they do not multiply stock.
        code = code.replace('"tb_MISTURAS.[QTDE] "','"Sum(tb_MISTURAS.[QTDE]) AS [QTDE] "')
        code = code.replace('str_MX = str_MX & "tb_MISTURAS.[MISTURA ]=""" & MX & """) "',
                            'str_MX = str_MX & "tb_MISTURAS.[MISTURA ]=""" & MX & """ GROUP BY tb_MISTURAS.[MISTURA ], tb_MISTURAS.[LOTE]) "')
        # Reserve a single blank data row for zero-record totals, avoiding inverse/self references.
        code = code.replace('Entradas = rs_Denim.RecordCount + 6','Entradas = Application.Max(7, rs_Denim.RecordCount + 6)')
        # Formula writes become two bulk assignments instead of per-row COM traffic.
        block = r'        With wks_Denim\s*\n\s*\.Range\("K" & i\).*?        End With'
        code = re.sub(block, '', code, flags=re.S)
        marker = '    Grado_Anterior = ""'
        code = code.replace(marker, '''    If Not rs_Denim.BOF Then
        wks_Denim.Range("K7:K" & Entradas).FormulaR1C1 = "=RC[-2]-RC10"
        wks_Denim.Range("L7:AO" & Entradas).FormulaR1C1 = "=RC[-1]-RC10"
    End If
'''+marker)
    if mod == 'mod_SQL_Consulta_MISTURAS':
        code = code.replace('Entradas = rs_Mistura.RecordCount + 5','Entradas = Application.Max(6, rs_Mistura.RecordCount + 5)')
        code = code.replace('Entradas_VENTA = rs_Mistura.RecordCount','Entradas_VENTA = Application.Max(1, rs_Mistura.RecordCount)')
        code = code.replace('.FontStyle = "Negrita"','.Bold = True')
    if mod == 'mod_SQL_Consulta_MOVIMIENTOS':
        code = code.replace('Consumos = rs.RecordCount + 5','Consumos = Application.Max(6, rs.RecordCount + 5)')
        # On empty input AVERAGE is undefined; weight per bale is total kilograms / total bales.
        code = code.replace('"=SUBTOTAL(1,R6C7:R" & Consumos & "C7)"','"=IFERROR(RC[-1]/RC[1],""n.a."")"')
    if mod == 'mod_SQL_SGS':
        code = code.replace('Dim Mes, Fecha_Inicial, Fecha_Final As Date','Dim Mes As Variant, Fecha_Inicial As String, Fecha_Final As String')
        code = code.replace('Registros = rs.RecordCount + 6','Registros = Application.Max(7, rs.RecordCount + 6)')
        # Reject ambiguous many-to-many reconciliation rather than multiplying balances.
        for p in procedures(code):
            if p[1] == 'Entradas_SGS':
                body = p[0].replace('    rs.Open str, ConAccess, adOpenStatic, adLockReadOnly, adCmdText',
                    '    CPF_RequireUniqueNF ConAccess, str_CPF\n    CPF_RequireUniqueNF ConAccess, str_SGS\n    rs.Open str, ConAccess, adOpenStatic, adLockReadOnly, adCmdText')
                body = body.replace('.Range("H5").FormulaR1C1 = "=+RC[-2]-RC[-1]"',
                    '.Range("H5").FormulaR1C1 = "=IF(COUNT(R7C7:R" & Registros & "C7)<COUNTA(R7C2:R" & Registros & "C2),""Sin correspondencia"",RC[-2]-RC[-1])"')
                body = body.replace('.Range("K5").FormulaR1C1 = "=+RC[-2]-RC[-1]"',
                    '.Range("K5").FormulaR1C1 = "=IF(COUNT(R7C10:R" & Registros & "C10)<COUNTA(R7C2:R" & Registros & "C2),""Sin correspondencia"",RC[-2]-RC[-1])"')
                code = replace_proc(code,p[1],body)
                break
    if mod == 'mod_SQL_Color_MEZCLAS':
        code = code.replace('    Pg_Ant = 8','    Pg_Ant = -1')
        code = code.replace('    str_M = str_M & "(SELECT "','    str_M = str_M & "SELECT "') if False else code
        # Read RGB values as Longs; never let an unknown color inherit the preceding point.
        code = code.replace('    For i = 8 To Mezclas\n        \n        Color =', '    For i = 8 To Mezclas\n        Color_Relleno = RGB(200, 200, 200)\n        Color_Linea = RGB(0, 0, 0)\n        Color =')
        open_line = '    rs.Open str_MSD, ConAccess, adOpenStatic, adLockReadOnly, adCmdText'
        code = code.replace(open_line,open_line+'''
    If rs.EOF Then
        CPF_ClearData wks_Color, 8, "M"
        wks_Color.Range("D5:G5").ClearContents
        Graf.SeriesCollection(1).Values = Array(CVErr(xlErrNA))
        Graf.SeriesCollection(1).XValues = Array("")
        GoTo CPF_Exit
    End If
''')
        # Calendar selector refers to the first entry into production, as in the existing commented filter.
        code = code.replace('    str_MSD = str_MSD & "ORDER BY "', '''    str_MSD = str_MSD & "WHERE CDate(MF.DT_ENTRADA_PROD)>=#" & Fecha_Inicial & "# "
    str_MSD = str_MSD & "AND CDate(MF.DT_ENTRADA_PROD)<#" & CPF_SqlDate(DateAdd("m",1,CPF_MonthStart(Mes))) & "# "
    str_MSD = str_MSD & "ORDER BY "''')
        # Month date and RGB variables were Variants before; explicitly avoid 16-bit counters.
        code = code.replace('Dim Mes, Fecha_Inicial As Variant','Dim Mes As Variant, Fecha_Inicial As String')
        code = code.replace('Val(Right(tb_MOVIMIENTOS.[MISTURA], 2))','Val(tb_MOVIMIENTOS.[MISTURA])')
    if mod in ['mod_SQL_Entradas_DMP_Mes','mod_SQL_Salidas_DMP_Mes']:
        is_in = mod == 'mod_SQL_Entradas_DMP_Mes'
        proc = 'SQL_Consulta_Entradas_Calidad' if is_in else 'SQL_Consulta_Salidas_Calidad'
        table = 'tb_ENTRADAS_DMP' if is_in else 'tb_SALIDAS_DMP'
        for p in procedures(code):
            if p[1] != proc: continue
            body = p[0]
            body = body.replace('Dim rng As Range','Dim rng As Range\nDim cpfGrades As Object, cpfGradeKey As String, cpfGradeCol As Long, cpfGradeNames As Variant')
            # Each grade aggregate must have exactly the same grain as the main report.
            select_marker = '    str = str & "'+table+'.[ING] AS [ENTRADA], "' if is_in else '    str = str & "Right(tb_SALIDAS_DMP.[NF], 5) AS [NF], "'
            addition = '    str = str & "'+table+'.[DATA_MOVIMENTO], '+table+'.['+('PRODUTOR' if is_in else 'DESTINO')+'], "\n'
            body = body.replace(select_marker,addition+select_marker)
            group_marker = '    str = str & "'+table+'.['+('ING' if is_in else 'NF')+'], "'
            body = body.replace(group_marker,addition+group_marker)
            if not is_in:
                body = body.replace('Right(tb_SALIDAS_DMP.[NF], 5) AS [NF]','tb_SALIDAS_DMP.[NF] AS [NF]')
            open_line = '    rs.Open str, ConAccess, adOpenStatic, adLockReadOnly, adCmdText'
            init = '\n    Set cpfGrades = CPF_GradeIndex(rs, '+('True' if is_in else 'False')+')\n    cpfGradeNames = Array("C", "C 1/4", "C 1/2", "C 3/4", "D", "D 1/4", "D 1/2", "D 3/4")\n'
            ws = 'wks_Entradas' if is_in else 'wks_Salidas'
            counter = 'INGRESOS' if is_in else 'EGRESOS'
            init += '    '+counter+' = Application.Max(0, CPF_LastRow('+ws+', "B", "'+('Q' if is_in else 'S')+'", 6) - 6)\n'
            body = body.replace(open_line,open_line+init)
            if is_in:
                key = 'CPF_Key(CDbl(CDate(wks_Entradas.Cells(i, "B").Value)), ING_Hoja, Productor, TAM_Hoja)'
                extra = '''
        If TAM_Hoja = "P" Then wks_Entradas.Cells(i, "N").Value2 = peso + Fardos_Hoja * 1.5
        If TAM_Hoja = "G" Then
            If Productor = "ALGOSER" Then
                wks_Entradas.Cells(i, "N").Value2 = peso + Fardos_Hoja
            Else
                wks_Entradas.Cells(i, "N").Value2 = peso + Fardos_Hoja * 2
            End If
        End If
'''
            else:
                key = 'CPF_Key(CDbl(CDate(wks_Salidas.Cells(i, "B").Value)), wks_Salidas.Cells(i, "N").Value2, wks_Salidas.Cells(i, "O").Value2, wks_Salidas.Cells(i, "P").Value2)'
                extra = ''
            lookup = '        cpfGradeKey = '+key+'\n        For cpfGradeCol = 0 To 7\n            '+ws+'.Cells(i, '+('5' if is_in else '3')+' + cpfGradeCol).Value2 = CPF_GradeValue(cpfGrades, cpfGradeKey & CPF_Key(cpfGradeNames(cpfGradeCol)))\n        Next cpfGradeCol\n'+extra
            body = re.sub(r'        rs.MoveFirst\s*\n\s*For j = 1 To rs.RecordCount.*?        Next j',lookup,body,flags=re.S)
            if not is_in:
                body = body.replace('Dim i, j, NF_Hoja, NF_rs, Fardos As Long','Dim i As Long, j As Long, NF_Hoja As String, NF_rs As String, Fardos As Double')
            # Empty input has no reverse ranges that include headings.
            body = body.replace('    \'Formulas de encabezados', '    If '+counter+' = 0 Then\n        '+ws+'.Range("'+('E5:Q5' if is_in else 'C5:S5')+'").ClearContents\n        GoTo CPF_Exit\n    End If\n    \'Formulas de encabezados')
            code = replace_proc(code,proc,body)
            break
        if not is_in:
            # Keep the full document key instead of matching distinct documents by the last five digits.
            for p in procedures(code):
                if p[1] == 'SQL_Consulta_Salidas':
                    code = replace_proc(code,p[1],p[0].replace('Right(tb_SALIDAS_DMP.[NF], 5) AS [NF]','tb_SALIDAS_DMP.[NF] AS [NF]'))
                    break
    for original_proc in procedures(read(mod)):
        if original_proc[1] in protected_procs:
            code = replace_proc(code, original_proc[1], original_proc[0])
    write(mod,code)

# Further replacements are maintained as readable procedure sources.
for path in (ROOT/'procedure-overrides').glob('*.bas'):
    mod = path.stem
    code = (OUT/(mod+'.bas')).read_text(encoding='utf-8') if (OUT/(mod+'.bas')).exists() else read(mod)
    for p in procedures(path.read_text(encoding='utf-8')):
        code = replace_proc(code,p[1],p[0])
    if mod == 'mod_Ribbon':
        for p in reversed(procedures(code)):
            if p[1] in {'idCarpeta_clicked','id_MISTURAS_clicked','id_COLOR_DENIM_clicked','id_COLOR_VENTA_clicked','id_Grafico_Color_D_clicked','id_Grafico_Color_V_clicked'}:
                body = p[0].replace('.Range("D7").FormulaR1C1 = RUTA','.Range("D7").Value2 = RUTA')
                code = code[:p.start()] + guard(body) + code[p.end():]
    write(mod,code)

# Assert forbidden procedures and entire import modules are unchanged.
protected_modules = [p.stem for p in ORIG.glob('mod_SQL_Update_*.bas')]
for name in protected_modules:
    assert not (OUT/(name+'.bas')).exists(), name
for mod in readonly+['mod_Ribbon']:
    newpath = OUT/(mod+'.bas')
    if not newpath.exists(): continue
    old = {p[1]:p[0] for p in procedures(read(mod))}
    new = {p[1]:p[0] for p in procedures(newpath.read_text(encoding='utf-8'))}
    for name in protected_procs | {'Actualizar','Id_Iniciar_frm_clicked','id_Entradas','id_Salidas','id_TEST_SGS_clicked'}:
        if name in old: assert old[name] == new[name], (mod,name)

diff = []
for path in OUT.glob('*.bas'):
    original = ORIG/path.name
    if original.exists():
        diff += difflib.unified_diff(original.read_text(encoding='cp1252').splitlines(True),path.read_text(encoding='utf-8').splitlines(True),fromfile='original/'+path.name,tofile='refactored/'+path.name)
(ROOT/'cambios-vba.diff').write_text(''.join(diff),encoding='utf-8')
print('Generated',len(list(OUT.glob('*'))),'modules; protected procedures unchanged.')
