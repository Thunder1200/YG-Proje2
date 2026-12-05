#!/usr/bin/env bash
set -euo pipefail

PID_FILE="/tmp/yg-proje2.pids"

echo "Backend ve Frontend sunucuları kapatılıyor..."

kill_tree() {
  local pid="$1"
  local child
  if command -v pgrep >/dev/null 2>&1; then
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do
      kill_tree "$child"
    done
  else
    pkill -P "$pid" 2>/dev/null || true
  fi
  kill "$pid" 2>/dev/null || true
}

if [[ -f "$PID_FILE" ]]; then
  while IFS= read -r pid; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill_tree "$pid"
    fi
  done <"$PID_FILE"
  rm -f "$PID_FILE"
else
  echo "Kayıtlı PID dosyası bulunamadı ($PID_FILE)."
fi

echo "Tamamlandı! Sunucular durduruldu."
