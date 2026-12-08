@echo off
setlocal
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\lib\windows-ops.ps1" -Action stop
set "RC=%ERRORLEVEL%"
endlocal & exit /b %RC%
