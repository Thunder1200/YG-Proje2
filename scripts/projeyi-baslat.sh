#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"
PID_FILE="/tmp/yg-proje2.pids"
BACKEND_LOG="/tmp/yg-proje2-backend.log"
FRONTEND_LOG="/tmp/yg-proje2-frontend.log"

# Kullanıcı dizinindeki Node/npm kurulumlarını (ör. ~/.local/bin, nvm) PATH'e ekle
if [[ -d "$HOME/.local/bin" ]]; then
  PATH="$HOME/.local/bin:$PATH"
fi
if ! command -v npm >/dev/null 2>&1 && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi
export PATH

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[HATA] src/backend/.env dosyası bulunamadı!"
  echo "Lütfen src/backend/.env.example dosyasını .env olarak kopyalayıp PGPASSWORD alanını doldurun."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[HATA] node komutu bulunamadı! Lütfen Node.js 18+ kurun."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  echo "[HATA] Node.js $(node -v) sürümü çok eski. Bu proje en az Node.js 18+ gerektirir."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "[HATA] npm komutu bulunamadı! Lütfen npm içeren Node.js 18+ kurun."
  exit 1
fi

# .env içinden PORT değerini oku (yoksa 3000)
API_PORT="$(grep -E '^PORT=' "$ENV_FILE" | tail -n1 | cut -d= -f2- | tr -d '\r' | xargs || true)"
API_PORT="${API_PORT:-3000}"

# Önceki çalışan süreçler varsa temizle
if [[ -f "$PID_FILE" ]]; then
  "$ROOT/scripts/projeyi-durdur.sh" >/dev/null 2>&1 || true
fi

# Bağımlılıklar eksikse otomatik yükle
if [[ ! -d "$ROOT/src/backend/node_modules" ]]; then
  echo "[HAZIRLIK] Backend bağımlılıkları yükleniyor (npm install)..."
  (cd "$ROOT/src/backend" && npm install)
fi

if [[ ! -d "$ROOT/src/frontend/node_modules" ]]; then
  echo "[HAZIRLIK] Frontend bağımlılıkları yükleniyor (npm install)..."
  (cd "$ROOT/src/frontend" && npm install)
fi

echo "=================================================="
echo " Staj ve Sektör Yetkinlik Haritası Başlatılıyor"
echo "=================================================="

echo "[1/3] Backend sunucusu açılıyor (http://localhost:${API_PORT})..."
(cd "$ROOT/src/backend" && exec nohup npm start </dev/null >"$BACKEND_LOG" 2>&1) &
BACKEND_PID=$!

echo "[2/3] Frontend sunucusu açılıyor (http://localhost:5173)..."
(cd "$ROOT/src/frontend" && VITE_API_TARGET="http://localhost:${API_PORT}" exec nohup npm run dev </dev/null >"$FRONTEND_LOG" 2>&1) &
FRONTEND_PID=$!

printf "%s\n%s\n" "$BACKEND_PID" "$FRONTEND_PID" >"$PID_FILE"

echo "[3/3] Sunucuların hazır olması bekleniyor..."

check_http() {
  node -e "
    fetch(process.argv[1])
      .then((r) => process.exit(r.ok ? 0 : 1))
      .catch(() => process.exit(1));
  " "$1" >/dev/null 2>&1
}

BACKEND_READY=0
FRONTEND_READY=0
for _ in $(seq 1 30); do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo ""
    echo "[HATA] Backend sunucusu başlatılırken kapandı! Log ($BACKEND_LOG):"
    cat "$BACKEND_LOG" || true
    "$ROOT/scripts/projeyi-durdur.sh" >/dev/null 2>&1 || true
    exit 1
  fi

  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    echo ""
    echo "[HATA] Frontend sunucusu başlatılırken kapandı! Log ($FRONTEND_LOG):"
    cat "$FRONTEND_LOG" || true
    "$ROOT/scripts/projeyi-durdur.sh" >/dev/null 2>&1 || true
    exit 1
  fi

  if [[ "$BACKEND_READY" -eq 0 ]] && check_http "http://localhost:${API_PORT}/api/health"; then
    BACKEND_READY=1
  fi
  if [[ "$FRONTEND_READY" -eq 0 ]] && check_http "http://localhost:5173/"; then
    FRONTEND_READY=1
  fi

  if [[ "$BACKEND_READY" -eq 1 && "$FRONTEND_READY" -eq 1 ]]; then
    break
  fi
  sleep 0.5
done

if [[ "$BACKEND_READY" -ne 1 || "$FRONTEND_READY" -ne 1 ]]; then
  echo ""
  echo "[HATA] Sunucular zamanında yanıt vermedi (Backend=${BACKEND_READY}, Frontend=${FRONTEND_READY})."
  echo "--- Backend Log ($BACKEND_LOG) ---"
  cat "$BACKEND_LOG" || true
  echo "--- Frontend Log ($FRONTEND_LOG) ---"
  cat "$FRONTEND_LOG" || true
  "$ROOT/scripts/projeyi-durdur.sh" >/dev/null 2>&1 || true
  exit 1
fi

if command -v open >/dev/null 2>&1; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
fi

echo ""
echo "Hazır! Adres: http://localhost:5173"
echo "API Sağlık: http://localhost:${API_PORT}/api/health"
echo "Loglar: $BACKEND_LOG | $FRONTEND_LOG"
echo "Durdurmak için: ./scripts/projeyi-durdur.sh"
