#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

PID_FILE="$ROOT/logs/.server.pids"
API_PORT="$(read_api_port)"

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

get_pid_cwd() {
  local pid="$1"
  if [[ -L "/proc/$pid/cwd" ]]; then
    readlink "/proc/$pid/cwd" 2>/dev/null || true
  elif command -v lsof >/dev/null 2>&1; then
    lsof -a -p "$pid" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n1 || true
  fi
}

is_project_process() {
  local pid="$1"
  local require_root_match="${2:-1}"
  # Kendi kabuğunu veya üst sürecini asla sonlandırma
  if [[ "$pid" -eq "$$" || "$pid" -eq "$PPID" ]]; then
    return 1
  fi
  local cmd cwd
  cmd="$(ps -p "$pid" -o args= 2>/dev/null || true)"
  [[ "$cmd" =~ (node|npm|vite) ]] || return 1

  if [[ "$require_root_match" -eq 0 ]]; then
    return 0
  fi

  # Port taramasıyla bulunan süreçlerin gerçekten bu projeye ait olduğunu doğrula
  if [[ "$cmd" == *"$ROOT"* || "$cmd" == *"yg-proje2"* ]]; then
    return 0
  fi
  cwd="$(get_pid_cwd "$pid")"
  if [[ -n "$cwd" && ( "$cwd" == "$ROOT" || "$cwd" == "$ROOT/"* ) ]]; then
    return 0
  fi
  return 1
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
  local require_root_match="${2:-1}"
  if [[ "$pid" =~ ^[0-9]+$ ]] && [[ "$pid" -gt 0 ]] && kill -0 "$pid" 2>/dev/null && is_project_process "$pid" "$require_root_match"; then
    PIDS+=("$pid")
    kill_tree "$pid"
  fi
}

# 1) Proje içi kayıtlı PID dosyasındaki proje süreçlerini kapat
if [[ -f "$PID_FILE" ]]; then
  while IFS= read -r pid || [[ -n "$pid" ]]; do
    pid="${pid//$'\r'/}"
    stop_if_project_pid "$pid" 0
  done <"$PID_FILE"
  rm -f "$PID_FILE"
fi

# 2) Yedek: API_PORT ve 5173 portlarında LISTEN durumundaki yalnızca bu projeye ait süreçleri kapat
for port in "$API_PORT" 5173; do
  while IFS= read -r pid || [[ -n "$pid" ]]; do
    pid="${pid//$'\r'/}"
    stop_if_project_pid "$pid" 1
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
