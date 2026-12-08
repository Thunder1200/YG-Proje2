#!/usr/bin/env bash
# YG-Proje2 — Şeffaf, Onaylı ve İlerleme Çubuklu Kurulum Sihirbazı (Linux / macOS)
# Kullanım: ./scripts/linux/kurulum.sh [--dry-run] [--non-interactive]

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
log_init "kurulum.sh"

on_interrupt() {
  run_rollback
  print_human_error \
    "Kurulum kullanıcı tarafından durduruldu veya kesintiye uğradı." \
    "İşlem tamamlanmadan sonlandırıldı." \
    "Yarım kalan geçici dosyalar temizlendi. İstediğiniz zaman ./scripts/linux/kurulum.sh ile yeniden başlatabilirsiniz."
  exit 130
}
trap on_interrupt INT TERM

echo "=================================================="
echo " YG-Proje2 — Onaylı ve Şeffaf Kurulum Sihirbazı"
echo "=================================================="
echo ""
log_info "Sistemde halihazırda kurulu bileşenler taranıyor..."

PKG_MGR="$(detect_pkg_manager)"
MISSING_IDS=()
MISSING_NAMES=()
MISSING_DESCS=()
MISSING_SIZES=()
TOTAL_MB=0

# 1. Node.js 18+
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]" 2>/dev/null || echo 0)"
fi
if [[ "$NODE_MAJOR" -ge 18 ]] && command -v npm >/dev/null 2>&1; then
  log_ok "Node.js ($(node -v)) ve npm zaten kurulu — atlandı."
else
  MISSING_IDS+=("nodejs")
  MISSING_NAMES+=("Node.js LTS (18+) ve npm")
  MISSING_DESCS+=("Uygulamanın arka uç API sunucusunu ve web arayüzünü çalıştırır.")
  MISSING_SIZES+=(35)
  TOTAL_MB=$((TOTAL_MB + 35))
fi

# 2. PostgreSQL / psql
if command -v psql >/dev/null 2>&1; then
  log_ok "PostgreSQL CLI (psql) zaten kurulu — atlandı."
else
  MISSING_IDS+=("postgres")
  MISSING_NAMES+=("PostgreSQL Veritabanı ve psql")
  MISSING_DESCS+=("Öğrenci, firma, staj ve yetkinlik verilerini güvenle saklar.")
  MISSING_SIZES+=(180)
  TOTAL_MB=$((TOTAL_MB + 180))
fi

# 3. Backend node_modules
if [[ -d "$ROOT/src/backend/node_modules" ]]; then
  log_ok "Backend kütüphaneleri (src/backend/node_modules) zaten kurulu — atlandı."
else
  MISSING_IDS+=("backend-deps")
  MISSING_NAMES+=("Backend Paketleri (src/backend/node_modules)")
  MISSING_DESCS+=("Express API sunucusu ve PostgreSQL bağlantı sürücülerini yükler.")
  MISSING_SIZES+=(14)
  TOTAL_MB=$((TOTAL_MB + 14))
fi

# 4. Frontend node_modules
if [[ -d "$ROOT/src/frontend/node_modules" ]]; then
  log_ok "Frontend kütüphaneleri (src/frontend/node_modules) zaten kurulu — atlandı."
else
  MISSING_IDS+=("frontend-deps")
  MISSING_NAMES+=("Frontend Paketleri (src/frontend/node_modules)")
  MISSING_DESCS+=("Vue 3 web arayüzünü ve Vite geliştirme sunucusunu yükler.")
  MISSING_SIZES+=(48)
  TOTAL_MB=$((TOTAL_MB + 48))
fi

# 5. .env dosyası
if [[ -f "$ROOT/src/backend/.env" ]]; then
  log_ok "src/backend/.env ayar dosyası zaten mevcut — atlandı."
else
  MISSING_IDS+=("env-file")
  MISSING_NAMES+=("Ayar Dosyası (src/backend/.env)")
  MISSING_DESCS+=("Veritabanı bağlantı bilgilerini ve sunucu port ayarını tutar.")
  MISSING_SIZES+=(0)
fi

echo ""
if [[ "${#MISSING_IDS[@]}" -eq 0 ]]; then
  log_ok "Tüm gerekli bileşenler zaten kurulu! İndirilecek herhangi bir paket yok."
  echo ""
  if [[ "$NON_INTERACTIVE" -eq 1 ]]; then
    bash "$ROOT/scripts/linux/saglik-kontrolu.sh" --non-interactive
  else
    bash "$ROOT/scripts/linux/saglik-kontrolu.sh"
  fi
  exit $?
fi

echo "Kurulacak / indirilecek eksik bileşenler:"
echo "--------------------------------------------------"
idx=0
while [[ "$idx" -lt "${#MISSING_IDS[@]}" ]]; do
  sz="${MISSING_SIZES[$idx]}"
  if [[ "$sz" -gt 0 ]]; then
    sz_label="~${sz} MB"
  else
    sz_label="Yerel kopya (0 MB)"
  fi
  printf '  %d. %s [%s]\n' "$((idx + 1))" "${MISSING_NAMES[$idx]}" "$sz_label"
  printf '     Ne işe yarar? %s\n' "${MISSING_DESCS[$idx]}"
  idx=$((idx + 1))
done
echo "--------------------------------------------------"
echo "Tahmini toplam indirme boyutu: ~${TOTAL_MB} MB (Paket yöneticisi: ${PKG_MGR})"
echo ""

if [[ "$DRY_RUN" -eq 1 ]]; then
  log_info "Önizleme (--dry-run) modu aktif: hiçbir indirme veya kurulum yapılmadı."
  exit 0
