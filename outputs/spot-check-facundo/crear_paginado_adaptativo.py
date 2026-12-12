from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
root=Path(__file__).parent
out=root/'paginado-adaptativo'
out.mkdir(exist_ok=True)
code=(root/'sin-plantilla/mod_SQL_SpotCheck.bas').read_bytes().decode('cp1252').replace('\r\n','\n')
def once(old,new):
    global code
    assert code.count(old)==1,old
    code=code.replace(old,new,1)
once('    r = 9\n    For i = 0 To piezas.Count - 1',
     '    etapa = "planificar paginas antes del dibujo"\n'
     '    SC_Impresion ws, 9&\n'
     '    SC_Planificar ws, piezas, keys\n'
     '    For i = 0 To piezas.Count - 1')
once('        slots = CLng(Application.Max(10&, defs.Count + 6&))',
     '        r = CLng(p("Inicio"))\n'
     '        slots = CLng(p("FilasAuditor"))')
start=code.index('Private Sub SC_Paginar(')
end=code.index('Private Function SC_Alto(',start)
planner=r'''
' Preflight: calculate all card heights before writing the first card.
Private Sub SC_Planificar(ByVal ws As Worksheet, ByVal piezas As Object, ByVal keys As Variant)
    Dim altos() As Double, saltos() As Boolean, paginas() As Long
    Dim p As Object, defs As Collection, d As Variant
    Dim i As Long, j As Long, slots As Long, fila As Long, n As Long
    Dim base As Double, larga As Double, limite As Double, h As Double
    n = piezas.Count
    ReDim altos(1 To n)
    ws.Rows(9).RowHeight = 16.05: base = CDbl(ws.Rows(9).RowHeight)
    ws.Rows(9).RowHeight = 28#: larga = CDbl(ws.Rows(9).RowHeight)
    ws.Rows(9).RowHeight = 16.05
    limite = SC_Capacidad(ws)
    fila = 9
    For i = 1 To n
        Set p = piezas(keys(i - 1)): Set defs = p("Defectos")
        slots = CLng(Application.Max(10&, defs.Count + 6&))
        ' Includes metadata, headings, audit rows, totals, observations and gutter.
        h = CDbl(slots + 12&) * base
        For j = 1 To defs.Count
            d = defs(j)
            If Len(CStr(d(1))) > 36 Then h = h + larga - base
        Next j
        altos(i) = h
        p("Inicio") = fila
        p("FilasAuditor") = slots
        p("AltoPrevisto") = h
        fila = fila + slots + 12&
    Next i
    SC_Distribuir altos, n, limite, saltos, paginas
    For i = 1 To n
        Set p = piezas(keys(i - 1))
        p("SaltoAntes") = saltos(i)
        p("Pagina") = paginas(i)
    Next i
End Sub

' Shared by preflight and repagination after inserting auditor rows.
' Never change the machine/piece sequence to fill a page.
Private Sub SC_Distribuir(ByRef altos() As Double, ByVal n As Long, ByVal limite As Double, _
                         ByRef saltos() As Boolean, ByRef paginas() As Long)
    Dim i As Long, cantidad As Long, pagina As Long, ocupado As Double
    If limite <= 0# Then Err.Raise vbObjectError + 725, , "No hay altura imprimible disponible."
    ReDim saltos(1 To n): ReDim paginas(1 To n)
    pagina = 1
    For i = 1 To n
        If altos(i) > limite Then
            Err.Raise vbObjectError + 726, , "La tarjeta numero " & i & _
                " supera una pagina por si sola. Requiere una continuacion; no se dibujaran tarjetas cortadas."
        End If
        If cantidad > 0 And (cantidad >= 2 Or ocupado + altos(i) > limite) Then
            pagina = pagina + 1
            saltos(i) = True
            ocupado = 0#: cantidad = 0
        End If
        paginas(i) = pagina
        ocupado = ocupado + altos(i)
        cantidad = cantidad + 1
    Next i
End Sub

Private Function SC_Capacidad(ByVal ws As Worksheet) As Double
    Dim anchoPapel As Double, altoPapel As Double, anchoHoja As Double
    Dim escala As Double, margenSeguridad As Double
    ' A4 portrait, points. Conservative allowance for printer rounding.
    With ws.PageSetup
        anchoPapel = 595.2756 - CDbl(.LeftMargin) - CDbl(.RightMargin)
        altoPapel = 841.8898 - CDbl(.TopMargin) - CDbl(.BottomMargin)
    End With
    anchoHoja = CDbl(ws.Range("A1:N1").Width)
    If anchoHoja <= 0# Or anchoPapel <= 0# Then Err.Raise vbObjectError + 727, , "Ancho de impresion invalido."
    escala = anchoPapel / anchoHoja
    If escala > 1# Then escala = 1#
    margenSeguridad = 24#
    SC_Capacidad = (altoPapel - margenSeguridad) / escala - SC_Alto(ws, 1&, 8&)
End Function

Private Sub SC_Paginar(ByVal ws As Worksheet)
    Dim nm As Name, zona As Range, top() As Long, bottom() As Long
    Dim altos() As Double, saltos() As Boolean, paginas() As Long
    Dim n As Long, i As Long, j As Long, t As Long, pagina As Long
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
    SC_Impresion ws, bottom(n)
    ReDim altos(1 To n)
    For i = 1 To n
        altos(i) = SC_Alto(ws, top(i), bottom(i))
    Next i
    SC_Distribuir altos, n, SC_Capacidad(ws), saltos, paginas
    ws.ResetAllPageBreaks
    For i = 2 To n
        If saltos(i) Then ws.Rows(top(i)).PageBreak = xlPageBreakManual
    Next i
    ' Apply after ResetAllPageBreaks, as in the existing card module.
    SC_Impresion ws, bottom(n)
End Sub

Private Sub SC_Impresion(ByVal ws As Worksheet, ByVal ultima As Long)
    With ws.PageSetup
        .PrintArea = "$A$1:$N$" & CStr(ultima)
        .PrintTitleRows = "$1:$8"
        .PaperSize = xlPaperA4: .Orientation = xlPortrait
        .LeftMargin = Application.CentimetersToPoints(0.7)
        .RightMargin = Application.CentimetersToPoints(0.7)
        .TopMargin = Application.CentimetersToPoints(0.8)
        .BottomMargin = Application.CentimetersToPoints(0.8)
        .HeaderMargin = Application.CentimetersToPoints(0.3)
        .FooterMargin = Application.CentimetersToPoints(0.3)
        .Zoom = False: .FitToPagesWide = 1: .FitToPagesTall = False
        .CenterHorizontally = True
    End With
End Sub

'''
code=code[:start]+planner+code[end:]
assert code.index('SC_Planificar ws, piezas, keys') < code.index('etapa = "dibujar pieza')
assert 'For i = 3 To n Step 2' not in code
for line in code.splitlines():
    if not line.lstrip().startswith("'"): assert line.count('"')%2==0,line
