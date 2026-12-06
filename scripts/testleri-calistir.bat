@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0.."

if not exist "src\backend\.env" (
    echo [HATA] src\backend\.env dosyasi bulunamadi!
    pause
    exit /b 1
)

for /f "usebackq eol=# tokens=1,* delims==" %%A in ("src\backend\.env") do (
    if not "%%A"=="" set "%%A=%%B"
)
set "DATABASE_URL="
set "PGDATABASE=yg_test"
set "FAILED=0"

echo ==================================================
echo  1) Veri Butunlugu Testleri (100 Test)
echo ==================================================
node src\tests\integrity.test.mjs
if errorlevel 1 set "FAILED=1"

echo.
echo ==================================================
echo  2) SQL Injection ve Guvenlik Testleri (103 Test)
echo ==================================================
node src\tests\sql-injection.test.mjs
if errorlevel 1 set "FAILED=1"

echo.
echo ==================================================
echo  3) Uctan Uca Entegrasyon Testleri (10 Senaryo)
echo ==================================================
node src\tests\integration.test.mjs
if errorlevel 1 set "FAILED=1"

echo.
if "%FAILED%"=="0" (
    echo [BASARILI] Tum test paketleri eksiksiz gecti!
) else (
    echo [HATA] Bir veya daha fazla test paketi basarisiz oldu!
)
echo Pencereyi kapatmak icin bir tusa basin...
pause >nul
exit /b %FAILED%
