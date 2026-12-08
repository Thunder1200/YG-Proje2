#!/usr/bin/env bash
# YG-Proje2 — Güvenli Güncelleme Scripti (Linux / macOS)
# Kullanım: ./scripts/linux/guncelle.sh [--dry-run] [--non-interactive]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

for arg in ${1+"$@"}; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --non-interactive) NON_INTERACTIVE=1 ;;
  esac
done

ensure_runtime_paths
log_init "guncelle.sh"

echo "=================================================="
echo " YG-Proje2 — Güvenli Güncelleme"
echo "=================================================="

if ! command -v git >/dev/null 2>&1; then
  print_human_error \
    "Git komutu bulunamadı." \
    "Proje güncellemelerini güvenli biçimde çekebilmek için Git kurulu olmalıdır." \
    "Sistem paket yöneticinizle 'git' kurun ve ./scripts/linux/guncelle.sh komutunu tekrar çalıştırın."
  exit 1
fi

cd "$ROOT"

# 1. Yerel kaydedilmemiş değişiklik kontrolü
if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  print_human_error \
    "Kaydedilmemiş yerel değişiklikler tespit edildi; güncelleme güvenlik nedeniyle durduruldu." \
    "Kendi çalışmalarınızın üzerine yazılmasını önlemek için çalışma dizini temiz olmadan otomatik çekme yapılmaz." \
    "Değişikliklerinizi kaydedin ('git stash' veya 'git commit') ve tekrar deneyin. (.env ayarlarınız ve veritabanınız her zaman korunur.)"
  exit 1
fi

progress_bar 1 4 "Uzak depo kontrol ediliyor (git fetch)"
if [[ "$DRY_RUN" -eq 1 ]]; then
  log_info "Önizleme (--dry-run) modu aktif: git pull yapılmadan çıkılıyor."
  exit 0
fi

OLD_HEAD="$(git rev-parse HEAD)"
if ! git fetch --quiet; then
  print_human_error \
    "Uzak sunucuya bağlanılamadı." \
    "İnternet bağlantınız kesik veya GitHub erişimi engellenmiş olabilir." \
    "İnternet bağlantınızı kontrol edip ./scripts/linux/guncelle.sh dosyasını yeniden çalıştırın."
  exit 1
fi

progress_bar 2 4 "Güncellemeler indiriliyor (git pull --ff-only)"
if ! git pull --ff-only; then
  print_human_error \
    "Güncelleme otomatik olarak birleştirilemedi." \
    "Yerel dal ile uzak dal arasında çakışma (divergence) bulunuyor." \
    "Kendi verileriniz (.env ve veritabanı) güvendedir. Geliştirici terminalinden 'git status' ve 'git pull --rebase' ile çakışmayı çözün."
  exit 1
fi

NEW_HEAD="$(git rev-parse HEAD)"
progress_bar 3 4 "Değişen bağımlılıklar kontrol ediliyor"

if [[ "$OLD_HEAD" == "$NEW_HEAD" ]]; then
  log_ok "Proje zaten en güncel sürümde!"
else
  log_ok "Proje başarıyla güncellendi (${OLD_HEAD:0:7} -> ${NEW_HEAD:0:7})."
  CHANGED_FILES="$(git diff --name-only "$OLD_HEAD..$NEW_HEAD" 2>/dev/null || true)"
  BACKEND_CHANGED=0
  FRONTEND_CHANGED=0
  if printf '%s\n' "$CHANGED_FILES" | grep -qx 'src/backend/package-lock.json'; then
    BACKEND_CHANGED=1
  fi
  if printf '%s\n' "$CHANGED_FILES" | grep -qx 'src/frontend/package-lock.json'; then
    FRONTEND_CHANGED=1
  fi

  if [[ "$BACKEND_CHANGED" -eq 1 || "$FRONTEND_CHANGED" -eq 1 ]]; then
    log_info "Bağımlılık kilit dosyalarında değişiklik tespit edildi."
    if confirm_yn "Değişen paketleri güncellemek (npm ci) ister misiniz?"; then
      if [[ "$BACKEND_CHANGED" -eq 1 ]]; then
        (cd "$ROOT/src/backend" && npm ci --no-audit --no-fund)
      fi
      if [[ "$FRONTEND_CHANGED" -eq 1 ]]; then
        (cd "$ROOT/src/frontend" && npm ci --no-audit --no-fund)
      fi
    fi
  fi
fi

progress_bar 4 4 "Güncelleme sonrası sağlık kontrolü"
if [[ "$NON_INTERACTIVE" -eq 1 ]]; then
  bash "$ROOT/scripts/linux/saglik-kontrolu.sh" --non-interactive
else
  bash "$ROOT/scripts/linux/saglik-kontrolu.sh"
fi
