<#
  Levanta Ecoriz en local con un solo comando:
    1. PostgreSQL en el puerto 5433 (carpeta C:\Users\<usuario>\ecoriz-db)
    2. API (Express) en el puerto 3010
    3. Página (Vite) en el puerto 5174
  y abre el navegador en el inicio de sesión.

  Uso:
    .\iniciar-ecoriz.ps1              levanta lo que falte y abre el navegador
    .\iniciar-ecoriz.ps1 -SinNavegador  igual, pero sin abrir el navegador
    .\iniciar-ecoriz.ps1 -Detener     apaga la página, la API y la base
    .\iniciar-ecoriz.ps1 -Reiniciar   vuelve a cargar los datos de demostración (borra lo que se haya creado)

  Si algo ya está corriendo, no lo duplica.
#>
param(
  [switch]$Detener,
  [switch]$SinNavegador,
  [switch]$Reiniciar
)

$ErrorActionPreference = 'Stop'
trap {
  Write-Host ''
  Write-Host "  ✗ No se pudo levantar Ecoriz: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '    Prueba apagar todo con  iniciar-ecoriz.cmd -Detener  y volver a abrirlo.' -ForegroundColor DarkGray
  Write-Host ''
  exit 1
}
$raiz = $PSScriptRoot
$backend = Join-Path $raiz 'backend'
$frontend = Join-Path $raiz 'frontend'
$carpetaDb = Join-Path $env:USERPROFILE 'ecoriz-db'
$binDb = Join-Path $carpetaDb 'node_modules\@embedded-postgres\windows-x64\native\bin'
$datosDb = Join-Path $carpetaDb 'data'
$shell = (Get-Process -Id $PID).Path   # la misma PowerShell que está corriendo este script

function Test-Puerto([int]$puerto) {
  [bool](Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue)
}

function Wait-Puerto([int]$puerto, [int]$segundos, [string]$nombre) {
  $limite = (Get-Date).AddSeconds($segundos)
  while (-not (Test-Puerto $puerto)) {
    if ((Get-Date) -gt $limite) { throw "$nombre no respondió en el puerto $puerto después de $segundos s." }
    Start-Sleep -Milliseconds 400
  }
}

function Stop-Puerto([int]$puerto, [string]$nombre) {
  $conexiones = Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue
  if (-not $conexiones) { Write-Host "  · $nombre ya estaba apagado" -ForegroundColor DarkGray; return }
  $conexiones | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object {
    Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
  }
  Write-Host "  ✓ $nombre apagado" -ForegroundColor Green
}

Write-Host ''
Write-Host '  Ecoriz' -ForegroundColor Green

# ---------- Apagar ----------
if ($Detener) {
  Stop-Puerto 5174 'Página (5174)'
  Stop-Puerto 3010 'API (3010)'
  # Cierra también las consolas ocultas donde corrían la página y la API
  Get-CimInstance Win32_Process -Filter "Name='pwsh.exe' OR Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*Ecoriz ·*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  if (Test-Puerto 5433) {
    & (Join-Path $binDb 'pg_ctl.exe') -D $datosDb stop -m fast -w *> $null
    Write-Host '  ✓ Base de datos apagada' -ForegroundColor Green
  } else {
    Write-Host '  · Base de datos ya estaba apagada' -ForegroundColor DarkGray
  }
  Write-Host ''
  return
}

# ---------- 1. Base de datos ----------
if (Test-Puerto 5433) {
  Write-Host '  · Base de datos ya estaba encendida (5433)' -ForegroundColor DarkGray
} else {
  if (-not (Test-Path (Join-Path $datosDb 'PG_VERSION'))) {
    throw "No encuentro la base en $datosDb. Hay que volver a crearla (pídeselo a Claude)."
  }
  # Start-Process sin -Wait: pg_ctl deja el servidor corriendo en segundo plano
  Start-Process -FilePath (Join-Path $binDb 'pg_ctl.exe') -WindowStyle Hidden `
    -ArgumentList @('-D', "`"$datosDb`"", '-l', "`"$(Join-Path $carpetaDb 'pg.log')`"", '-o', '"-p 5433"', 'start')
  Wait-Puerto 5433 30 'La base de datos'
  Write-Host '  ✓ Base de datos encendida (5433)' -ForegroundColor Green
}

if ($Reiniciar) {
  Push-Location $backend
  try { npm run base:reiniciar } finally { Pop-Location }
  Write-Host '  ✓ Datos de demostración cargados de nuevo' -ForegroundColor Green
}

# ---------- 2. API ----------
if (Test-Puerto 3010) {
  Write-Host '  · API ya estaba encendida (3010)' -ForegroundColor DarkGray
} else {
  # node directo (no --watch): con OneDrive, --watch se reinicia a cada rato.
  # Oculta a propósito: si se hace clic en una consola de Windows, entra en modo «Seleccionar» y congela el programa.
  Start-Process -FilePath $shell -WorkingDirectory $backend -WindowStyle Hidden `
    -ArgumentList @('-NoExit', '-Command', '$Host.UI.RawUI.WindowTitle = ''Ecoriz · API 3010''; node servidor.js')
  Wait-Puerto 3010 30 'La API'
  Write-Host '  ✓ API encendida (3010)' -ForegroundColor Green
}

# ---------- 3. Página ----------
if (Test-Puerto 5174) {
  Write-Host '  · Página ya estaba encendida (5174)' -ForegroundColor DarkGray
} else {
  $config = if (Test-Path (Join-Path $frontend 'vite.config.local.js')) { '--config vite.config.local.js ' } else { '' }
  Start-Process -FilePath $shell -WorkingDirectory $frontend -WindowStyle Hidden `
    -ArgumentList @('-NoExit', '-Command', "`$Host.UI.RawUI.WindowTitle = 'Ecoriz · Página 5174'; npx vite $config--port 5174 --strictPort")
  Wait-Puerto 5174 60 'La página'
  Write-Host '  ✓ Página encendida (5174)' -ForegroundColor Green
}

Write-Host ''
Write-Host '  Listo:  http://localhost:5174/login      (clientes)' -ForegroundColor Cyan
Write-Host '          http://localhost:5174/personal   (entidades y organizaciones)' -ForegroundColor Cyan
Write-Host '  Para apagar todo:  iniciar-ecoriz.cmd -Detener' -ForegroundColor DarkGray
Write-Host ''

if (-not $SinNavegador) { Start-Process 'http://localhost:5174/login' }
