#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"

if [[ -d "$HOME/.local/bin" ]]; then
  PATH="$HOME/.local/bin:$PATH"
fi
if ! command -v node >/dev/null 2>&1 && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
fi
export PATH

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[HATA] src/backend/.env dosyası bulunamadı!"
  exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo "[HATA] node komutu bulunamadı! Lütfen Node.js 18+ kurun."
  exit 1
fi

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  echo "[HATA] Node.js $(node -v) sürümü çok eski. Testler için en az Node.js 18+ gereklidir."
  exit 1
fi

if [[ ! -d "$ROOT/src/backend/node_modules" ]]; then
  echo "[HATA] src/backend/node_modules bulunamadı! Önce src/backend içinde 'npm install' çalıştırın."
  exit 1
fi

cd "$ROOT"
while IFS='=' read -r key value; do
  key="${key//$'\r'/}"
  value="${value//$'\r'/}"
  [[ -z "$key" || "$key" == \#* ]] && continue
  export "$key=$value"
done <"$ENV_FILE"

export PGDATABASE="yg_test"
FAILED=0

echo "=================================================="
echo " 1) Veri Bütünlüğü Testleri (85 Test)"
echo "=================================================="
node src/tests/integrity.test.mjs || FAILED=1

echo ""
echo "=================================================="
echo " 2) SQL Injection ve Güvenlik Testleri (93 Test)"
echo "=================================================="
node src/tests/sql-injection.test.mjs || FAILED=1

echo ""
echo "=================================================="
echo " 3) Uçtan Uca Entegrasyon Testleri (8 Senaryo)"
echo "=================================================="
node src/tests/integration.test.mjs || FAILED=1

echo ""
if [[ "$FAILED" -eq 0 ]]; then
  echo "[BAŞARILI] Tüm test paketleri eksiksiz geçti!"
else
  echo "[HATA] Bir veya daha fazla test paketi başarısız oldu!"
fi
exit "$FAILED"
