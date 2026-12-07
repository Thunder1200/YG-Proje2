@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."
set "ROOT=%CD%"

if not exist "%ROOT%\src\backend\.env" (
    echo [HATA] src\backend\.env dosyasi bulunamadi!
    echo Lutfen src\backend\.env.example dosyasini .env olarak kopyalayip PGPASSWORD alanini doldurun.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [HATA] npm komutu bulunamadi! Lutfen Node.js 18+ kurun.
    pause
    exit /b 1
)

set "API_PORT=3000"
for /f "usebackq eol=# tokens=1,* delims==" %%A in ("%ROOT%\src\backend\.env") do (
    if /i "%%A"=="PORT" if not "%%B"=="" set "API_PORT=%%B"
)

if not exist "%ROOT%\src\backend\node_modules" (
    echo [HAZIRLIK] Backend bagimliliklari yukleniyor ^(npm install^)...
    pushd "%ROOT%\src\backend"
    call npm install
    if errorlevel 1 (
        popd
        echo [HATA] Backend npm install basarisiz oldu!
        pause
        exit /b 1
    )
    popd
)

if not exist "%ROOT%\src\frontend\node_modules" (
    echo [HAZIRLIK] Frontend bagimliliklari yukleniyor ^(npm install^)...
    pushd "%ROOT%\src\frontend"
    call npm install
    if errorlevel 1 (
        popd
        echo [HATA] Frontend npm install basarisiz oldu!
        pause
        exit /b 1
    )
    popd
)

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
echo Hazir! Kapatmak icin scripts\projeyi-durdur.bat dosyasina cift tiklayabilirsin.
timeout /t 2 /nobreak >nul
endlocal
