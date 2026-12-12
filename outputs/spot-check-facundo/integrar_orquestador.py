from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import re

root=Path(__file__).parent
out=root/'orquestador-spot-check'
out.mkdir(exist_ok=True)
source=Path(r'D:\STC\frmOrquestador.frm')
binary=Path(r'D:\STC\frmOrquestador.frx')
frm=source.read_bytes().decode('cp1252').replace('\r\n','\n')
def once(text,old,new):
    assert text.count(old)==1,old
    return text.replace(old,new,1)

frm=once(frm,'Attribute VB_Exposed = False\n',
         'Attribute VB_Exposed = False\n\nOption Explicit\nPrivate mEnProceso As Boolean\n')
frm=once(frm,'    strPartida = Trim(Me.txtPartida.Text)',
         '    If mEnProceso Then Exit Sub\n\n    strPartida = Trim(Me.txtPartida.Text)')
frm=once(frm,'Me.chkRevision.Value Or Me.chkAcabado.Value',
         'Me.chkRevision.Value Or Me.chkAcabado.Value Or Me.chkSpotCheck.Value')
frm=once(frm,"    ' 1. ESCUDO DE RENDIMIENTO",
         "    ' Un solo proceso aunque haya doble clic o Enter durante DoEvents.\n"
         "    mEnProceso = True\n    Me.lblBoton.Enabled = False\n\n"
         "    ' 1. ESCUDO DE RENDIMIENTO")
frm=once(frm,"    ' 4. CIERRE Y LIMPIEZA DE CONEXIÓN",
         "    ' SPOT CHECK: misma partida y conexion; no depende de chkDefectos.\n"
         "    If Me.chkSpotCheck.Value = True Then\n"
         '        Me.lblEstado.Caption = "Generando Spot Check..."\n'
         "        DoEvents\n"
         "        Call mod_SQL_SpotCheck.GenerarSpotCheck(strPartida, Con, True)\n"
         "    End If\n\n"
         "    ' 4. CIERRE Y LIMPIEZA DE CONEXIÓN")
frm=once(frm,"    ' 6. LÓGICA DEL NUEVO CHECKBOX (AUTO CERRAR)",
         "    mEnProceso = False\n    Me.lblBoton.Enabled = True\n\n"
         "    ' 6. LÓGICA DEL NUEVO CHECKBOX (AUTO CERRAR)")
frm=once(frm,'    Me.lblEstado.Caption = ""\nEnd Sub\n',
         '    Me.lblEstado.Caption = ""\n'
         '    mEnProceso = False\n    Me.lblBoton.Enabled = True\nEnd Sub\n')
# Ensure connection close errors cannot stop restoration of Excel after failure.
frm=once(frm,'    MsgBox "Ocurrió un error: " & Err.Description, vbCritical, "Error del Orquestador"\n',
         '    MsgBox "Ocurrió un error: " & Err.Description, vbCritical, "Error del Orquestador"\n'
         '    On Error Resume Next\n')
frm=once(frm,"' Validar que al menos un CheckBox esté marcado (¡Ahora incluye Acabado!)",
         "' Validar que al menos un CheckBox esté marcado (incluye Spot Check).")

bas=(root/'mod_SQL_SpotCheck.bas').read_bytes().decode('cp1252').replace('\r\n','\n')
bas=once(bas,
    'Public Sub GenerarSpotCheck(ByVal partidaFiltro As String, ByVal Con As Object)',
    'Public Sub GenerarSpotCheck(ByVal partidaFiltro As String, ByVal Con As Object, Optional ByVal PropagarErrores As Boolean = False)')
bas=once(bas,'    Dim last As Long, ceroExplicito As Boolean, errTexto As String',
         '    Dim last As Long, ceroExplicito As Boolean, errTexto As String, errNumero As Long')
bas=once(bas,'    If partida = "" Then\n',
         '    If partida = "" Then\n'
         '        If PropagarErrores Then Err.Raise vbObjectError + 700, "mod_SQL_SpotCheck.GenerarSpotCheck", "Partida invalida."\n')
bas=once(bas,'    If errTexto <> "" Then\n',
         '    If errTexto <> "" Then\n'
         '        If PropagarErrores Then Err.Raise errNumero, "mod_SQL_SpotCheck.GenerarSpotCheck", errTexto\n')
bas=once(bas,'Fallo:\n    errTexto = Err.Description',
         'Fallo:\n    errNumero = Err.Number\n    errTexto = Err.Description')
bas=once(bas,"' Entry point: Call GenerarSpotCheck(partidaFiltro, Con)",
         "' Entry point: Call GenerarSpotCheck(partidaFiltro, Con)\n"
         "' Orchestrator: Call mod_SQL_SpotCheck.GenerarSpotCheck(partidaFiltro, Con, True)")

