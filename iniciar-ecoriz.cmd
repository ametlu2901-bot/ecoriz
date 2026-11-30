@echo off
rem Doble clic para levantar Ecoriz en local (base, API y pagina) y abrir el navegador.
rem Acepta los mismos parametros que iniciar-ecoriz.ps1: -Detener, -Reiniciar, -SinNavegador
chcp 65001 >nul
title Ecoriz
set "PS=powershell"
where pwsh >nul 2>nul && set "PS=pwsh"
%PS% -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0iniciar-ecoriz.ps1" %*
set "CODIGO=%ERRORLEVEL%"
if not "%CODIGO%"=="0" (echo. & echo   Algo fallo. Lee el mensaje de arriba. & pause & exit /b %CODIGO%)
if "%~1"=="" (echo   Puedes cerrar esta ventana. Ecoriz sigue corriendo. & timeout /t 8 >nul)
