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

is_project_process() {
  local pid="$1"
  local cmd
  cmd="$(ps -p "$pid" -o args= 2>/dev/null || true)"
  [[ "$cmd" =~ (node|npm|vite) ]]
}

if [[ -f "$PID_FILE" ]]; then
  PIDS=()
  while IFS= read -r pid || [[ -n "$pid" ]]; do
    pid="${pid//$'\r'/}"
    if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null && is_project_process "$pid"; then
      PIDS+=("$pid")
      kill_tree "$pid"
    fi
  done <"$PID_FILE"

  # Portların serbest kalması için süreçlerin kapanmasını kısa süre bekle (en fazla 3 sn)
  for _ in 1 2 3 4 5 6; do
    ALIVE=0
    for pid in "${PIDS[@]}"; do
      if kill -0 "$pid" 2>/dev/null; then
        ALIVE=1
        break
      fi
    done
    [[ "$ALIVE" -eq 0 ]] && break
    sleep 0.5
  done
  rm -f "$PID_FILE"
else
  echo "Kayıtlı PID dosyası bulunamadı ($PID_FILE)."
fi

echo "Tamamlandı! Sunucular durduruldu."
