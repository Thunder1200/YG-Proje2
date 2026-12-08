#!/usr/bin/env bash
# YG-Proje2 — Dinamik Linux Masaüstü / Uygulama Menüsü (.desktop) Kısayol Oluşturucu
# Sabit yol içermez; tüm yolları çalışma anında dinamik çözer ve Wayland/X11 uyumlu
# terminal-ac.sh üzerinden çift tıklanabilir başlatıcılar üretir.
# Kullanım: ./scripts/linux/kisayollari-olustur.sh [--desktop] [--dry-run] [--non-interactive]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

INCLUDE_DESKTOP=0
for arg in "$@"; do
  case "$arg" in
    --desktop) INCLUDE_DESKTOP=1 ;;
    --dry-run) DRY_RUN=1 ;;
    --non-interactive) NON_INTERACTIVE=1 ;;
  esac
done

log_init "kisayollari-olustur.sh"

APPS_DIR="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICON_PATH="$ROOT/src/frontend/public/assets/images/brand-logo.png"
TERM_WRAPPER="$ROOT/scripts/lib/terminal-ac.sh"

ENTRIES=(
  "yg-proje2-kurulum|YG-Proje2: Kurulum|Onaylı ve şeffaf kurulum sihirbazı|kurulum.sh"
  "yg-proje2-baslat|YG-Proje2: Projeyi Başlat|Backend ve Frontend sunucularını başlatır|projeyi-baslat.sh"
  "yg-proje2-durdur|YG-Proje2: Projeyi Durdur|Çalışan proje sunucularını güvenle kapatır|projeyi-durdur.sh"
  "yg-proje2-guncelle|YG-Proje2: Güncelle|Projeyi güvenli biçimde günceller|guncelle.sh"
  "yg-proje2-doctor|YG-Proje2: Sağlık Kontrolü|Sistem ve veritabanı durumunu denetler|saglik-kontrolu.sh"
  "yg-proje2-sifirla|YG-Proje2: Veritabanını Sıfırla|Veritabanını örnek verilerle yeniler|veritabanini-sifirla.sh"
  "yg-proje2-kaldir|YG-Proje2: Kaldır (Uninstall)|Kurulum dosyalarını güvenle temizler|kaldir.sh"
)

write_desktop_file() {
  local target_file="$1"
  local name="$2"
  local comment="$3"
  local script_file="$4"
  cat >"$target_file" <<EOF
[Desktop Entry]
Type=Application
Version=1.0
Name=$name
Comment=$comment
Exec=bash "$TERM_WRAPPER" "$ROOT/scripts/linux/$script_file"
Path=$ROOT
Icon=$ICON_PATH
Terminal=false
Categories=Development;Education;
EOF
  chmod +x "$target_file"
}

echo "=================================================="
echo " YG-Proje2 — Linux Masaüstü Kısayolları (.desktop)"
echo "=================================================="
log_info "Hedef uygulama menüsü dizini: $APPS_DIR"

if [[ "$DRY_RUN" -eq 1 ]]; then
  log_info "Önizleme (--dry-run) modu aktif; oluşturulacak kısayollar:"
  for row in "${ENTRIES[@]}"; do
    IFS='|' read -r id name _comment script_file <<<"$row"
    echo "  - $APPS_DIR/${id}.desktop -> scripts/linux/${script_file} ($name)"
    if [[ "$INCLUDE_DESKTOP" -eq 1 && -d "$HOME/Desktop" ]]; then
      echo "  - $HOME/Desktop/${id}.desktop -> scripts/linux/${script_file} ($name)"
    fi
  done
  exit 0
fi

mkdir -p "$APPS_DIR"
for row in "${ENTRIES[@]}"; do
  IFS='|' read -r id name comment script_file <<<"$row"
  dest="$APPS_DIR/${id}.desktop"
  write_desktop_file "$dest" "$name" "$comment" "$script_file"
  manifest_record_item "desktop-shortcut" "$dest" "Linux uygulama menüsü kısayolu ($name)"
  log_ok "Oluşturuldu: $dest"

  if [[ "$INCLUDE_DESKTOP" -eq 1 && -d "$HOME/Desktop" ]]; then
    desk_dest="$HOME/Desktop/${id}.desktop"
    write_desktop_file "$desk_dest" "$name" "$comment" "$script_file"
    manifest_record_item "desktop-shortcut" "$desk_dest" "Linux masaüstü kısayolu ($name)"
    log_ok "Masaüstüne eklendi: $desk_dest"
  fi
done

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

log_ok "Tüm Linux kısayolları oluşturuldu! Uygulama menüsünde 'YG-Proje2' aratarak tek tıkla başlatabilirsiniz."