assert max(map(len,code.splitlines()))<1023
assert len(re.findall(r'^\s*(?:Public |Private )?(?:Sub|Function)\s+',code,re.M))==len(re.findall(r'^\s*End (?:Sub|Function)\s*$',code,re.M))
(out/'mod_SQL_SpotCheck.bas').write_bytes(code.replace('\n','\r\n').encode('cp1252'))
test=code.replace('Attribute VB_Name = "mod_SQL_SpotCheck"','Attribute VB_Name = "mod_SC_Paginado"')
test=test.replace('"Spot Check"','"SC prueba " & partida')
(out/'mod_SC_Paginado.bas').write_bytes(test.replace('\n','\r\n').encode('cp1252'))
readme="""SPOT CHECK - PAGINACION ADAPTATIVA

Reemplazar solamente mod_SQL_SpotCheck por el .bas de este paquete.
No cambiar formulario ni instalar plantillas.

Antes de volcar los datos se calcula la altura de cada tarjeta:
encabezados, detalle, renglones extra del auditor, totales, observaciones,
separacion y filas altas para descripciones largas.
Se descuenta el encabezado repetido y los margenes del A4.

Se mantiene el orden de piezas. Se colocan dos si ambas entran completas.
Si la siguiente no entra, se inicia otra pagina antes de esa tarjeta.
No se reduce el texto para forzar dos piezas.
AgregarRenglonSpotCheck usa la misma estrategia al repaginar.

Si una tarjeta supera por si sola una pagina, se detecta antes de dibujar
y se informa que requiere una continuacion. Esta version no divide una pieza
en varias tarjetas ni inventa totales parciales.

PRUEBAS EN EXCEL
- Maximiliano, 0565513: 19 piezas, 16 paginas en esta configuracion.
  Pieza 1 completa en pagina 1; pieza 2 completa en pagina 2.
  Piezas 3 y 4 completas juntas en pagina 3.
  No quedaron saltos automaticos internos ni paginas adicionales a lo ancho.
- Facundo, 0565506: conserva 9 paginas para 18 piezas.
- Generacion con Access en modo lectura y hojas de prueba independientes.
"""
(out/'LEEME.txt').write_bytes(readme.replace('\n','\r\n').encode('cp1252'))
with ZipFile(root/'Spot_Check_Paginacion_Adaptativa.zip','w',ZIP_DEFLATED) as z:
    for name in ['mod_SQL_SpotCheck.bas','LEEME.txt']:z.write(out/name,arcname=name)
print(out/'mod_SQL_SpotCheck.bas')
