#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "[HATA] src/backend/.env dosyası bulunamadı!"
  exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
  echo "[HATA] psql komutu bulunamadı! PostgreSQL CLI (psql) kurulu ve PATH'te olmalıdır."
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

export PGCLIENTENCODING="UTF8"
PGHOST="${PGHOST:-localhost}"
PGPORT="${PGPORT:-5432}"
PGUSER="${PGUSER:-postgres}"

echo "=================================================="
echo " Veritabanları Sıfırlanıyor (yg_proje2 ve yg_test)"
echo "=================================================="

for db in yg_proje2 yg_test; do
  echo ""
  echo "[$db] Oluşturuluyor ve schema.sql + seed.sql yükleniyor..."
  psql -U "$PGUSER" -h "$PGHOST" -p "$PGPORT" -d postgres -v ON_ERROR_STOP=1 \
    -c "DROP DATABASE IF EXISTS $db WITH (FORCE);"
  psql -U "$PGUSER" -h "$PGHOST" -p "$PGPORT" -d postgres -v ON_ERROR_STOP=1 \
    -c "CREATE DATABASE $db;"
  psql -U "$PGUSER" -h "$PGHOST" -p "$PGPORT" -d "$db" -v ON_ERROR_STOP=1 -f src/db/schema.sql
  psql -U "$PGUSER" -h "$PGHOST" -p "$PGPORT" -d "$db" -v ON_ERROR_STOP=1 -f src/db/seed.sql
done

echo ""
echo "[BAŞARILI] yg_proje2 ve yg_test tertemiz sıfırlandı!"
