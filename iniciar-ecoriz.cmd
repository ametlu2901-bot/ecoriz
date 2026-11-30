@echo off
rem Doble clic para levantar Ecoriz en local (base, API y pagina) y abrir el navegador.
rem Acepta los mismos parametros que iniciar-ecoriz.ps1: -Detener, -Reiniciar, -SinNavegador
where pwsh >nul 2>nul && (pwsh -NoProfile -File "%~dp0iniciar-ecoriz.ps1" %*) || (powershell -NoProfile -File "%~dp0iniciar-ecoriz.ps1" %*)
if "%~1"=="" pause
