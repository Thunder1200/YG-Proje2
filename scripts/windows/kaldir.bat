@echo off
setlocal
chcp 65001 >nul
set "SCRIPT_DIR=%~dp0"
set "PS_DRY="
set "PS_NI="
set "PS_MODE="
set "NO_PAUSE=0"

:parse_args
if "%~1"=="" goto :args_done
if /i "%~1"=="--dry-run" (
    set "PS_DRY=-DryRun"
    set "NO_PAUSE=1"
)
if /i "%~1"=="-DryRun" (
    set "PS_DRY=-DryRun"
    set "NO_PAUSE=1"
)
if /i "%~1"=="--non-interactive" (
    set "PS_NI=-NonInteractive"
    set "NO_PAUSE=1"
)
if /i "%~1"=="-NonInteractive" (
    set "PS_NI=-NonInteractive"
    set "NO_PAUSE=1"
)
if /i "%~1"=="--clean" set "PS_MODE=-Mode clean"
if /i "%~1"=="--select" set "PS_MODE=-Mode select"
shift
goto :parse_args

:args_done
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%..\lib\windows-ops.ps1" -Action uninstall %PS_DRY% %PS_NI% %PS_MODE%
set "RC=%ERRORLEVEL%"
if "%NO_PAUSE%"=="0" (
    echo.
    echo Pencereyi kapatmak icin bir tusa basin...
    pause >nul
)
endlocal & exit /b %RC%
