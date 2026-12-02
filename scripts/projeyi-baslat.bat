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

echo ==================================================
echo  Staj ve Sektor Yetkinlik Haritasi Baslatiliyor
echo ==================================================

echo [1/3] Backend sunucusu aciliyor (http://localhost:3000)...
start "YG-Proje2 Backend :3000" /D "%ROOT%\src\backend" cmd /k "npm start"

echo [2/3] Frontend sunucusu aciliyor (http://localhost:5173)...
start "YG-Proje2 Frontend :5173" /D "%ROOT%\src\frontend" cmd /k "npm run dev"

echo [3/3] Sunucular hazirlaniyor, tarayici acilacak...
timeout /t 4 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo Hazir! Kapatmak icin scripts\projeyi-durdur.bat dosyasina cift tiklayabilirsin.
timeout /t 2 /nobreak >nul
