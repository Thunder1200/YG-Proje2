#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="$ROOT/src/backend/.env"
PID_FILE="/tmp/yg-proje2.pids"

API_PORT="3000"
if [[ -f "$ENV_FILE" ]]; then
  RAW_PORT="$(grep -E '^[[:space:]]*PORT=' "$ENV_FILE" | tail -n1 | cut -d= -f2- | tr -d '\r' | xargs || true)"
  if [[ "$RAW_PORT" =~ ^[0-9]+$ ]]; then
    API_PORT="$RAW_PORT"
  fi
fi

echo "Backend (${API_PORT}) ve Frontend (5173) sunucuları kapatılıyor..."

kill_tree() {
  local pid="$1"
  local child
  if command -v pgrep >/dev/null 2>&1; then
    for child in $(pgrep -P "$pid" 2>/dev/null || true); do
      kill_tree "$child"
    done
  elif command -v pkill >/dev/null 2>&1; then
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

find_port_pids() {
  local port="$1"
  if command -v lsof >/dev/null 2>&1; then
    lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true
  elif command -v ss >/dev/null 2>&1; then
    ss -tlnp "sport = :$port" 2>/dev/null | sed -n 's/.*pid=\([0-9][0-9]*\).*/\1/p' | sort -u || true
  elif command -v fuser >/dev/null 2>&1; then
    fuser -n tcp "$port" 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+$' | sort -u || true
  fi
}

PIDS=()

stop_if_project_pid() {
  local pid="$1"
  if [[ "$pid" =~ ^[0-9]+$ ]] && [[ "$pid" -gt 0 ]] && kill -0 "$pid" 2>/dev/null && is_project_process "$pid"; then
    PIDS+=("$pid")
    kill_tree "$pid"
  fi
}

# 1) Kayıtlı PID dosyasındaki proje süreçlerini kapat
if [[ -f "$PID_FILE" ]]; then
  while IFS= read -r pid || [[ -n "$pid" ]]; do
    pid="${pid//$'\r'/}"
    stop_if_project_pid "$pid"
  done <"$PID_FILE"
  rm -f "$PID_FILE"
fi

# 2) Yedek: API_PORT ve 5173 portlarında LISTEN durumundaki proje süreçlerini kapat
for port in "$API_PORT" 5173; do
  while IFS= read -r pid || [[ -n "$pid" ]]; do
    pid="${pid//$'\r'/}"
    stop_if_project_pid "$pid"
  done < <(find_port_pids "$port")
done

# Portların serbest kalması için süreçlerin kapanmasını kısa süre bekle (en fazla 3 sn)
if [[ "${#PIDS[@]}" -gt 0 ]]; then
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
  echo "Tamamlandı! Sunucular durduruldu."
else
  echo "Port ${API_PORT} ve 5173 üzerinde çalışan proje sunucusu bulunamadı."
fi
