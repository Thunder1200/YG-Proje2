#!/usr/bin/env bash
set -euo pipefail

PID_FILE="/tmp/yg-proje2.pids"

echo "Backend ve Frontend sunucuları kapatılıyor..."

if [[ -f "$PID_FILE" ]]; then
  while IFS= read -r pid; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      # Alt süreçleri (npm -> node/vite) de temizle
      pkill -P "$pid" 2>/dev/null || true
      kill "$pid" 2>/dev/null || true
    fi
  done <"$PID_FILE"
  rm -f "$PID_FILE"
else
  echo "Kayıtlı PID dosyası bulunamadı ($PID_FILE)."
fi

echo "Tamamlandı! Sunucular durduruldu."
