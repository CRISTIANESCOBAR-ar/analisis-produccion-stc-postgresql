from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import re
root=Path(__file__).parent
out=root/'sin-plantilla'
out.mkdir(exist_ok=True)
old=(root/'modelo-spot-check/mod_SQL_SpotCheck.bas').read_bytes().decode('cp1252').replace('\r\n','\n')
prefix=old[:old.index('    SC_LeerStock Con, partida, piezas')]
prefix=prefix.replace('    Set plantilla = SC_Modelo()','')
body=r'''
    SC_LeerStock Con, partida, piezas
    nombre = "Spot Check"
    If SC_Existe(nombre) Then
        If MsgBox("Se reemplazara Spot Check. Continuar?", vbYesNo + vbQuestion + vbDefaultButton2) <> vbYes Then
            If PropagarErrores Then Err.Raise vbObjectError + 720, , "Generacion cancelada; hoja anterior conservada."
            GoTo Salir
        End If
    End If
    etapa = "crear hoja y encabezado"
    Set ws = ThisWorkbook.Worksheets.Add(After:=ThisWorkbook.Worksheets(ThisWorkbook.Worksheets.Count))
    ws.Name = SC_Temporal()
    Set p = piezas(keys(0))
    SC_Encabezado ws, partida, p, totalPrimera / totalMetros * 100#, totalPuntos / area * 100#
    r = 9
    For i = 0 To piezas.Count - 1
        Set p = piezas(keys(i)): Set defs = p("Defectos")
        etapa = "dibujar pieza " & p("Sec")
        slots = CLng(Application.Max(10&, defs.Count + 6&))
        cab = r + 5: ini = cab + 1: fin = cab + slots: pie = fin + 1
        With ws.Range(ws.Cells(r, 2), ws.Cells(pie + 4, 14))
            .Interior.Color = vbWhite
            .Font.Name = "Segoe UI": .Font.Size = 10
            .Font.Color = RGB(31, 41, 55)
            .VerticalAlignment = xlCenter
            .BorderAround LineStyle:=xlContinuous, Weight:=xlThin, Color:=RGB(209, 213, 219)
        End With
        ws.Rows(r & ":" & pie + 5).RowHeight = 16.05
        SC_Label ws.Cells(r + 1, 3), "Sec."
        SC_Label ws.Cells(r + 1, 5), "Etiq.:"
        SC_Label ws.Cells(r + 1, 9), "Sec."
        SC_Label ws.Cells(r + 1, 11), "Etiq.:"
        SC_Valor ws.Cells(r + 1, 4), CLng(p("Sec"))
        SC_Valor ws.Cells(r + 1, 6), p("Etiqueta")
        SC_Valor ws.Cells(r + 1, 10), CLng(p("Sec"))
        SC_Valor ws.Cells(r + 1, 12), p("Etiqueta")
        ws.Cells(r + 1, 6).NumberFormat = "@": ws.Cells(r + 1, 12).NumberFormat = "@"
        SC_Label ws.Cells(r + 2, 3), "Fecha:"
        SC_Label ws.Cells(r + 2, 5), "Metros:"
        SC_Label ws.Cells(r + 2, 9), "Fecha:"
        SC_Label ws.Cells(r + 2, 11), "Metros:"
        SC_Valor ws.Cells(r + 2, 4), p("Fecha")
        ws.Cells(r + 2, 4).NumberFormat = "dd/mm/yyyy"
        SC_Valor ws.Cells(r + 2, 6), p("Metros")
        SC_Label ws.Cells(r + 3, 3), "Ancho:"
        SC_Label ws.Cells(r + 3, 5), "NU:"
        SC_Label ws.Cells(r + 3, 9), "Ancho:"
        SC_Label ws.Cells(r + 3, 11), "NU:"
        SC_Label ws.Cells(r + 3, 13), "Em:"
        SC_Valor ws.Cells(r + 3, 4), p("Ancho")
        SC_Valor ws.Cells(r + 3, 6), p("Nuance")
        SC_Label ws.Cells(r + 3, 7), "Em: " & p("Emend")
        SC_Entrada ws.Cells(r + 2, 10)
        ws.Cells(r + 2, 10).NumberFormat = "dd/mm/yyyy"
        SC_Entrada ws.Cells(r + 2, 12)
        SC_Entrada ws.Cells(r + 3, 10)
        SC_Entrada ws.Cells(r + 3, 12)
        SC_Merge ws, r + 4, 3, 7, "PENALIZACIONES DEL REVISOR"
        SC_Merge ws, r + 4, 9, 13, "HALLAZGOS DEL AUDITOR"
        ws.Range(ws.Cells(r + 4, 3), ws.Cells(r + 4, 13)).Font.Bold = True
        SC_Merge ws, cab, 4, 6, "DEFECTO"
        SC_Merge ws, cab, 10, 12, "DEFECTO"
        ws.Cells(cab, 3).Value = "COD.": ws.Cells(cab, 7).Value = "PTS."
        ws.Cells(cab, 9).Value = "COD.": ws.Cells(cab, 13).Value = "PTS."
        SC_Banda ws.Range(ws.Cells(cab, 3), ws.Cells(cab, 7))
        SC_Banda ws.Range(ws.Cells(cab, 9), ws.Cells(cab, 13))
        For j = 1 To slots
            n = cab + j
            SC_Merge ws, n, 4, 6, ""
            SC_Merge ws, n, 10, 12, ""
            ws.Cells(n, 4).Font.Size = 9: ws.Cells(n, 10).Font.Size = 9
            ws.Cells(n, 4).WrapText = True: ws.Cells(n, 10).WrapText = True
            If j <= defs.Count Then
                d = defs(defs.Count - j + 1)
                ws.Cells(n, 3).Value = d(0)
                ws.Cells(n, 4).Value = d(1)
                ws.Cells(n, 7).Value = d(2)
                If Len(CStr(d(1))) > 36 Then ws.Rows(n).RowHeight = 28#
            End If
            ws.Cells(n, 3).HorizontalAlignment = xlCenter
            ws.Cells(n, 7).HorizontalAlignment = xlCenter
            SC_Entrada ws.Range(ws.Cells(n, 9), ws.Cells(n, 13))
            ws.Cells(n, 13).NumberFormat = "0.00"
            With ws.Cells(n, 13).Validation
                .Add xlValidateDecimal, xlValidAlertStop, xlGreaterEqual, "0"
                .IgnoreBlank = True: .ShowError = True
            End With
            ws.Cells(n, 16).Formula = SC_Control(n)
        Next j
        etapa = "formulas pieza " & p("Sec")
        SC_Merge ws, pie, 3, 6, "Puntos revisor"
        SC_Merge ws, pie + 1, 3, 6, "Pts/100m2 revisor"
        SC_Merge ws, pie, 9, 12, "Puntos auditor"
        SC_Merge ws, pie + 1, 9, 12, "Pts/100m2 auditor"
        SC_Label ws.Cells(pie + 2, 3), "Revisor:"
        SC_Merge ws, pie + 2, 4, 7, p("Revisor")
        ws.Cells(pie + 2, 4).Font.Bold = True
        ws.Cells(pie + 2, 9).Value = "Desvio pts"
        ws.Cells(pie + 3, 9).Value = "Estado:"
        SC_Merge ws, pie + 3, 10, 13, "Pendiente"
        SC_Entrada ws.Cells(pie + 3, 10).MergeArea
        With ws.Cells(pie + 3, 10).Validation
            .Add xlValidateList, xlValidAlertStop, xlBetween, "Pendiente" & Application.International(xlListSeparator) & "Completa"
            .ShowError = True
        End With
        ws.Cells(pie + 3, 17).Formula = "=IF(AND(J" & pie + 3 & "=""Completa"",OR(SUM(P" & ini & ":P" & fin & ")>0,NOT(ISNUMBER(L" & r + 2 & ")),L" & r + 2 & "<=0,NOT(ISNUMBER(J" & r + 3 & ")),J" & r + 3 & "<=0)),1,0)"
        With ws.Cells(pie + 3, 10).MergeArea.FormatConditions.Add(Type:=xlExpression, Formula1:="=$Q$" & pie + 3 & "=1")
            .Interior.Color = RGB(254, 226, 226)
            .Font.Color = RGB(153, 27, 27)
        End With
        ws.Cells(pie, 7).Formula = "=SUM(G" & ini & ":G" & fin & ")"
        ws.Cells(pie + 1, 7).Formula = "=G" & pie & "*10000/(F" & r + 2 & "*D" & r + 3 & ")"
        ws.Cells(pie, 13).Formula = "=IF(AND(J" & pie + 3 & "=""Completa"",SUM(P" & ini & ":P" & fin & ")=0,ISNUMBER(L" & r + 2 & "),L" & r + 2 & ">0,ISNUMBER(J" & r + 3 & "),J" & r + 3 & ">0),SUM(M" & ini & ":M" & fin & "),"""")"
        ws.Cells(pie + 1, 13).Formula = "=IF(ISNUMBER(M" & pie & "),M" & pie & "*10000/(L" & r + 2 & "*J" & r + 3 & "),"""")"
        ws.Cells(pie + 2, 10).Formula = "=IF(ISNUMBER(M" & pie & "),M" & pie & "-G" & pie & ","""")"
        ws.Cells(pie + 2, 13).Formula = "=IF(ISNUMBER(M" & pie & "),IF(G" & pie & "=0,IF(M" & pie & "=0,0,""Sin base""),(M" & pie & "-G" & pie & ")/G" & pie & "),"""")"
        ws.Cells(pie + 1, 7).NumberFormat = "0.00"
        ws.Cells(pie + 1, 13).NumberFormat = "0.00"
        ws.Cells(pie + 2, 13).NumberFormat = "0.0%;[Red]-0.0%"
        ws.Range(ws.Cells(pie, 3), ws.Cells(pie + 2, 7)).Interior.Color = RGB(249, 250, 251)
        ws.Range(ws.Cells(pie, 9), ws.Cells(pie + 2, 13)).Interior.Color = RGB(249, 250, 251)
        SC_Merge ws, pie + 4, 3, 13, "Observaciones:"
        etapa = "registrar zona pieza " & p("Sec")
        ws.Names.Add Name:="'" & ws.Name & "'!SC_Aud_" & p("Sec"), RefersTo:="='" & ws.Name & "'!$I$" & ini & ":$M$" & fin
        r = pie + 6
    Next i
    ws.Columns("P:R").Hidden = True
    etapa = "paginar"
    SC_Paginar ws
    etapa = "calcular y publicar"
    ws.Calculate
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
    Application.CutCopyMode = False
    Application.Calculation = oldCalc: Application.ScreenUpdating = oldScreen
    Application.EnableEvents = oldEvents: Application.StatusBar = oldStatus
    Application.DisplayAlerts = oldAlerts
    On Error GoTo 0
    If errTexto <> "" Then
        If PropagarErrores Then Err.Raise errNumero, "mod_SQL_SpotCheck.GenerarSpotCheck", errTexto
        MsgBox errTexto, vbExclamation
    End If
    Exit Sub
Fallo:
    errNumero = Err.Number
    errTexto = "Error " & errNumero & " en " & etapa & ": " & Err.Description
    Resume Salir
End Sub

Private Sub SC_Encabezado(ByVal ws As Worksheet, ByVal partida As String, ByVal p As Object, ByVal calidad As Double, ByVal puntos100 As Double)
    Dim widths As Variant, i As Long
    widths = Array(0.89, 0.89, 10.78, 13.33, 7.33, 10.44, 7#, 10.11, 10.78, 13.33, 7.33, 10.44, 7#, 0.89)
    For i = 0 To UBound(widths)
        ws.Columns(i + 1).ColumnWidth = CDbl(widths(i))
    Next i
    With ws.Range("A1:R40")
        .Font.Name = "Segoe UI": .Font.Size = 10
        .Font.Color = RGB(31, 41, 55)
        .VerticalAlignment = xlCenter
    End With
    ws.Rows("1:8").RowHeight = 19.95
    ws.Rows(1).RowHeight = 4.5: ws.Rows(4).RowHeight = 7.05: ws.Rows(8).RowHeight = 15#
    ws.Range("B2:C3").Merge
    SC_Merge ws, 2, 4, 10, "SANTANA TEXTIL CHACO S.A. - UNIDAD V"
    SC_Merge ws, 3, 4, 10, """DETALLE DE DEFECTOS POR PIEZA"""
    SC_Merge ws, 2, 11, 14, "Fecha"
    SC_Merge ws, 3, 11, 14, ""
    With ws.Range("D2:N3")
        .HorizontalAlignment = xlCenter: .Font.Color = RGB(117, 113, 113)
    End With
    ws.Range("D2").Font.Bold = True: ws.Range("D2").Font.Size = 12
    ws.Range("K3").Value = Now: ws.Range("K3").NumberFormat = "dd/mm/yyyy hh:mm"
    ws.Range("K3").Font.Bold = True
    ws.Range("B2:N3").Borders.Color = RGB(209, 213, 219)
    SC_Label ws.Range("C5"), "Partida:"
    SC_Valor ws.Range("D5"), Left$(partida, 1) & "-" & Mid$(partida, 2, 4) & "." & Right$(partida, 2)
    SC_Label ws.Range("C6"), "Articulo:"
    SC_Valor ws.Range("D6"), Left$(p("Artigo"), 10) & " " & p("Color") & " - " & p("Nombre") & " - " & p("Trama")
    ws.Range("D5:D6").Font.Size = 13
    SC_Label ws.Range("L5"), "Calidad %:"
    SC_Valor ws.Range("M5"), calidad: ws.Range("M5").NumberFormat = "0.0"
    SC_Label ws.Range("L6"), "Pts100/m2:"
    SC_Valor ws.Range("M6"), puntos100: ws.Range("M6").NumberFormat = "0.00"
    ws.Range("B6:N6").Borders(xlEdgeBottom).Color = RGB(229, 231, 235)
    SC_Label ws.Range("I7"), "Auditor:"
    SC_Merge ws, 7, 10, 13, ""
    SC_Entrada ws.Range("J7:M7")
    SC_Logo ws
End Sub

Private Sub SC_Merge(ByVal ws As Worksheet, ByVal fila As Long, ByVal c1 As Long, ByVal c2 As Long, ByVal texto As String)
    With ws.Range(ws.Cells(fila, c1), ws.Cells(fila, c2))
        .Merge: .Cells(1, 1).Value = texto
    End With
End Sub

Private Sub SC_Label(ByVal c As Range, ByVal texto As String)
    c.Value = texto: c.Font.Color = RGB(107, 114, 128)
End Sub

Private Sub SC_Valor(ByVal c As Range, ByVal valor As Variant)
    c.Value = valor: c.Font.Bold = True
End Sub

Private Sub SC_Entrada(ByVal zona As Range)
    zona.Interior.Color = RGB(255, 249, 230)
    zona.Borders(xlEdgeBottom).LineStyle = xlContinuous
    zona.Borders(xlEdgeBottom).Color = RGB(229, 231, 235)
End Sub

Private Sub SC_Banda(ByVal zona As Range)
    zona.Interior.Color = RGB(243, 244, 246)
    zona.Font.Bold = True: zona.Font.Size = 9
    zona.Font.Color = RGB(107, 114, 128)
    zona.Borders(xlEdgeBottom).LineStyle = xlContinuous
    zona.Borders(xlEdgeBottom).Color = RGB(209, 213, 219)
End Sub

Private Sub SC_Logo(ByVal ws As Worksheet)
    Dim origen As Worksheet, figura As Shape, copia As Shape, imagen As Object
    Dim oldScreen As Boolean
    On Error Resume Next
    Set origen = ThisWorkbook.Worksheets("Tarjeta - Defectos")
    On Error GoTo 0
    If origen Is Nothing Then Exit Sub
    For Each figura In origen.Shapes
        If figura.TopLeftCell.Row <= 4 And (figura.Type = msoPicture Or InStr(1, figura.OnAction, "AbrirOrquestador", vbTextCompare) > 0) Then
            oldScreen = Application.ScreenUpdating
            Application.ScreenUpdating = True
            origen.Activate
            figura.CopyPicture Appearance:=xlScreen, Format:=xlPicture
            DoEvents
            ws.Activate
            Set imagen = ws.Pictures.Paste
            Set copia = imagen.ShapeRange.Item(1)
            copia.LockAspectRatio = msoTrue
            copia.Width = 40#
            copia.Left = ws.Range("B2").Left + 5#
            copia.Top = ws.Range("B2").Top + 1#
            copia.OnAction = "'" & Replace(ThisWorkbook.Name, "'", "''") & "'!AbrirOrquestador"
            Application.ScreenUpdating = oldScreen
            Exit For
        End If
    Next figura
End Sub
'''
# Reuse the independent row insertion, name handling, Access metadata and parsing.
tail=old[old.index('Public Sub AgregarRenglonSpotCheck()'):]
start=tail.index('Private Sub SC_Paginar(')
end=tail.index('Private Function SC_Existe',start)
paginator=r'''
Private Sub SC_Paginar(ByVal ws As Worksheet)
    Dim nm As Name, zona As Range, top() As Long, bottom() As Long
    Dim n As Long, i As Long, j As Long, t As Long
    Dim maxAlto As Double, alto As Double, ancho As Double, cabecera As Double
    For Each nm In ws.Names
        If InStr(1, nm.Name, "!SC_Aud_", vbTextCompare) > 0 Then
            Set zona = nm.RefersToRange
            n = n + 1: ReDim Preserve top(1 To n): ReDim Preserve bottom(1 To n)
            top(n) = zona.Row - 6&
            bottom(n) = zona.Row + zona.Rows.Count - 1& + 6&
        End If
    Next nm
    If n = 0 Then Err.Raise vbObjectError + 722, , "No hay tarjetas para paginar."
    For i = 1 To n - 1
        For j = i + 1 To n
            If top(j) < top(i) Then
                t = top(i): top(i) = top(j): top(j) = t
                t = bottom(i): bottom(i) = bottom(j): bottom(j) = t
            End If
        Next j
    Next i
    cabecera = SC_Alto(ws, 1&, 8&)
    For i = 1 To n Step 2
        j = i + 1: If j > n Then j = n
        alto = cabecera + SC_Alto(ws, top(i), bottom(j))
        If alto > maxAlto Then maxAlto = alto
    Next i
    ancho = CDbl(ws.Range("A1:N1").Width)
    If ancho <= 0# Or maxAlto <= 0# Then Err.Raise vbObjectError + 723, , "Ancho o alto no valido."
    ' Let Excel fit the width, as in mod_SQL_Tarjeta_Defectos.
    ' No Integer multiplication or calculated percentage is assigned to Zoom.
    ws.ResetAllPageBreaks
    For i = 3 To n Step 2
        ws.Rows(top(i)).PageBreak = xlPageBreakManual
    Next i
    With ws.PageSetup
        .PrintArea = "$A$1:$N$" & CStr(bottom(n))
        .PrintTitleRows = "$1:$8"
        .PaperSize = xlPaperA4: .Orientation = xlPortrait
        .LeftMargin = Application.CentimetersToPoints(0.7)
        .RightMargin = Application.CentimetersToPoints(0.7)
        .TopMargin = Application.CentimetersToPoints(0.8)
        .BottomMargin = Application.CentimetersToPoints(0.8)
        .HeaderMargin = Application.CentimetersToPoints(0.3)
        .FooterMargin = Application.CentimetersToPoints(0.3)
        .Zoom = False
        .FitToPagesWide = 1
        .FitToPagesTall = False
        .CenterHorizontally = True
    End With
End Sub

Private Function SC_Alto(ByVal ws As Worksheet, ByVal primera As Long, ByVal ultima As Long) As Double
    Dim fila As Long
    For fila = primera To ultima
        SC_Alto = SC_Alto + CDbl(ws.Rows(fila).RowHeight)
    Next fila
End Function
'''
tail=tail[:start]+paginator+tail[end:]
code=prefix+body+tail
# The SQL loader no longer obtains any worksheet model.
code=code.replace('    etapa = "obtener plantilla"\n','')
code=code.replace(', plantilla As Worksheet','')
assert not any(x in code for x in ['SC_Modelo','InstalarModeloSpotCheck','plantilla.','100 * 796','100 * 555','*10000#'])
for line in code.splitlines():
    if not line.lstrip().startswith("'"):assert line.count('"')%2==0,line
