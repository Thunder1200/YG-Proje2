#!/usr/bin/env bash
# YG-Proje2 — Evrensel Linux Terminal Açıcı (Wayland ve X11 uyumlu)
# Kullanım:
#   ./scripts/lib/terminal-ac.sh --check
#   ./scripts/lib/terminal-ac.sh /yol/script.sh [argumanlar...]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=common.sh
source "$SCRIPT_DIR/common.sh"

find_terminal_emulator() {
  local candidate
  for candidate in \
    xdg-terminal-exec \
    gnome-terminal \
    kgx \
    konsole \
    kitty \
    alacritty \
    wezterm \
    foot \
    xfce4-terminal \
    mate-terminal \
    tilix \
    terminator \
    urxvt \
    xterm; do
    if command -v "$candidate" >/dev/null 2>&1; then
      printf '%s' "$candidate"
      return 0
    fi
  done
  return 1
}

if [[ "${1:-}" == "--check" || "${1:-}" == "--dry-run" ]]; then
  TERM_BIN="$(find_terminal_emulator || true)"
  if [[ -n "$TERM_BIN" ]]; then
    echo "Bulunan terminal emülatörü: $TERM_BIN"
    exit 0
  else
    echo "Desteklenen grafik terminal emülatörü bulunamadı (Wayland/X11)."
    exit 0
  fi
fi

if [[ "$#" -lt 1 ]]; then
  print_human_error \
    "Çalıştırılacak script belirtilmedi." \
    "terminal-ac.sh başlatıcısına hedef dosya yolu verilmedi." \
    "Lütfen bir .desktop kısayolundan veya './scripts/lib/terminal-ac.sh ./scripts/linux/kurulum.sh' şeklinde çalıştırın."
  exit 1
fi

TARGET_SCRIPT="$1"
shift

if [[ ! -f "$TARGET_SCRIPT" ]]; then
  print_human_error \
    "Hedef script bulunamadı." \
    "İstenen dosya mevcut değil: $TARGET_SCRIPT" \
    "Proje klasörünün taşınmadığından emin olun ve gerekirse kısayolları yeniden oluşturun."
  exit 1
fi

# Eğer zaten etkileşimli bir terminaldeysek doğrudan çalıştır
if [[ -t 0 && -t 1 && -z "${YG_FORCE_NEW_TERMINAL:-}" ]]; then
  exec bash "$TARGET_SCRIPT" "$@"
fi

TERM_BIN="$(find_terminal_emulator || true)"
if [[ -z "$TERM_BIN" ]]; then
  print_human_error \
    "Sistemde açılacak bir terminal uygulaması bulunamadı." \
    "Yaygın Linux terminal uygulamalarından (gnome-terminal, konsole, kitty, alacritty, foot, xterm vb.) hiçbiri kurulu değil." \
    "Herhangi bir terminal uygulamasını açıp proje klasöründe 'bash scripts/linux/kurulum.sh' komutunu çalıştırın."
  exit 1
fi

# Komutu güvenli biçimde sarmala ve bitişte kullanıcı pencereyi okuyabilsin diye bekle
RUNNER_CMD='bash "$1" "${@:2}"; code=$?; echo ""; echo "İşlem tamamlandı (çıkış kodu: $code). Kapatmak için Enter tuşuna basın..."; read -r _ || true; exit $code'

case "$TERM_BIN" in
  xdg-terminal-exec)
    exec xdg-terminal-exec bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  gnome-terminal)
    exec gnome-terminal -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  kgx)
    exec kgx -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  konsole)
    exec konsole -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  kitty)
    exec kitty bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  alacritty)
    exec alacritty -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  wezterm)
    exec wezterm start -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  foot)
    exec foot bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  xfce4-terminal|mate-terminal|tilix|terminator|urxvt|xterm)
    exec "$TERM_BIN" -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
  *)
    exec "$TERM_BIN" -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" "$@"
    ;;
esac
