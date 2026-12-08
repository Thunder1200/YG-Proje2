@echo off
setlocal
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0..\lib\windows-ops.ps1" -Action uninstall %*
set "RC=%ERRORLEVEL%"
echo(%*| findstr /I "non-interactive dry-run" >nul
if errorlevel 1 (
    echo.
    echo Pencereyi kapatmak icin bir tusa basin...
    pause >nul
)
endlocal & exit /b %RC%