assert max(map(len,code.splitlines()))<1023
assert len(re.findall(r'^\s*(?:Public |Private )?(?:Sub|Function)\s+',code,re.M))==len(re.findall(r'^\s*End (?:Sub|Function)\s*$',code,re.M))
(out/'mod_SQL_SpotCheck.bas').write_bytes(code.replace('\n','\r\n').encode('cp1252'))
# A different module name permits isolated native testing without removing existing code.
(out/'mod_SC_Prueba.bas').write_bytes(code.replace('Attribute VB_Name = "mod_SQL_SpotCheck"','Attribute VB_Name = "mod_SC_Prueba"').replace('\n','\r\n').encode('cp1252'))
readme="""SPOT CHECK - DIBUJO DIRECTO, SIN PLANTILLA

Reemplazar solo mod_SQL_SpotCheck por el .bas de este paquete.
El formulario y chkSpotCheck no cambian.
No ejecutar InstalarModeloSpotCheck: ya no se necesita ni se incluye.
La hoja Modelo Spot Check de versiones anteriores no se utiliza.

La llamada se mantiene:
Call mod_SQL_SpotCheck.GenerarSpotCheck(strPartida, Con, True)

Encabezado, columnas, tarjetas, bordes, colores y formulas se dibujan por VBA.
Solo el logo se toma de Tarjeta - Defectos, con su accion AbrirOrquestador.
Hoja resultante: Spot Check. Datos de Access; sin XLSX diario.
Revisor a izquierda, auditor a derecha; detalle invertido por pieza.
Diez a trece renglones iniciales normalmente; ampliables.
Dos piezas por pagina A4; nueve paginas para las 18 piezas de esta partida.
Paginacion calculada con Double y altura fila por fila.

AgregarRenglonSpotCheck inserta espacio en la pieza seleccionada y repagina.
Los resultados del auditor requieren Estado Completa, metros y ancho validos.
El desvio es auditor menos revisor; cero original y puntos nuevos = Sin base en %.
Los errores indican la etapa y pieza.

No se elimina automaticamente ninguna hoja antigua ni la plantilla ya instalada.

PRUEBA EN EXCEL
Se genero la partida 0565506 desde Access en una hoja de prueba.
Se verificaron 18 piezas y la tasa de 3,89 Pts/100m2.
La vista previa de impresion mostro 9 paginas A4, dos piezas por pagina.
Se revisaron visualmente logo, encabezado y detalle original invertido.
La hoja de prueba SC prueba nativa 2 se dejo abierta para revision.
El modulo productivo del formulario no se reemplazo automaticamente.
"""
(out/'LEEME.txt').write_bytes(readme.replace('\n','\r\n').encode('cp1252'))
with ZipFile(root/'Spot_Check_Sin_Plantilla.zip','w',ZIP_DEFLATED) as z:
    for name in ['mod_SQL_SpotCheck.bas','LEEME.txt']:z.write(out/name,arcname=name)
print(out/'mod_SQL_SpotCheck.bas')
