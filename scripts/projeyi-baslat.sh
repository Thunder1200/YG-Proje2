#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"
PID_FILE="/tmp/yg-proje2.pids"
BACKEND_LOG="/tmp/yg-proje2-backend.log"
FRONTEND_LOG="/tmp/yg-proje2-frontend.log"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[HATA] src/backend/.env dosyası bulunamadı!"
  echo "Lütfen src/backend/.env.example dosyasını .env olarak kopyalayıp PGPASSWORD alanını doldurun."
  exit 1
fi

echo "=================================================="
echo " Staj ve Sektör Yetkinlik Haritası Başlatılıyor"
echo "=================================================="

echo "[1/3] Backend sunucusu açılıyor (http://localhost:3000)..."
(cd "$ROOT/src/backend" && npm start >"$BACKEND_LOG" 2>&1) &
BACKEND_PID=$!

echo "[2/3] Frontend sunucusu açılıyor (http://localhost:5173)..."
(cd "$ROOT/src/frontend" && npm run dev >"$FRONTEND_LOG" 2>&1) &
FRONTEND_PID=$!

printf "%s\n%s\n" "$BACKEND_PID" "$FRONTEND_PID" >"$PID_FILE"

echo "[3/3] Sunucular hazırlanıyor..."
sleep 3

if command -v open >/dev/null 2>&1; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
fi

echo ""
echo "Hazır! Adres: http://localhost:5173"
echo "Loglar: $BACKEND_LOG | $FRONTEND_LOG"
echo "Durdurmak için: ./scripts/projeyi-durdur.sh"
