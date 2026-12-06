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
if "%PGHOST%"=="" set "PGHOST=localhost"
if "%PGPORT%"=="" set "PGPORT=5432"
if "%PGUSER%"=="" set "PGUSER=postgres"

set "PSQL="
where psql >nul 2>&1
if not errorlevel 1 set "PSQL=psql"

if "%PSQL%"=="" (
    for %%V in (19 18 17 16 15 14 13) do (
        if "%PSQL%"=="" if exist "C:\Program Files\PostgreSQL\%%V\bin\psql.exe" (
            set "PSQL=C:\Program Files\PostgreSQL\%%V\bin\psql.exe"
        )
    )
)

if "%PSQL%"=="" (
    echo [HATA] psql.exe bulunamadi! PostgreSQL 13-19 kurulu ve PATH'te veya varsayilan klasorde olmalidir.
    pause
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
pause
exit /b 0

:fail
echo.
echo [HATA] Veritabani sifirlama sirasinda bir hata olustu!
pause
exit /b 1
