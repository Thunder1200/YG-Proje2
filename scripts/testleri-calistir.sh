#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[HATA] src/backend/.env dosyası bulunamadı!"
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
