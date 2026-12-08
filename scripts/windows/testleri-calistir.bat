@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0..\.."

set "NON_INTERACTIVE=0"
echo(%*| findstr /I "non-interactive" >nul
if not errorlevel 1 set "NON_INTERACTIVE=1"

if not exist "src\backend\.env" (
    echo ==================================================
    echo [HATA] Islem Tamamlanamadi
    echo ==================================================
    echo Ne oldu:             src\backend\.env dosyasi bulunamadi.
    echo Neden oldu:          Testlerin veritabanina baglanabilmesi icin .env ayari gerekir.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasini calistirip .env ayarini olusturun.
    if "%NON_INTERACTIVE%"=="0" pause
    exit /b 1
)

if not exist "src\backend\node_modules" (
    echo ==================================================
    echo [HATA] Islem Tamamlanamadi
    echo ==================================================
    echo Ne oldu:             Backend bagimliliklari ^(src\backend\node_modules^) eksik.
    echo Neden oldu:          Testleri calistirmak icin gereken paketler henuz kurulmamis.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasini calistirip onayli kurulumu tamamlayin.
    if "%NON_INTERACTIVE%"=="0" pause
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
    echo [BASARILI] Tum test paketleri eksiksiz gecti! ^(213 / 213^)
) else (
    echo [HATA] Bir veya daha fazla test paketi basarisiz oldu!
)
if "%NON_INTERACTIVE%"=="0" (
    echo Pencereyi kapatmak icin bir tusa basin...
    pause >nul
)
exit /b %FAILED%
