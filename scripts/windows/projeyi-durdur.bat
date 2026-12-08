@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0..\.."

set "API_PORT=3000"
if exist "src\backend\.env" (
    for /f "usebackq eol=# tokens=1,* delims==" %%A in ("src\backend\.env") do (
        if /i "%%A"=="PORT" if not "%%B"=="" set "API_PORT=%%B"
    )
)

echo Backend (%API_PORT%) ve Frontend (5173) sunuculari kapatiliyor...

set "STOPPED=0"

for %%P in (%API_PORT% 5173) do (
    for /f "tokens=5" %%I in ('netstat -ano ^| findstr /I "LISTENING" ^| findstr /C:":%%P "') do (
        if not "%%I"=="0" (
            tasklist /FI "PID eq %%I" /FO CSV /NH 2>nul | findstr /I "node.exe" >nul
            if not errorlevel 1 (
                taskkill /F /T /PID %%I >nul 2>&1
                if not errorlevel 1 (
                    echo  - Port %%P uzerindeki node.exe sureci ^(PID %%I^) durduruldu.
                    set /a STOPPED+=1
                )
            )
        )
    )
)

if !STOPPED! GTR 0 (
    echo Tamamlandi! Toplam !STOPPED! sunucu sureci durduruldu.
) else (
    echo Port %API_PORT% ve 5173 uzerinde calisan proje sunucusu bulunamadi.
)
endlocal
exit /b 0
