#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

ENV_FILE="$ROOT/src/backend/.env"
ensure_runtime_paths
log_init "testleri-calistir.sh"

if [[ ! -f "$ENV_FILE" ]]; then
  print_human_error \
    "src/backend/.env dosyası bulunamadı." \
    "Otomatik testlerin yg_test veritabanına bağlanabilmesi için .env ayarı gerekir." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırıp .env dosyasını oluşturun."
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  print_human_error \
    "Node.js bulunamadı." \
    "Test paketi Node.js 18+ gerektirir." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırarak Node.js kurun."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  print_human_error \
    "Node.js sürümü eski ($(node -v))." \
    "Testler için en az Node.js 18+ gereklidir." \
    "Node.js LTS sürümüne yükseltip tekrar deneyin."
  exit 1
fi

if [[ ! -d "$ROOT/src/backend/node_modules" ]]; then
  print_human_error \
    "Backend bağımlılıkları (src/backend/node_modules) bulunamadı." \
    "Kurulum adımı henüz tamamlanmamış." \
    "./scripts/linux/kurulum.sh dosyasını çalıştırarak onaylı paket kurulumunu yapın."
  exit 1
fi

cd "$ROOT"
while IFS='=' read -r key value || [[ -n "$key" ]]; do
  key="${key//$'\r'/}"
  value="${value//$'\r'/}"
  key="${key#"${key%%[![:space:]]*}"}"
  key="${key%"${key##*[![:space:]]}"}"
  [[ -z "$key" || "$key" == \#* ]] && continue
  if [[ "$value" == \"*\" && "$value" == *\" ]] || [[ "$value" == \'*\' && "$value" == *\' ]]; then
    value="${value:1:${#value}-2}"
  fi
  export "$key=$value"
done <"$ENV_FILE"

unset DATABASE_URL
export PGDATABASE="yg_test"
FAILED=0

echo "=================================================="
echo " 1) Veri Bütünlüğü Testleri (100 Test)"
echo "=================================================="
node src/tests/integrity.test.mjs || FAILED=1

echo ""
echo "=================================================="
echo " 2) SQL Injection ve Güvenlik Testleri (103 Test)"
echo "=================================================="
node src/tests/sql-injection.test.mjs || FAILED=1

echo ""
echo "=================================================="
echo " 3) Uçtan Uca Entegrasyon Testleri (10 Senaryo)"
echo "=================================================="
node src/tests/integration.test.mjs || FAILED=1

echo ""
if [[ "$FAILED" -eq 0 ]]; then
  log_ok "Tüm test paketleri eksiksiz geçti! (213 / 213)"
else
  log_warn "Bir veya daha fazla test paketi başarısız oldu!"
fi
exit "$FAILED"
