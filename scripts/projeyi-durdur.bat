@echo off
chcp 65001 >nul

echo Backend ve Frontend sunuculari kapatiliyor...
taskkill /FI "WINDOWTITLE eq YG-Proje2 Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq YG-Proje2 Frontend*" /T /F >nul 2>&1

echo Tamamlandi! Sunucular durduruldu.
timeout /t 2 /nobreak >nul
