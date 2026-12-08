#!/usr/bin/env bash
# YG-Proje2 — Sistem Sağlık Kontrolü (Doctor) (Linux / macOS / Git Bash)
# Kullanım: ./scripts/linux/saglik-kontrolu.sh [--non-interactive]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

for arg in "$@"; do
  case "$arg" in
    --non-interactive) NON_INTERACTIVE=1 ;;
  esac
done

ensure_runtime_paths
log_init "saglik-kontrolu.sh"

echo "=================================================="
echo " YG-Proje2 — Sistem Sağlık Kontrolü (Doctor)"
echo "=================================================="
log_write "INFO" "Calisma dizini: $ROOT"

ERRORS=0
WARNINGS=0

# 1. Node.js 18+ kontrolü
if command -v node >/dev/null 2>&1; then
  NODE_VER="$(node -v)"
  NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
  if [[ "$NODE_MAJOR" -ge 18 ]]; then
    log_ok "Node.js hazır (${NODE_VER}, gereken: 18+)."
  else
    print_human_error \
      "Node.js sürümü eski (${NODE_VER})." \
      "Bu proje Node.js 18 veya üzerini gerektirir." \
      "Node.js LTS sürümünü kurun veya ./scripts/linux/kurulum.sh dosyasını çalıştırın."
    ERRORS=$((ERRORS + 1))
  fi
else
  print_human_error \
    "Node.js kurulu değil." \
    "Uygulamanın arka uç ve arayüz sunucuları Node.js ile çalışır." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırarak kurabilirsiniz."
  ERRORS=$((ERRORS + 1))
fi

# 2. npm kontrolü
if command -v npm >/dev/null 2>&1; then
  log_ok "npm paket yöneticisi hazır (v$(npm -v))."
else
  log_warn "npm komutu bulunamadı. Node.js paketini yeniden kurun."
  ERRORS=$((ERRORS + 1))
fi

# 3. PostgreSQL CLI (psql) kontrolü
PSQL_BIN=""
if command -v psql >/dev/null 2>&1; then
  PSQL_BIN="$(command -v psql)"
elif [[ "$(detect_os)" == "windows-bash" ]]; then
  for pf_dir in "${PROGRAMFILES:-}" "${PROGRAMFILES_X86:-}"; do
    [[ -z "$pf_dir" ]] && continue
    for ver in 19 18 17 16 15 14 13; do
      if [[ -x "$pf_dir/PostgreSQL/$ver/bin/psql.exe" ]]; then
        PSQL_BIN="$pf_dir/PostgreSQL/$ver/bin/psql.exe"
        break 2
      fi
    done
  done
fi

if [[ -n "$PSQL_BIN" ]]; then
  PG_VER="$("$PSQL_BIN" --version 2>/dev/null || echo 'psql')"
  log_ok "PostgreSQL CLI hazır (${PG_VER})."
else
  log_warn "PostgreSQL CLI (psql) bulunamadı. Veritabanı sıfırlama için PostgreSQL 13+ gerekir."
  WARNINGS=$((WARNINGS + 1))
fi

# 4. .env kontrolü
ENV_FILE="$ROOT/src/backend/.env"
API_PORT="$(read_env_value "PORT" "3000")"
if [[ -f "$ENV_FILE" ]]; then
  ENV_DB_URL="$(read_env_value "DATABASE_URL" "")"
  ENV_PG_PASS="$(read_env_value "PGPASSWORD" "")"
  ENV_JWT="$(read_env_value "JWT_SECRET" "")"
  if [[ -n "$ENV_DB_URL" ]] || [[ -n "$ENV_PG_PASS" && "$ENV_PG_PASS" != "BURAYA_SIFRENIZI_YAZIN" ]]; then
    log_ok "src/backend/.env dosyası mevcut ve veritabanı ayarları tanımlı (PORT=${API_PORT})."
  else
    log_warn "src/backend/.env içinde PGPASSWORD veya DATABASE_URL eksik ya da örnek değerde."
    WARNINGS=$((WARNINGS + 1))
  fi
  if [[ -z "$ENV_JWT" ]]; then
    log_warn "src/backend/.env içinde JWT_SECRET tanımlı değil (geliştirme varsayılanı kullanılacak)."
    WARNINGS=$((WARNINGS + 1))
  fi
else
  log_warn "src/backend/.env dosyası bulunamadı. ./scripts/linux/kurulum.sh ile oluşturabilirsiniz."
  WARNINGS=$((WARNINGS + 1))
