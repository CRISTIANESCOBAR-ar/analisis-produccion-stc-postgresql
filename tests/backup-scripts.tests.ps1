# Pruebas de regresion de los scripts de respaldo (sin dependencias; no toca produccion).
# Uso: powershell -NoProfile -File tests\backup-scripts.tests.ps1   (exit 0 = OK)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$failures = New-Object System.Collections.ArrayList
function Assert-True($cond, $msg) { if ($cond) { Write-Host "PASS  $msg" } else { Write-Host "FAIL  $msg"; [void]$failures.Add($msg) } }

function Get-Ast($name) {
    $tokens = $null; $errors = $null
    $ast = [Management.Automation.Language.Parser]::ParseFile((Join-Path $root $name), [ref]$tokens, [ref]$errors)
    return @{ Ast = $ast; Errors = $errors }
}

# 1. Los cuatro scripts parsean sin errores
foreach ($n in 'run-nightly-backup.ps1', 'backup-database.ps1', 'start-db.ps1', 'register-nightly-backup-task.ps1') {
    Assert-True ((Get-Ast $n).Errors.Count -eq 0) "$n parsea sin errores"
}

# 2. param debe ser la primera sentencia ejecutable (causa del fallo nocturno: exit 1)
foreach ($n in 'run-nightly-backup.ps1', 'backup-database.ps1') {
    $ast = (Get-Ast $n).Ast
    Assert-True ($null -ne $ast.ParamBlock -and $ast.ParamBlock.Extent.StartOffset -lt $ast.EndBlock.Statements[0].Extent.StartOffset) "$n declara param antes de cualquier sentencia"
}

# 3. Sin eliminacion automatica ni secretos en la salida
foreach ($n in 'backup-database.ps1', 'run-nightly-backup.ps1') {
    $code = (Get-Content (Join-Path $root $n) | Where-Object { $_ -notmatch '^\s*#' }) -join "`n"
    Assert-True ($code -notmatch 'Remove-Item|Remove-OldBackups|prune') "$n no elimina archivos ni hace prune"
}
Assert-True ((Get-Content (Join-Path $root 'start-db.ps1') -Raw) -notmatch 'stc_password') 'start-db.ps1 no contiene la contrasena'

# 4. Test-DumpComplete: exige marcador de finalizacion (dump parcial nunca es valido)
$fn = (Get-Ast 'backup-database.ps1').Ast.FindAll({ param($a) $a -is [Management.Automation.Language.FunctionDefinitionAst] -and $a.Name -eq 'Test-DumpComplete' }, $true)[0]
. ([scriptblock]::Create($fn.Extent.Text))
$tmp = Join-Path ([IO.Path]::GetTempPath()) "dumptest_$([guid]::NewGuid().ToString('N'))"
try {
    Set-Content $tmp "-- inicio`nCOPY t FROM stdin;`n1`n" -Encoding ASCII
    Assert-True (-not (Test-DumpComplete $tmp)) 'dump truncado se rechaza'
    Set-Content $tmp '' -Encoding ASCII
    Assert-True (-not (Test-DumpComplete $tmp)) 'archivo vacio se rechaza'
    Set-Content $tmp "-- x`n--`n-- PostgreSQL database dump complete`n--`n`n\unrestrict abc`n" -Encoding ASCII
    Assert-True (Test-DumpComplete $tmp) 'dump con marcador (seguido de \unrestrict) se acepta'
} finally { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue }

if ($failures.Count -gt 0) { Write-Host "$($failures.Count) prueba(s) fallaron"; exit 1 }
Write-Host 'Todas las pruebas pasaron'; exit 0