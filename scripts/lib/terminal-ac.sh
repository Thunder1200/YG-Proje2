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

# POSIX tek tırnaklı argüman kaçışı (GLib g_shell_parse_argv ile UTF-8/Türkçe tam uyumlu)
posix_quote() {
  local s="$1"
  printf "'%s'" "${s//\'/\'\\\'\'}"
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
  exec bash "$TARGET_SCRIPT" ${1+"$@"}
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
RUNNER_CMD='bash "$1" ${2+"${@:2}"}; code=$?; echo ""; echo "İşlem tamamlandı (çıkış kodu: $code). Kapatmak için Enter tuşuna basın..."; read -r _ || true; exit $code'

case "$TERM_BIN" in
  xdg-terminal-exec)
    exec xdg-terminal-exec bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  gnome-terminal)
    exec gnome-terminal -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  kgx)
    exec kgx -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  konsole)
    exec konsole -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  kitty)
    exec kitty bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  alacritty)
    exec alacritty -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  wezterm)
    exec wezterm start -- bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  foot)
    exec foot bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  xfce4-terminal|mate-terminal|terminator)
    exec "$TERM_BIN" -x bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  tilix)
    SINGLE_CMD="bash -c $(posix_quote "$RUNNER_CMD") _ $(posix_quote "$TARGET_SCRIPT")"
    for arg in ${1+"$@"}; do
      SINGLE_CMD+=" $(posix_quote "$arg")"
    done
    exec tilix -e "$SINGLE_CMD"
    ;;
  urxvt|xterm)
    exec "$TERM_BIN" -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
  *)
    exec "$TERM_BIN" -e bash -c "$RUNNER_CMD" _ "$TARGET_SCRIPT" ${1+"$@"}
    ;;
esac