fi

# 5. PostgreSQL canlı bağlantı testi (psql ve .env varsa)
if [[ -n "$PSQL_BIN" && -f "$ENV_FILE" ]]; then
  PGHOST_VAL="$(read_env_value "PGHOST" "localhost")"
  PGPORT_VAL="$(read_env_value "PGPORT" "5432")"
  PGUSER_VAL="$(read_env_value "PGUSER" "postgres")"
  PGDB_VAL="$(read_env_value "PGDATABASE" "yg_proje2")"
  PGPASS_VAL="$(read_env_value "PGPASSWORD" "")"
  if PGPASSWORD="$PGPASS_VAL" "$PSQL_BIN" -h "$PGHOST_VAL" -p "$PGPORT_VAL" -U "$PGUSER_VAL" -d "$PGDB_VAL" -tAc "SELECT 1;" >/dev/null 2>&1; then
    log_ok "PostgreSQL veritabanına (${PGDB_VAL}) bağlantı başarılı."
  else
    log_warn "PostgreSQL (${PGDB_VAL}) bağlantısı kurulamadı. Servisin çalıştığını ve .env şifresini kontrol edin."
    WARNINGS=$((WARNINGS + 1))
  fi
fi

# 6. Bağımlılık klasörleri
if [[ -d "$ROOT/src/backend/node_modules" ]]; then
  log_ok "Backend bağımlılıkları (src/backend/node_modules) hazır."
else
  log_warn "Backend bağımlılıkları eksik. ./scripts/linux/kurulum.sh çalıştırın."
  WARNINGS=$((WARNINGS + 1))
fi

if [[ -d "$ROOT/src/frontend/node_modules" ]]; then
  log_ok "Frontend bağımlılıkları (src/frontend/node_modules) hazır."
else
  log_warn "Frontend bağımlılıkları eksik. ./scripts/linux/kurulum.sh çalıştırın."
  WARNINGS=$((WARNINGS + 1))
fi

# 7. Port kontrolü
port_in_use() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
  elif command -v ss >/dev/null 2>&1; then
    ss -tln "sport = :$port" 2>/dev/null | grep -q LISTEN
  else
    return 1
  fi
}

if port_in_use "$API_PORT"; then
  log_info "Backend portu (${API_PORT}) şu an dinleniyor (sunucu zaten açık olabilir)."
else
  log_ok "Backend portu (${API_PORT}) boş ve kullanıma hazır."
fi

if port_in_use 5173; then
  log_info "Frontend portu (5173) şu an dinleniyor (arayüz zaten açık olabilir)."
else
  log_ok "Frontend portu (5173) boş ve kullanıma hazır."
fi

# 8. Script satır sonu (LF) ve çalışma izni kontrolü (Linux/macOS)
if [[ "$(detect_os)" != "windows-bash" ]]; then
  NON_EXEC=0
  for sc in "$ROOT"/scripts/linux/*.sh "$ROOT"/scripts/lib/*.sh "$ROOT"/scripts/macos/*.command; do
    [[ -f "$sc" ]] || continue
    if [[ ! -x "$sc" ]]; then
      NON_EXEC=$((NON_EXEC + 1))
    fi
  done
  if [[ "$NON_EXEC" -eq 0 ]]; then
    log_ok "Tüm Unix scriptleri çalıştırılabilir (+x) iznine sahip."
  else
    log_warn "${NON_EXEC} scriptte çalıştırma izni (+x) eksik. 'chmod +x scripts/linux/*.sh scripts/lib/*.sh scripts/macos/*.command' çalıştırabilirsiniz."
    WARNINGS=$((WARNINGS + 1))
  fi
fi

echo ""
echo "--------------------------------------------------"
if [[ "$ERRORS" -eq 0 && "$WARNINGS" -eq 0 ]]; then
  log_ok "Tüm sağlık kontrolleri sorunsuz geçti! Uygulama çalıştırılmaya hazır."
elif [[ "$ERRORS" -eq 0 ]]; then
  log_warn "Kritik hata yok, ancak ${WARNINGS} uyarı bulundu. Yukarıdaki önerileri inceleyin."
else
  printf '%s[HATA]%s %d kritik hata ve %d uyarı bulundu.\n' "$C_RED" "$C_RESET" "$ERRORS" "$WARNINGS"
fi
echo "Gizlilik korumalı log: logs/last-run.log"
exit "$ERRORS"