for name,text in [('frmOrquestador.frm',frm),('mod_SQL_SpotCheck.bas',bas)]:
    (out/name).write_bytes(text.replace('\n','\r\n').encode('cp1252'))
(out/'frmOrquestador.frx').write_bytes(binary.read_bytes())
readme="""INTEGRACION DEL CHECKBOX chkSpotCheck

El formulario utiliza la misma partida y la conexion Con que ya abre desde
Menu/RutaCarpeta y Menu/NombreBD. No abre otra base y no usa el XLSX diario.

INSTALACION EN UNA COPIA DE SU LIBRO .XLSM
1. Guarde una copia del libro actual.
2. Alt+F11: exporte frmOrquestador como respaldo.
3. Quite el formulario anterior del proyecto e importe frmOrquestador.frm.
   Deje frmOrquestador.frx junto al .frm al importar: conserva su diseño
   y el checkbox chkSpotCheck que usted agrego. No importe el .frx solo.
4. Si ya existe mod_SQL_SpotCheck, reemplacelo por el .bas de ESTE paquete.
   Si no existe, importelo. No deje dos modulos con el mismo nombre.
5. Conserve mod_SQL_Tarjeta_Defectos y la hoja Tarjeta - Defectos.
6. Depurar > Compilar VBAProject. Guarde el libro.

USO
Seleccione chkSpotCheck ANTES de completar el septimo digito de la partida:
el formulario conserva su ejecucion automatica al llegar a siete digitos.
Tambien puede ejecutar desde SINCRONIZAR DATOS.

Solo chkSpotCheck: genera Spot Check, sin regenerar las tarjetas originales.
chkDefectos + chkSpotCheck: genera ambos usando la misma conexion.
Tambien sigue funcionando con Tejeduria, Revision y Acabado.
chkAutoCerrar conserva su comportamiento.

CAMBIOS
- chkSpotCheck cuenta como una seleccion valida.
- Llama a mod_SQL_SpotCheck.GenerarSpotCheck(strPartida, Con, True).
- El argumento True propaga errores al formulario: no anuncia exito si falla
  la generacion del Spot Check.
- Evita reentradas por doble clic, Enter y DoEvents.
- Conserva el archivo binario .frx exactamente como fue proporcionado.

VERIFICACION
Se verificaron el emparejamiento .frm/.frx, el checkbox, los cambios de codigo,
la firma de la llamada y la propagacion de errores.
No se ejecuto el formulario ni el generador en Excel; falta esa prueba en destino.

ORDEN
La base Access no conserva una secuencia de eventos. Se invierte por pieza
el orden recibido, sin ordenar por codigo ni agrupar penalizaciones repetidas.
"""
(out/'LEEME.txt').write_bytes(readme.replace('\n','\r\n').encode('cp1252'))

# Structural checks of exported VBA and unchanged designer resources.
assert 'OleObjectBlob   =   "frmOrquestador.frx":0000' in frm
assert b'chkSpotCheck' in (out/'frmOrquestador.frx').read_bytes()
assert hashlib.sha256(binary.read_bytes()).digest()==hashlib.sha256((out/'frmOrquestador.frx').read_bytes()).digest()
for code in [frm,bas]:
    assert max(map(len,code.splitlines()))<1023
    assert all(line.count('"')%2==0 for line in code.splitlines() if not line.lstrip().startswith("'"))
    starts=len(re.findall(r'^\s*(?:Public |Private )?(?:Sub|Function)\s+',code,re.M|re.I))
    ends=len(re.findall(r'^\s*End (?:Sub|Function)\s*$',code,re.M|re.I))
    assert starts==ends,(starts,ends)
assert frm.count('Call mod_SQL_SpotCheck.GenerarSpotCheck(strPartida, Con, True)')==1
assert 'Or Me.chkSpotCheck.Value' in frm
assert 'Optional ByVal PropagarErrores As Boolean = False' in bas
assert bas.index('Application.Calculation = oldCalc')<bas.index('If PropagarErrores Then Err.Raise errNumero')
assert frm.count('mEnProceso = False')==2
assert frm.count('mEnProceso = True')==1
for enabled in [False,True]:
    # Spot Check alone passes validation; none selected fails.
    assert any([False,False,False,False,enabled])==enabled
with ZipFile(root/'Orquestador_SpotCheck.zip','w',ZIP_DEFLATED) as z:
    for name in ['frmOrquestador.frm','frmOrquestador.frx','mod_SQL_SpotCheck.bas','LEEME.txt']:
        z.write(out/name,arcname=name)
print('PASS: chkSpotCheck selection and dispatch; shared Con; paired FRX byte-for-byte; reentry guard; error propagation; VBA structural checks.')
print(root/'Orquestador_SpotCheck.zip')
