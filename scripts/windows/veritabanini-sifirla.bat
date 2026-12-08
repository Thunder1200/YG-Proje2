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
    echo Neden oldu:          Veritabani baglanti ayarlari henuz olusturulmamis.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasina cift tiklayip .env ayarini tamamlayin.
    if "%NON_INTERACTIVE%"=="0" pause
    exit /b 1
)

for /f "usebackq eol=# tokens=1,* delims==" %%A in ("src\backend\.env") do (
    if not "%%A"=="" set "%%A=%%B"
)
if "%PGHOST%"=="" set "PGHOST=localhost"
if "%PGPORT%"=="" set "PGPORT=5432"
if "%PGUSER%"=="" set "PGUSER=postgres"

set "PSQL="
where psql >nul 2>&1
if not errorlevel 1 set "PSQL=psql"

if "%PSQL%"=="" (
    for %%V in (19 18 17 16 15 14 13) do (
        if "%PSQL%"=="" if exist "%ProgramFiles%\PostgreSQL\%%V\bin\psql.exe" (
            set "PSQL=%ProgramFiles%\PostgreSQL\%%V\bin\psql.exe"
        )
    )
)

if "%PSQL%"=="" if defined ProgramFiles(x86) (
    for %%V in (19 18 17 16 15 14 13) do (
        if "%PSQL%"=="" if exist "%ProgramFiles(x86)%\PostgreSQL\%%V\bin\psql.exe" (
            set "PSQL=%ProgramFiles(x86)%\PostgreSQL\%%V\bin\psql.exe"
        )
    )
)

if "%PSQL%"=="" (
    echo ==================================================
    echo [HATA] Islem Tamamlanamadi
    echo ==================================================
    echo Ne oldu:             psql.exe bulunamadi.
    echo Neden oldu:          PostgreSQL 13-19 kurulu degil veya PATH'te tanimli degil.
    echo Simdi ne yapmalisin: scripts\windows\kurulum.bat dosyasini calistirip PostgreSQL kurun ve tekrar deneyin.
    if "%NON_INTERACTIVE%"=="0" pause
    exit /b 1
)

set "PGCLIENTENCODING=UTF8"

echo ==================================================
echo  Veritabanlari Sifirlaniyor (yg_proje2 ve yg_test)
echo ==================================================

for %%D in (yg_proje2 yg_test) do (
    echo.
    echo [%%D] Olusturuluyor ve schema.sql + seed.sql yukleniyor...
    "%PSQL%" -U "%PGUSER%" -h "%PGHOST%" -p "%PGPORT%" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS %%D WITH (FORCE);"
    if errorlevel 1 goto :fail
    "%PSQL%" -U "%PGUSER%" -h "%PGHOST%" -p "%PGPORT%" -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE %%D;"
    if errorlevel 1 goto :fail
    "%PSQL%" -U "%PGUSER%" -h "%PGHOST%" -p "%PGPORT%" -d %%D -v ON_ERROR_STOP=1 -f src\db\schema.sql
    if errorlevel 1 goto :fail
    "%PSQL%" -U "%PGUSER%" -h "%PGHOST%" -p "%PGPORT%" -d %%D -v ON_ERROR_STOP=1 -f src\db\seed.sql
    if errorlevel 1 goto :fail
)

echo.
echo [BASARILI] yg_proje2 ve yg_test tertemiz sifirlandi!
if "%NON_INTERACTIVE%"=="0" pause
exit /b 0

:fail
echo.
echo ==================================================
echo [HATA] Islem Tamamlanamadi
echo ==================================================
echo Ne oldu:             Veritabani sifirlama sirasinda bir hata olustu.
echo Neden oldu:          PostgreSQL servisi kapali olabilir veya .env icindeki PGPASSWORD yanlis olabilir.
echo Simdi ne yapmalisin: scripts\windows\saglik-kontrolu.bat dosyasini calistirip PostgreSQL baglantisini kontrol edin.
if "%NON_INTERACTIVE%"=="0" pause
exit /b 1
