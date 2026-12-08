#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

for arg in ${1+"$@"}; do
  case "$arg" in
    --non-interactive) NON_INTERACTIVE=1 ;;
  esac
done

ENV_FILE="$ROOT/src/backend/.env"
mkdir -p "$ROOT/logs"
PID_FILE="$ROOT/logs/.server.pids"
BACKEND_LOG="$ROOT/logs/backend.log"
FRONTEND_LOG="$ROOT/logs/frontend.log"

ensure_runtime_paths
log_init "projeyi-baslat.sh"

if [[ ! -f "$ENV_FILE" ]]; then
  print_human_error \
    "src/backend/.env ayar dosyası bulunamadı." \
    "Proje kurulumu henüz tamamlanmamış veya ayar dosyası oluşturulmamış." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırın veya src/backend/.env.example dosyasını .env olarak kopyalayıp PGPASSWORD alanını doldurun."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  print_human_error \
    "Node.js bulunamadı." \
    "Sistemde Node.js 18+ kurulu değil veya PATH içinde yer almıyor." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırarak onaylı kurulumu başlatın."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  print_human_error \
    "Node.js sürümü eski ($(node -v))." \
    "Bu proje en az Node.js 18+ gerektirir." \
    "Node.js LTS sürümüne yükseltin veya ./scripts/linux/kurulum.sh çalıştırın."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  print_human_error \
    "npm komutu bulunamadı." \
    "Node.js kurulumu eksik veya npm PATH içinde değil." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırın."
  exit 1
fi

# .env içinden PORT değerini oku (yoksa 3000)
API_PORT="$(read_api_port)"

# Önceki çalışan süreçler varsa temizle
if [[ -f "$PID_FILE" ]]; then
  "$ROOT/scripts/linux/projeyi-durdur.sh" >/dev/null 2>&1 || true
fi

# Bağımlılıklar eksikse ONAYSIZ indirme yapma — 3. Altın Standart gereği açık E/H onayı al
MISSING_B=0
MISSING_F=0
TOTAL_MB=0
if [[ ! -d "$ROOT/src/backend/node_modules" ]]; then
  MISSING_B=1
  TOTAL_MB=$((TOTAL_MB + 14))
fi
if [[ ! -d "$ROOT/src/frontend/node_modules" ]]; then
  MISSING_F=1
  TOTAL_MB=$((TOTAL_MB + 48))
fi

if [[ "$MISSING_B" -eq 1 || "$MISSING_F" -eq 1 ]]; then
  echo "=================================================="
  echo "[UYARI] Eksik Proje Bağımlılıkları Tespit Edildi"
  echo "=================================================="
  if [[ "$MISSING_B" -eq 1 ]]; then
    echo " - Backend Paketleri (src/backend/node_modules): ~14 MB — Express API sunucusunu çalıştırır."
  fi
  if [[ "$MISSING_F" -eq 1 ]]; then
    echo " - Frontend Paketleri (src/frontend/node_modules): ~48 MB — Vue 3 web arayüzünü çalıştırır."
  fi
  echo "Tahmini toplam indirme boyutu: ~${TOTAL_MB} MB"
  echo ""

  if ! confirm_yn "Eksik paketleri şimdi indirmek (npm ci) ister misiniz?"; then
    log_info "İndirme iptal edildi. Kurulum için istediğiniz zaman ./scripts/linux/kurulum.sh dosyasını çalıştırabilirsiniz."
    exit 0
  fi

  if [[ "$MISSING_B" -eq 1 ]]; then
    log_info "Backend bağımlılıkları yükleniyor (npm ci)..."
    (cd "$ROOT/src/backend" && npm ci --no-audit --no-fund)
    manifest_record_item "directory" "src/backend/node_modules" "Backend npm paketleri"
  fi
  if [[ "$MISSING_F" -eq 1 ]]; then
    log_info "Frontend bağımlılıkları yükleniyor (npm ci)..."
    (cd "$ROOT/src/frontend" && npm ci --no-audit --no-fund)
    manifest_record_item "directory" "src/frontend/node_modules" "Frontend npm paketleri"
  fi
fi

echo "=================================================="
echo " Staj ve Sektör Yetkinlik Haritası Başlatılıyor"
echo "=================================================="

echo "[1/3] Backend sunucusu açılıyor (http://localhost:${API_PORT})..."
(umask 077; cd "$ROOT/src/backend" && exec nohup npm start </dev/null >"$BACKEND_LOG" 2>&1) &
BACKEND_PID=$!

echo "[2/3] Frontend sunucusu açılıyor (http://localhost:5173)..."
(umask 077; cd "$ROOT/src/frontend" && VITE_API_TARGET="http://localhost:${API_PORT}" exec nohup npm run dev </dev/null >"$FRONTEND_LOG" 2>&1) &
FRONTEND_PID=$!

(umask 077; printf "%s\n%s\n" "$BACKEND_PID" "$FRONTEND_PID" >"$PID_FILE")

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
    print_human_error \
      "Backend sunucusu başlatılırken kapandı." \
      "Veritabanı bağlantısı kurulamadı veya ${API_PORT} portu başka bir uygulama tarafından kullanılıyor olabilir." \
      "./scripts/linux/saglik-kontrolu.sh dosyasını çalıştırıp PostgreSQL bağlantısını ve .env ayarlarını kontrol edin."
    "$ROOT/scripts/linux/projeyi-durdur.sh" >/dev/null 2>&1 || true
    exit 1
  fi

  if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
    print_human_error \
      "Frontend sunucusu başlatılırken kapandı." \
      "5173 portu meşgul veya frontend paketleri eksik olabilir." \
      "./scripts/linux/projeyi-durdur.sh ve ardından ./scripts/linux/saglik-kontrolu.sh çalıştırın."
    "$ROOT/scripts/linux/projeyi-durdur.sh" >/dev/null 2>&1 || true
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
  print_human_error \
    "Sunucular zamanında yanıt vermedi (Backend=${BACKEND_READY}, Frontend=${FRONTEND_READY})." \
    "PostgreSQL servisi çalışmıyor veya port çakışması yaşanıyor olabilir." \
    "./scripts/linux/saglik-kontrolu.sh dosyasını çalıştırarak detaylı tanıyı görün."
  "$ROOT/scripts/linux/projeyi-durdur.sh" >/dev/null 2>&1 || true
  exit 1
fi

if command -v open >/dev/null 2>&1; then
  open "http://localhost:5173" >/dev/null 2>&1 || true
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
fi

log_ok "Hazır! Arayüz: http://localhost:5173 | API: http://localhost:${API_PORT}/api/health"
echo "Durdurmak için: ./scripts/linux/projeyi-durdur.sh"
