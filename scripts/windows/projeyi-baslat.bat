@echo off
setlocal
chcp 65001 >nul
set "SCRIPT_DIR=%~dp0"
cd /d "%SCRIPT_DIR%..\.."
set "ROOT=%CD%"
set "NON_INTERACTIVE=0"

:parse_args
if "%~1"=="" goto :args_done
if /i "%~1"=="--non-interactive" set "NON_INTERACTIVE=1"
if /i "%~1"=="-NonInteractive" set "NON_INTERACTIVE=1"
shift
goto :parse_args

:args_done
if not exist "%ROOT%\src\backend\.env" (
    echo ==================================================
    echo [HATA] Islem Tamamlanamadi
    echo ==================================================
    echo Ne oldu:             src\backend\.env ayar dosyasi bulunamadi.
    echo Neden oldu:          Proje kurulumu henuz yapilmamis veya ayar dosyasi olusturulmamis.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasina cift tiklayin veya .env.example dosyasini .env olarak kopyalayip PGPASSWORD alanini doldurun.
    if "%NON_INTERACTIVE%"=="0" pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo ==================================================
    echo [HATA] Islem Tamamlanamadi
    echo ==================================================
    echo Ne oldu:             Node.js / npm bulunamadi.
    echo Neden oldu:          Bilgisayarda Node.js 18+ kurulu degil veya PATH'e eklenmemis.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasini calistirin veya https://nodejs.org adresinden Node.js LTS kurun.
    if "%NON_INTERACTIVE%"=="0" pause
    exit /b 1
)

set "API_PORT=3000"
for /f "usebackq delims=" %%P in (`powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_DIR%..\lib\windows-ops.ps1" -Action get-port`) do (
    set "API_PORT=%%P"
)

set "MISSING_B=0"
set "MISSING_F=0"
set "TOTAL_MB=0"
if not exist "%ROOT%\src\backend\node_modules" (
    set "MISSING_B=1"
    set /a TOTAL_MB+=14
)
if not exist "%ROOT%\src\frontend\node_modules" (
    set "MISSING_F=1"
    set /a TOTAL_MB+=48
)

if "%MISSING_B%"=="1" goto :ask_deps
if "%MISSING_F%"=="1" goto :ask_deps
goto :start_servers

:ask_deps
setlocal EnableDelayedExpansion
echo ==================================================
echo [UYARI] Eksik Proje Bagimliliklari Tespit Edildi
echo ==================================================
if "!MISSING_B!"=="1" echo  - Backend Paketleri ^(src\backend\node_modules^): ~14 MB - Express API sunucusunu calistirir.
if "!MISSING_F!"=="1" echo  - Frontend Paketleri ^(src\frontend\node_modules^): ~48 MB - Vue 3 web arayuzunu calistirir.
echo Tahmini toplam indirme boyutu: ~!TOTAL_MB! MB
echo.
if "%NON_INTERACTIVE%"=="1" (
    echo [BILGI] Etkilesimsiz modda onaysiz indirme yapilmaz. Lutfen scripts\windows\kurulum.bat calistirin.
    endlocal
    exit /b 1
)
set "ANS=H"
set /p "ANS=Eksik paketleri simdi indirmek ^(npm ci^) ister misiniz? [E/H] ^(varsayilan: H^): "
if /i not "!ANS!"=="E" if /i not "!ANS!"=="EVET" (
    echo [BILGI] Indirme iptal edildi. Kurulum icin istediginiz zaman scripts\windows\kurulum.bat dosyasina cift tiklayabilirsiniz.
    pause
    endlocal
    exit /b 0
)
endlocal

if "%MISSING_B%"=="1" (
    echo [HAZIRLIK] Backend bagimliliklari yukleniyor ^(npm ci^)...
    pushd "%ROOT%\src\backend"
    call npm ci --no-audit --no-fund
    if errorlevel 1 (
        popd
        echo [HATA] Backend npm ci basarisiz oldu! Internet baglantinizi kontrol edip scripts\windows\kurulum.bat calistirin.
        pause
        exit /b 1
    )
    popd
)

if "%MISSING_F%"=="1" (
    echo [HAZIRLIK] Frontend bagimliliklari yukleniyor ^(npm ci^)...
    pushd "%ROOT%\src\frontend"
    call npm ci --no-audit --no-fund
    if errorlevel 1 (
        popd
        echo [HATA] Frontend npm ci basarisiz oldu! Internet baglantinizi kontrol edip scripts\windows\kurulum.bat calistirin.
        pause
        exit /b 1
    )
    popd
)

:start_servers
echo ==================================================
echo  Staj ve Sektor Yetkinlik Haritasi Baslatiliyor
echo ==================================================

echo [1/3] Backend sunucusu aciliyor (http://localhost:%API_PORT%)...
start "YG-Proje2 Backend :%API_PORT%" /D "%ROOT%\src\backend" cmd /k "npm start"

echo [2/3] Frontend sunucusu aciliyor (http://localhost:5173)...
start "YG-Proje2 Frontend :5173" /D "%ROOT%\src\frontend" cmd /k "set VITE_API_TARGET=http://localhost:%API_PORT%&& npm run dev"

echo [3/3] Sunucular hazirlaniyor, tarayici acilacak...
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo Hazir! Kapatmak icin scripts\windows\projeyi-durdur.bat dosyasina cift tiklayabilirsin.
timeout /t 2 /nobreak >nul
endlocal