fi

if ! confirm_yn "Yukarıdaki bileşenlerin indirilip kurulmasını onaylıyor musunuz?"; then
  log_warn "Kurulum kullanıcı tarafından iptal edildi. Hiçbir dosya indirilmedi."
  exit 0
fi

install_system_pkg() {
  local pkg_id="$1"
  case "$PKG_MGR" in
    apt)
      if [[ "$pkg_id" == "nodejs" ]]; then
        sudo apt-get update && sudo apt-get install -y nodejs npm
      else
        sudo apt-get update && sudo apt-get install -y postgresql postgresql-client
      fi
      ;;
    dnf)
      if [[ "$pkg_id" == "nodejs" ]]; then
        sudo dnf install -y nodejs npm
      else
        sudo dnf install -y postgresql-server postgresql
      fi
      ;;
    rpm-ostree)
      log_warn "Değişmez (Atomic/Immutable) Fedora tespit edildi (rpm-ostree)."
      if [[ "$pkg_id" == "nodejs" ]]; then
        log_info "Önerilen komut: rpm-ostree install nodejs npm  (veya toolbox/distrobox kullanın)"
      else
        log_info "Önerilen komut: rpm-ostree install postgresql postgresql-server"
      fi
      return 1
      ;;
    pacman)
      if [[ "$pkg_id" == "nodejs" ]]; then
        sudo pacman -Sy --needed --noconfirm nodejs npm
      else
        sudo pacman -Sy --needed --noconfirm postgresql
      fi
      ;;
    brew)
      if [[ "$pkg_id" == "nodejs" ]]; then
        brew install node
      else
        brew install postgresql@16
      fi
      ;;
    *)
      return 1
      ;;
  esac
}

TOTAL_STEPS="${#MISSING_IDS[@]}"
STEP=0
idx=0
while [[ "$idx" -lt "${#MISSING_IDS[@]}" ]]; do
  STEP=$((STEP + 1))
  cur_id="${MISSING_IDS[$idx]}"
  cur_name="${MISSING_NAMES[$idx]}"
  progress_bar "$STEP" "$TOTAL_STEPS" "$cur_name"

  case "$cur_id" in
    nodejs)
      if ! install_system_pkg "nodejs"; then
        run_rollback
        print_human_error \
          "Node.js otomatik olarak kurulamadı." \
          "Sistem paket yöneticisi ($PKG_MGR) bu adımı tamamlayamadı veya yönetici izni gerekti." \
          "Node.js 18+ sürümünü https://nodejs.org adresinden veya dağıtımınızın paket yöneticisiyle kurup ./scripts/linux/kurulum.sh dosyasını tekrar çalıştırın."
        exit 1
      fi
      ensure_runtime_paths
      ;;
    postgres)
      if ! install_system_pkg "postgres"; then
        run_rollback
        print_human_error \
          "PostgreSQL otomatik olarak kurulamadı." \
          "Sistem paket yöneticisi ($PKG_MGR) bu adımı tamamlayamadı veya immutable sistem yeniden başlatma gerektiriyor." \
          "PostgreSQL 13+ kurulumunu tamamlayıp servisi başlattıktan sonra ./scripts/linux/kurulum.sh dosyasını tekrar çalıştırın."
        exit 1
      fi
      ensure_runtime_paths
      ;;
    backend-deps)
      register_rollback "$ROOT/src/backend/node_modules"
      if ! (cd "$ROOT/src/backend" && npm ci --no-audit --no-fund); then
        run_rollback
        print_human_error \
          "Backend paketleri (npm ci) yüklenemedi." \
          "İnternet bağlantısı kopmuş veya npm önbelleği erişilemez olabilir." \
          "İnternet bağlantınızı kontrol edip ./scripts/linux/kurulum.sh dosyasını tekrar çalıştırın."
        exit 1
      fi
      manifest_record_item "directory" "src/backend/node_modules" "Backend npm paketleri"
      ;;
    frontend-deps)
      register_rollback "$ROOT/src/frontend/node_modules"
      if ! (cd "$ROOT/src/frontend" && npm ci --no-audit --no-fund); then
        run_rollback
        print_human_error \
          "Frontend paketleri (npm ci) yüklenemedi." \
          "İnternet bağlantısı kopmuş veya npm önbelleği erişilemez olabilir." \
          "İnternet bağlantınızı kontrol edip ./scripts/linux/kurulum.sh dosyasını tekrar çalıştırın."
        exit 1
      fi
      manifest_record_item "directory" "src/frontend/node_modules" "Frontend npm paketleri"
      ;;
    env-file)
      if [[ -f "$ROOT/src/backend/.env.example" ]]; then
        register_rollback "$ROOT/src/backend/.env"
        cp "$ROOT/src/backend/.env.example" "$ROOT/src/backend/.env"
        manifest_record_item "file" "src/backend/.env" "Örnekten oluşturulan ortam ayar dosyası"
        log_warn "src/backend/.env oluşturuldu. Lütfen PGPASSWORD alanına PostgreSQL şifrenizi yazın."
      fi
      ;;
  esac
  idx=$((idx + 1))
done

ROLLBACK_ITEMS=()
echo ""
log_ok "Kurulum adımları tamamlandı! Son sistem kontrolü yapılıyor..."
echo ""
if [[ "$NON_INTERACTIVE" -eq 1 ]]; then
  bash "$ROOT/scripts/linux/saglik-kontrolu.sh" --non-interactive
else
  bash "$ROOT/scripts/linux/saglik-kontrolu.sh"
fi
