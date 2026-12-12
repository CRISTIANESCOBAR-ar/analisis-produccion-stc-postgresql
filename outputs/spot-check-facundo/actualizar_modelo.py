from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import re,shutil
root=Path(__file__).parent
out=root/'modelo-spot-check'
out.mkdir(exist_ok=True)
old=(root/'orquestador-spot-check/mod_SQL_SpotCheck.bas').read_bytes().decode('cp1252').replace('\r\n','\n')
prefix=old[:old.index('    SC_LeerStock Con, partida, piezas')]
prefix=prefix.replace('    Set plantilla = ThisWorkbook.Worksheets("Tarjeta - Defectos")','    Set plantilla = SC_Modelo()')
prefix=prefix.replace('        p.Add "Sec", sec:', '        p("Fecha") = rs("Fecha").Value\n        p.Add "Sec", sec:')
prefix=prefix.replace('    Dim last As Long,','    Dim generado As Boolean\n    Dim last As Long,')
prefix=prefix.replace('    Dim generado As Boolean','    Dim oldAlerts As Boolean\n    Dim generado As Boolean')
prefix=prefix.replace('    oldCalc = Application.Calculation:', '    oldAlerts = Application.DisplayAlerts\n    oldCalc = Application.Calculation:')
prefix=prefix.replace('    Dim oldAlerts As Boolean','    Dim etapa As String\n    Dim oldAlerts As Boolean')
prefix=prefix.replace('    Set plantilla = SC_Modelo()', '    etapa = "obtener plantilla"\n    Set plantilla = SC_Modelo()')
prefix=prefix.replace('    rs.Open sql, Con', '    etapa = "consultar datos de Access"\n    rs.Open sql, Con')
body=r'''
    SC_LeerStock Con, partida, piezas
    nombre = "Spot Check"
    If SC_Existe(nombre) Then
        If MsgBox("Se reemplazara la hoja Spot Check. Guarde antes cualquier auditoria que necesite conservar. Continuar?", _
                  vbYesNo + vbQuestion + vbDefaultButton2, "Generar Spot Check") <> vbYes Then
            If PropagarErrores Then Err.Raise vbObjectError + 720, , "Generacion cancelada; Spot Check anterior conservado."
            GoTo Salir
        End If
    End If
    etapa = "copiar plantilla"
    plantilla.Visible = xlSheetVisible
    plantilla.Copy After:=ThisWorkbook.Worksheets(ThisWorkbook.Worksheets.Count)
    Set ws = ActiveSheet
    plantilla.Visible = xlSheetVeryHidden
    ws.Name = SC_Temporal()
    last = Application.Max(30, ws.UsedRange.Row + ws.UsedRange.Rows.Count - 1)
    ws.Range("B9:R" & last).UnMerge
    ws.Range("B9:R" & last).Clear
    ' Clear copied local names, including the template print area.
    For i = ws.Names.Count To 1 Step -1
        ws.Names(i).Delete
    Next i
    ws.ResetAllPageBreaks
    ws.Range("D5").NumberFormat = "@"
    ws.Range("D5").Value = Left$(partida, 1) & "-" & Mid$(partida, 2, 4) & "." & Right$(partida, 2)
    Set p = piezas(keys(0))
    ws.Range("D6").Value = Left$(p("Artigo"), 10) & " " & p("Color") & " - " & p("Nombre") & " - " & p("Trama")
    ws.Range("M5").Value = 100 * totalPrimera / totalMetros
    ws.Range("M6").Value = totalPuntos * 100 / area
    ws.Range("M5").NumberFormat = "0.0": ws.Range("M6").NumberFormat = "0.00"
    ws.Range("K3").Value = Now: ws.Range("K3").NumberFormat = "dd/mm/yyyy hh:mm"
    ws.Range("J7:M7").ClearContents
    SC_Logo ws
    r = 9
    For i = 0 To piezas.Count - 1
        Set p = piezas(keys(i)): Set defs = p("Defectos")
        etapa = "dibujar pieza " & p("Sec")
        slots = Application.Max(10, defs.Count + 6)
        cab = r + 5: ini = cab + 1: fin = cab + slots: pie = fin + 1
        plantilla.Range("B9:N14").Copy Destination:=ws.Cells(r, 2)
        For j = 0 To 5
            ws.Rows(r + j).RowHeight = plantilla.Rows(9 + j).RowHeight
        Next j
        ws.Cells(r + 1, 4).Value = CLng(p("Sec"))
        ws.Cells(r + 1, 6).NumberFormat = "@": ws.Cells(r + 1, 6).Value = p("Etiqueta")
        ws.Cells(r + 1, 10).Value = CLng(p("Sec"))
        ws.Cells(r + 1, 12).NumberFormat = "@": ws.Cells(r + 1, 12).Value = p("Etiqueta")
        ws.Cells(r + 2, 4).Value = p("Fecha")
        ws.Cells(r + 2, 4).NumberFormat = "dd/mm/yyyy"
        ws.Cells(r + 2, 6).Value = p("Metros")
        ws.Cells(r + 3, 4).Value = p("Ancho")
        ws.Cells(r + 3, 6).Value = p("Nuance")
        ws.Cells(r + 3, 7).Value = "Em: " & p("Emend")
        ws.Cells(r + 2, 10).ClearContents
        ws.Cells(r + 2, 10).NumberFormat = "dd/mm/yyyy"
        ws.Cells(r + 2, 12).ClearContents
        ws.Cells(r + 3, 10).ClearContents
        ws.Cells(r + 3, 12).ClearContents
        ws.Cells(r + 3, 13).Value = "Em:"
        For j = 1 To slots
            n = cab + j
            plantilla.Range("B15:N15").Copy Destination:=ws.Cells(n, 2)
            ws.Rows(n).RowHeight = plantilla.Rows(15).RowHeight
            ws.Range(ws.Cells(n, 3), ws.Cells(n, 7)).ClearContents
            ws.Range(ws.Cells(n, 9), ws.Cells(n, 13)).ClearContents
            ws.Range(ws.Cells(n, 4), ws.Cells(n, 6)).Merge
            ws.Range(ws.Cells(n, 10), ws.Cells(n, 12)).Merge
            ws.Cells(n, 4).WrapText = True: ws.Cells(n, 10).WrapText = True
            If j <= defs.Count Then
                d = defs(defs.Count - j + 1)
                ws.Cells(n, 3).Value = d(0)
                ws.Cells(n, 4).Value = d(1)
                ws.Cells(n, 7).Value = d(2)
            End If
            ws.Cells(n, 13).NumberFormat = "0.00"
            With ws.Cells(n, 13).Validation
                .Delete
                .Add xlValidateDecimal, xlValidAlertStop, xlGreaterEqual, "0"
                .IgnoreBlank = True: .ShowError = True
            End With
            ws.Cells(n, 16).Formula = SC_Control(n)
        Next j
        plantilla.Range("B25:N29").Copy Destination:=ws.Cells(pie, 2)
        For j = 0 To 4
            ws.Rows(pie + j).RowHeight = plantilla.Rows(25 + j).RowHeight
        Next j
        ' Rebuild all formulas; the supplied model contains obsolete #REF! helpers.
        ws.Cells(pie, 3).Value = "Puntos revisor"
        ws.Cells(pie, 9).Value = "Puntos auditor"
        ws.Cells(pie + 1, 9).Value = "Pts/100m2 auditor"
        ws.Cells(pie + 2, 4).Value = p("Revisor")
        ws.Cells(pie + 2, 9).Value = "Desvio pts"
        ws.Range(ws.Cells(pie + 3, 9), ws.Cells(pie + 3, 13)).UnMerge
        ws.Cells(pie + 3, 9).Value = "Estado:"
        ws.Range(ws.Cells(pie + 3, 10), ws.Cells(pie + 3, 13)).Merge
        ws.Cells(pie + 3, 10).Value = "Pendiente"
        ws.Cells(pie + 3, 10).Interior.Color = RGB(255, 249, 230)
        With ws.Cells(pie + 3, 10).Validation
            .Delete
            .Add xlValidateList, xlValidAlertStop, xlBetween, "Pendiente" & Application.International(xlListSeparator) & "Completa"
            .ShowError = True
        End With
        etapa = "formato condicional pieza " & p("Sec")
        ws.Cells(pie + 3, 17).Formula = "=IF(AND(J" & pie + 3 & "=""Completa"",OR(SUM(P" & ini & ":P" & fin & ")>0,NOT(ISNUMBER(L" & r + 2 & ")),L" & r + 2 & "<=0,NOT(ISNUMBER(J" & r + 3 & ")),J" & r + 3 & "<=0)),1,0)"
        With ws.Cells(pie + 3, 10).MergeArea.FormatConditions
            .Delete
            With .Add(Type:=xlExpression, Formula1:="=$Q$" & pie + 3 & "=1")
                .Interior.Color = RGB(254, 226, 226)
                .Font.Color = RGB(153, 27, 27)
            End With
        End With
        etapa = "formulas pieza " & p("Sec")
        ws.Cells(pie, 7).Formula = "=SUM(G" & ini & ":G" & fin & ")"
        ws.Cells(pie + 1, 7).Formula = "=G" & pie & "*10000/(F" & r + 2 & "*D" & r + 3 & ")"
        ws.Cells(pie, 13).Formula = "=IF(AND(J" & pie + 3 & "=""Completa"",SUM(P" & ini & ":P" & fin & ")=0,ISNUMBER(L" & r + 2 & "),L" & r + 2 & ">0,ISNUMBER(J" & r + 3 & "),J" & r + 3 & ">0),SUM(M" & ini & ":M" & fin & "),"""")"
        ws.Cells(pie + 1, 13).Formula = "=IF(ISNUMBER(M" & pie & "),M" & pie & "*10000/(L" & r + 2 & "*J" & r + 3 & "),"""")"
        ws.Cells(pie + 2, 10).Formula = "=IF(ISNUMBER(M" & pie & "),M" & pie & "-G" & pie & ","""")"
        ws.Cells(pie + 2, 13).Formula = "=IF(ISNUMBER(M" & pie & "),IF(G" & pie & "=0,IF(M" & pie & "=0,0,""Sin base""),(M" & pie & "-G" & pie & ")/G" & pie & "),"""")"
        ws.Cells(pie + 1, 7).NumberFormat = "0.00"
        ws.Cells(pie + 1, 13).NumberFormat = "0.00"
        ws.Cells(pie + 2, 13).NumberFormat = "0.0%;[Red]-0.0%"
        ws.Range(ws.Cells(pie + 4, 3), ws.Cells(pie + 4, 13)).ClearContents
        ws.Cells(pie + 4, 3).Value = "Observaciones:"
        ws.Range(ws.Cells(r, 2), ws.Cells(pie + 4, 14)).BorderAround xlContinuous, xlThin, , RGB(209, 213, 219)
        etapa = "registrar zona pieza " & p("Sec")
        ws.Names.Add Name:="'" & Replace(ws.Name, "'", "''") & "'!SC_Aud_" & p("Sec"), RefersTo:="='" & Replace(ws.Name, "'", "''") & "'!$I$" & ini & ":$M$" & fin
        r = pie + 6
    Next i
    ws.Columns("P:R").Hidden = True
    etapa = "paginar"
    SC_Paginar ws
    ws.Calculate
    ' Keep the previous sheet intact until the replacement has been fully built.
    If SC_Existe("Spot Check") Then
        Application.DisplayAlerts = False
        ThisWorkbook.Worksheets("Spot Check").Delete
        Application.DisplayAlerts = oldAlerts
    End If
    ws.Name = "Spot Check"
    generado = True
    ws.Activate: ActiveWindow.DisplayGridlines = False
Salir:
    On Error Resume Next
    If Not rs Is Nothing Then
        If rs.State = 1 Then rs.Close
    End If
    If Not plantilla Is Nothing Then plantilla.Visible = xlSheetVeryHidden
    Application.CutCopyMode = False
    Application.Calculation = oldCalc: Application.ScreenUpdating = oldScreen
    Application.EnableEvents = oldEvents: Application.StatusBar = oldStatus
    Application.DisplayAlerts = oldAlerts
    On Error GoTo 0
    If errTexto <> "" Then
        If PropagarErrores Then Err.Raise errNumero, "mod_SQL_SpotCheck.GenerarSpotCheck", errTexto
        MsgBox "No se completo Spot Check: " & errTexto & ". No use una hoja parcial.", vbExclamation
    End If
    Exit Sub
Fallo:
    errNumero = Err.Number
    errTexto = "Error " & errNumero & " en " & etapa & ": " & Err.Description
    Resume Salir
End Sub

Public Sub InstalarModeloSpotCheck()
    Dim ruta As Variant, wb As Workbook, ws As Worksheet, anterior As Worksheet
    Dim candidato As Worksheet, e As String, oldAlerts As Boolean
    oldAlerts = Application.DisplayAlerts
    On Error GoTo Fallo
    ruta = Application.GetOpenFilename("Modelo Excel (*.xlsx),*.xlsx", , "Seleccione Modelo_Spot_Check.xlsx")
    If VarType(ruta) = vbBoolean Then Exit Sub
    If SC_Existe("Modelo Spot Check") Then
        If MsgBox("Reemplazar la plantilla interna del Spot Check?", vbYesNo + vbQuestion + vbDefaultButton2) <> vbYes Then Exit Sub
        Set anterior = ThisWorkbook.Worksheets("Modelo Spot Check")
    End If
    Set wb = Workbooks.Open(CStr(ruta), UpdateLinks:=0, ReadOnly:=True)
    wb.Worksheets("Spot Check").Copy After:=ThisWorkbook.Worksheets(ThisWorkbook.Worksheets.Count)
    Set candidato = ActiveSheet
    wb.Close False: Set wb = Nothing
    SC_Logo candidato
    ' This sheet provides ONLY formatting. Remove sample data, broken helpers and names.
    candidato.Range("C15:G24").ClearContents
    candidato.Range("I15:R24").ClearContents
    candidato.Range("G25:G26").ClearContents
    candidato.Range("M25:M27").ClearContents
    For Each ws In ThisWorkbook.Worksheets
        If Not ws Is candidato Then
            If ws.Visible = xlSheetVisible Then ws.Activate: Exit For
        End If
    Next ws
    If Not anterior Is Nothing Then
        Application.DisplayAlerts = False: anterior.Delete
        Application.DisplayAlerts = oldAlerts
    End If
    candidato.Name = "Modelo Spot Check"
    candidato.Visible = xlSheetVeryHidden
    MsgBox "Plantilla instalada en este libro. Ya no depende del archivo externo.", vbInformation
    Exit Sub
Fallo:
    e = Err.Description
    On Error Resume Next
    If Not wb Is Nothing Then wb.Close False
    Application.DisplayAlerts = oldAlerts
    On Error GoTo 0
    MsgBox "No se pudo instalar el modelo: " & e, vbExclamation
End Sub

Private Function SC_Modelo() As Worksheet
    If Not SC_Existe("Modelo Spot Check") Then InstalarModeloSpotCheck
    If Not SC_Existe("Modelo Spot Check") Then Err.Raise vbObjectError + 721, , "Falta instalar Modelo_Spot_Check.xlsx."
    Set SC_Modelo = ThisWorkbook.Worksheets("Modelo Spot Check")
End Function

Private Sub SC_Logo(ByVal ws As Worksheet)
    Dim figura As Shape
    For Each figura In ws.Shapes
        If InStr(1, figura.OnAction, "AbrirOrquestador", vbTextCompare) > 0 Then
            figura.OnAction = "'" & Replace(ThisWorkbook.Name, "'", "''") & "'!AbrirOrquestador"
        End If
    Next figura
End Sub

Public Sub AgregarRenglonSpotCheck()
    Dim nm As Name, zona As Range, fila As Long, f As String, ws As Worksheet
    On Error GoTo Fallo
    If TypeName(ActiveSheet) <> "Worksheet" Then Exit Sub
    Set ws = ActiveSheet
    For Each nm In ws.Names
        If InStr(1, nm.Name, "!SC_Aud_", vbTextCompare) > 0 Then
            Set zona = nm.RefersToRange
            If Not Intersect(ActiveCell, zona) Is Nothing Then
                fila = zona.Row + zona.Rows.Count - 1
                f = ws.Cells(fila, 16).FormulaR1C1
                ws.Rows(fila).Insert Shift:=xlDown, CopyOrigin:=xlFormatFromLeftOrAbove
                ws.Range(ws.Cells(fila, 3), ws.Cells(fila, 7)).ClearContents
                ws.Range(ws.Cells(fila, 9), ws.Cells(fila, 13)).ClearContents
                ws.Cells(fila, 16).FormulaR1C1 = f
                SC_Paginar ws
                ws.Cells(fila, 9).Select
                Exit Sub
            End If
        End If
    Next nm
    MsgBox "Seleccione una celda amarilla de la pieza.", vbInformation
    Exit Sub
Fallo:
    MsgBox "No se pudo agregar el renglon: " & Err.Description, vbExclamation
End Sub

Private Sub SC_Paginar(ByVal ws As Worksheet)
    Dim nm As Name, zona As Range, top() As Long, bottom() As Long
    Dim n As Long, i As Long, j As Long, t As Long, maxFila As Long
    Dim maxAlto As Double, alto As Double, ancho As Double, pct As Long
    For Each nm In ws.Names
        If InStr(1, nm.Name, "!SC_Aud_", vbTextCompare) > 0 Then
            Set zona = nm.RefersToRange
            n = n + 1: ReDim Preserve top(1 To n): ReDim Preserve bottom(1 To n)
            top(n) = zona.Row - 6
            bottom(n) = zona.Row + zona.Rows.Count - 1 + 6
        End If
    Next nm
    If n = 0 Then Exit Sub
    For i = 1 To n - 1
        For j = i + 1 To n
            If top(j) < top(i) Then
                t = top(i): top(i) = top(j): top(j) = t
                t = bottom(i): bottom(i) = bottom(j): bottom(j) = t
            End If
        Next j
    Next i
    ws.ResetAllPageBreaks
    For i = 1 To n Step 2
        j = Application.Min(i + 1, n)
        alto = ws.Rows("1:8").Height + ws.Rows(top(i) & ":" & bottom(j)).Height
        If alto > maxAlto Then maxAlto = alto
        If i > 1 Then ws.HPageBreaks.Add Before:=ws.Cells(top(i), 1)
    Next i
    ancho = ws.Range("A1:N1").Width
    ' A4 in points minus the margins below. Two complete pieces per page.
    pct = Application.Min(100, Int(100 * 555 / ancho), Int(100 * 796 / maxAlto))
    If pct < 10 Then Err.Raise vbObjectError + 722, , "Demasiados renglones para dos piezas por pagina."
    With ws.PageSetup
        .PrintArea = "$A$1:$N$" & bottom(n)
        .PrintTitleRows = "$1:$8"
        .PaperSize = xlPaperA4: .Orientation = xlPortrait
        .LeftMargin = Application.CentimetersToPoints(0.7)
        .RightMargin = Application.CentimetersToPoints(0.7)
        .TopMargin = Application.CentimetersToPoints(0.8)
        .BottomMargin = Application.CentimetersToPoints(0.8)
        .HeaderMargin = Application.CentimetersToPoints(0.3)
        .FooterMargin = Application.CentimetersToPoints(0.3)
        .Zoom = pct
        .CenterHorizontally = True
    End With
End Sub

Private Function SC_Existe(ByVal nombre As String) As Boolean
    Dim ws As Worksheet
    On Error Resume Next
    Set ws = ThisWorkbook.Worksheets(nombre)
    On Error GoTo 0
    SC_Existe = Not ws Is Nothing
End Function

Private Function SC_Temporal() As String
    Dim n As Long, s As String
    s = "SC preparando"
    Do While SC_Existe(s)
        n = n + 1: s = "SC preparando " & n
    Loop
    SC_Temporal = s
End Function
'''
stock=old[old.index('Private Sub SC_LeerStock'):old.index('Private Sub SC_TextoRango')]
helpers=old[old.index('Private Function SC_Partida'):old.index('Private Function SC_NombreHoja')]
control=r'''
Private Function SC_Control(ByVal r As Long) As String
    SC_Control = "=IF(COUNTA(I" & r & ",J" & r & ",M" & r & ")=0,0,IF(AND(I" & r & "<>"""",J" & r & "<>"""",ISNUMBER(M" & r & "),M" & r & ">=0),0,1))"
End Function
'''
bas=prefix+body+stock+control+helpers
(out/'mod_SQL_SpotCheck.bas').write_bytes(bas.replace('\n','\r\n').encode('cp1252'))
shutil.copyfile(r'D:\STC\Modelo_Spot_Check.xlsx',out/'Modelo_Spot_Check.xlsx')
readme="""SPOT CHECK - MODELO DEL USUARIO

ACTUALIZAR EL MISMO LIBRO .XLSM
1. Hacer una copia de respaldo del libro.
2. En Alt+F11, reemplazar mod_SQL_SpotCheck por el .bas de este paquete.
   El formulario y chkSpotCheck ya instalados no requieren cambios.
3. Depurar > Compilar VBAProject.
4. Ejecutar InstalarModeloSpotCheck y seleccionar Modelo_Spot_Check.xlsx.
   Se conserva una plantilla interna muy oculta: Modelo Spot Check.
   Despues de instalarla no se necesita el archivo externo para generar.
5. Generar desde el formulario con chkSpotCheck, como antes.

La llamada sigue siendo:
Call mod_SQL_SpotCheck.GenerarSpotCheck(strPartida, Con, True)

RESULTADO
- Una sola hoja de trabajo llamada exactamente Spot Check.
- Si ya existe, pide confirmar su reemplazo. La hoja anterior se conserva
  hasta que la nueva generacion termina correctamente.
- Plantilla visual copiada del modelo: posiciones, anchos, fuentes, colores y logo.
- Logo vinculado a AbrirOrquestador en el libro actual.
- Dos piezas por pagina A4. Con 18 piezas: 9 paginas.
- Penalizaciones de Access invertidas en memoria dentro de cada pieza.
- Sin agrupacion de defectos repetidos.
- Diez renglones iniciales como minimo para el auditor; ampliables.
- Sin los textos aclaratorios que se retiraron del modelo.
- Fecha dd/mm/yyyy; evita interpretar 02/11 como 11 de febrero.
- Campos del auditor: fecha, metros, ancho y hallazgos.
- Estado en la fila libre del pie: Pendiente / Completa.
- Los totales del auditor se muestran al cerrar la pieza, con metros y ancho
  validos y sin renglones incompletos. Un cierre sin hallazgos computa cero.
- Las tasas del auditor usan sus metros y ancho capturados.
- El desvio mostrado es puntos auditor menos puntos revisor, absoluto y %.

MAS ESPACIO
Seleccionar una celda de la zona amarilla y ejecutar AgregarRenglonSpotCheck.
Se inserta una fila completa y se recalculan formulas y paginacion por pares.
Una cantidad muy grande de renglones exige reducir la escala de impresion.

FUENTES Y ALCANCE
El modelo visual es Modelo_Spot_Check.xlsx; no se modifico el archivo original.
La fuente de datos sigue siendo Access y la conexion del orquestador.
No se depende del XLSX diario del legacy. Sin campo de secuencia en Access,
invertir el orden recibido no certifica el recorrido cronologico del legacy.
La exportacion a un libro independiente queda para la siguiente etapa.

Se realizaron verificaciones de esquema, formulas, coordenadas, orden y
paginacion matematica. Falta ejecutar y comprobar la impresion en Excel de destino.
"""
(out/'LEEME.txt').write_bytes(readme.replace('\n','\r\n').encode('cp1252'))
# Static structure checks; not a substitute for Excel/VBA compilation.
for line in bas.splitlines():
    if not line.lstrip().startswith("'"):assert line.count('"')%2==0,line
assert max(map(len,bas.splitlines()))<1023
assert len(re.findall(r'^\s*(?:Public |Private )?(?:Sub|Function)\s+',bas,re.M))==len(re.findall(r'^\s*End (?:Sub|Function)\s*$',bas,re.M))
assert 'ws.Name = "Spot Check"' in bas
assert 'SC_NombreHoja' not in bas and 'SC_TextoRango' not in bas
assert '#REF!' not in '\n'.join(l for l in bas.splitlines() if not l.lstrip().startswith("'"))
with ZipFile(root/'Spot_Check_Modelo_Actualizado.zip','w',ZIP_DEFLATED) as z:
    for f in out.iterdir():z.write(f,arcname=f.name)
print('Module and package prepared:',out)
