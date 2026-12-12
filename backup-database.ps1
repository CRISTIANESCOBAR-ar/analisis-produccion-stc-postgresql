# =====================================================
# Script de Backup Automatico de PostgreSQL
# =====================================================
# Ejecutar diariamente con Task Scheduler o manualmente

param(
    [ValidateSet('Full', 'Focused')]
    [string]$Mode = 'Full',
    [string]$Reason = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$BACKUP_DIR = Join-Path $PSScriptRoot 'backups'
$BACKUP_DIR_D = "D:\Backups-STC"
$DATE = Get-Date -Format "yyyy-MM-dd_HH-mm-ss-fffffff"
$BACKUP_FILENAME = "stc_produccion_$DATE.sql"
$BACKUP_FILE = "$BACKUP_DIR\$BACKUP_FILENAME"
$CONTAINER_NAME = "stc_postgres"
$MIN_SIZE_MB = 10
$FOCUSED_FILENAME = "ensayos_criticos_$DATE.sql"
$FOCUSED_FILE = "$BACKUP_DIR\$FOCUSED_FILENAME"
$FOCUSED_TABLES = @(
    'tb_uster_par',
    'tb_uster_tbl',
    'tb_uster_carda_par',
    'tb_uster_carda_tbl',
    'tb_tensorapid_par',
    'tb_tensorapid_tbl',
    'tb_hvi_ensayos',
    'tb_hvi_detalles'
)

function Get-Sha256 {
    param([string]$Path)
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

function Copy-ToSecondaryDisk {
    param(
        [string]$SourceFile
    )

    if (-not (Test-Path 'D:\')) { throw 'La unidad D: no esta disponible: no hay copia secundaria.' }
    if (-not (Test-Path -LiteralPath $SourceFile)) { throw "No existe el archivo a copiar: $SourceFile" }

    # Copia el respaldo y su archivo .sha256; verifica cada uno por SHA-256 y nunca sobrescribe.
    foreach ($file in @($SourceFile, "$SourceFile.sha256")) {
        $target = Join-Path $BACKUP_DIR_D (Split-Path $file -Leaf)
        if (Test-Path -LiteralPath $target) { throw "El destino secundario ya existe: $target" }
        Copy-Item -LiteralPath $file -Destination $target
        if ((Get-Sha256 $file) -ne (Get-Sha256 $target)) { throw "La copia secundaria no coincide con el original: $target" }
    }
    Write-Host "Copia verificada en: $BACKUP_DIR_D\$(Split-Path $SourceFile -Leaf)"
}

function Test-DumpComplete {
    param([string]$Path)

    # El marcador de pg_dump esta en las ultimas lineas (puede seguir un \unrestrict).
    $tail = Get-Content -LiteralPath $Path -Tail 15 -Encoding UTF8
    return [bool]($tail | Where-Object { $_ -match '^-- PostgreSQL database dump complete' })
}

function Invoke-PgDumpToFile {
    param(
        [string]$DestinationFile,
        [string[]]$ExtraArgs = @()
    )

    if (Test-Path -LiteralPath $DestinationFile) { throw "El destino ya existe: $DestinationFile" }
    $partialFile = "$DestinationFile.partial"
    $remoteFile = "/tmp/$(Split-Path $DestinationFile -Leaf).partial"

    # pg_dump escribe el archivo DENTRO del contenedor y se copia en binario:
    # el pipeline de PowerShell agregaba BOM y convertia LF en CRLF (alteraba los datos COPY).
    $dumpArgs = @('exec', $CONTAINER_NAME, 'pg_dump', '-U', 'stc_user', '-d', 'stc_produccion', '--clean', '--if-exists', '-f', $remoteFile) + $ExtraArgs
    & podman @dumpArgs
    if ($LASTEXITCODE -ne 0) { throw "pg_dump fallo (codigo $LASTEXITCODE)." }
    & podman cp "${CONTAINER_NAME}:$remoteFile" $partialFile
    if ($LASTEXITCODE -ne 0) { throw "podman cp fallo (codigo $LASTEXITCODE)." }
    & podman exec $CONTAINER_NAME rm -f $remoteFile | Out-Null

    if (-not (Test-DumpComplete $partialFile)) {
        throw "El dump no tiene marcador de finalizacion. Se conserva (NO es un respaldo valido): $partialFile"
    }
    Move-Item -LiteralPath $partialFile -Destination $DestinationFile
    "$(Get-Sha256 $DestinationFile)  $(Split-Path $DestinationFile -Leaf)" | Set-Content -LiteralPath "$DestinationFile.sha256" -Encoding ASCII
}

# Crear directorios si no existen
if (-not (Test-Path $BACKUP_DIR)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR | Out-Null
    Write-Host "Directorio de backups creado: $BACKUP_DIR"
}
if (-not (Test-Path 'D:\')) { throw 'La unidad D: no esta disponible: abortando antes de respaldar.' }
if (-not (Test-Path $BACKUP_DIR_D)) {
    New-Item -ItemType Directory -Path $BACKUP_DIR_D | Out-Null
}

Write-Host "Iniciando backup de base de datos..."
Write-Host "Modo: $Mode"
if ($Reason) { Write-Host "Motivo: $Reason" }
if ($Mode -eq 'Full') {
    Write-Host "Archivo full: $BACKUP_FILE"
}
Write-Host "Archivo enfocado: $FOCUSED_FILE"

# Ejecutar pg_dump dentro del contenedor
try {
    if ($Mode -eq 'Full') {
        Invoke-PgDumpToFile -DestinationFile $BACKUP_FILE

        $fileSize = (Get-Item $BACKUP_FILE).Length / 1MB
        $fileSizeRounded = [math]::Round($fileSize, 2)

        if ($fileSize -lt $MIN_SIZE_MB) {
            Write-Host "ERROR: Backup muy pequeno ($fileSizeRounded MB) - puede estar incompleto. Se conserva para diagnostico."
            # Conservar el archivo fallido para diagnostico.
            throw 'Tamano de respaldo insuficiente.'
        }

        Write-Host "OK: Backup full completado: $fileSizeRounded MB"
        Copy-ToSecondaryDisk -SourceFile $BACKUP_FILE
        # Retencion desactivada: conservar todos los respaldos.
        # Remove-OldBackups -Directory $BACKUP_DIR -Filter 'stc_produccion_*.sql' -Keep 7 -Label 'C:'
        # Retencion desactivada: conservar todos los respaldos.
        # Remove-OldBackups -Directory $BACKUP_DIR_D -Filter 'stc_produccion_*.sql' -Keep 14 -Label 'D:'
    }

    $focusedArgs = @()
    foreach ($tableName in $FOCUSED_TABLES) {
        $focusedArgs += @('-t', $tableName)
    }
    Invoke-PgDumpToFile -DestinationFile $FOCUSED_FILE -ExtraArgs $focusedArgs

    $focusedSize = (Get-Item $FOCUSED_FILE).Length / 1KB
    $focusedSizeRounded = [math]::Round($focusedSize, 1)
    Write-Host "Backup enfocado: $FOCUSED_FILENAME ($focusedSizeRounded KB)"
    Copy-ToSecondaryDisk -SourceFile $FOCUSED_FILE
    # Remove-OldBackups -Directory $BACKUP_DIR -Filter 'ensayos_criticos_*.sql' -Keep 30 -Label 'C:'
    # Remove-OldBackups -Directory $BACKUP_DIR_D -Filter 'ensayos_criticos_*.sql' -Keep 60 -Label 'D:'

    Write-Host "Backup finalizado correctamente."

} catch {
    Write-Host "ERROR en el backup: $_"
    throw
}


