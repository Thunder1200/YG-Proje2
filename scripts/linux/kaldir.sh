#!/usr/bin/env bash
# YG-Proje2 — Güvenli ve Seçimli Kaldırma (Uninstall) (Linux / macOS / Git Bash)
# Kullanım: ./scripts/linux/kaldir.sh [--dry-run] [--mode clean|select|dry-run] [--non-interactive]

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=../lib/common.sh
source "$ROOT/scripts/lib/common.sh"

MODE=""
while [[ "$#" -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1; MODE="dry-run" ;;
    --non-interactive) NON_INTERACTIVE=1 ;;
    --mode)
      shift
      MODE="${1:-}"
      ;;
    --clean) MODE="clean" ;;
    --select) MODE="select" ;;
  esac
  shift || true
done

ensure_runtime_paths
log_init "kaldir.sh"

echo "=================================================="
echo " YG-Proje2 — Güvenli Kaldırma (Uninstall)"
echo "=================================================="
echo "Not: Proje kaynak kodlarınız, veritabanınız ve sisteminizdeki"
echo "diğer programlar (Node.js, PostgreSQL) kesinlikle silinmez."
echo ""

ITEM_PATHS=()
ITEM_DESCS=()
ITEM_SOURCES=()

# 1. Önce kurulum manifestindeki öğeleri oku
while IFS=$'\t' read -r _type rel_path desc; do
  [[ -z "$rel_path" ]] && continue
  ITEM_PATHS+=("$rel_path")
  ITEM_DESCS+=("${desc:-Kurulum kaydı}")
  ITEM_SOURCES+=("manifest")
done < <(manifest_list_tsv)

# 2. Manifest boşsa proje içi bilinen çıktı klasörlerini bilgi amaçlı listele
if [[ "${#ITEM_PATHS[@]}" -eq 0 ]]; then
  for pair in \
    "src/backend/node_modules|Backend yüklü paketleri (~14 MB)" \
    "src/frontend/node_modules|Frontend yüklü paketleri (~48 MB)" \
    "src/frontend/dist|Üretim derleme çıktıları" \
    "logs|Çalışma log klasörü"; do
    rel="${pair%%|*}"
    dsc="${pair#*|}"
    if [[ -e "$ROOT/$rel" ]]; then
      ITEM_PATHS+=("$rel")
      ITEM_DESCS+=("$dsc")
      ITEM_SOURCES+=("proje-cikti")
    fi
  done
fi

if [[ "$DRY_RUN" -eq 1 ]]; then
  MODE="dry-run"
fi

if [[ -z "$MODE" ]]; then
  if [[ "$NON_INTERACTIVE" -eq 1 ]]; then
    MODE="dry-run"
  else
    echo "Kaldırma seçenekleri:"
    echo "  1) Bu projeden önce olmayan her şeyi temizle (kurulum manifestindeki öğeler)"
    echo "  2) Tek tek seçerek sil"
    echo "  3) Önizleme (Dry-Run — hiçbir şey silinmez)"
    echo "  0) İptal"
    printf "Seçiminiz (1/2/3/0): "
    read -r CHOICE || CHOICE="0"
    CHOICE="${CHOICE//$'\r'/}"
    case "$CHOICE" in
      1) MODE="clean" ;;
      2) MODE="select" ;;
      3) MODE="dry-run" ;;
      *)
        log_info "Kaldırma iptal edildi."
        exit 0
        ;;
    esac
  fi
fi

if [[ "${#ITEM_PATHS[@]}" -eq 0 ]]; then
  log_ok "Temizlenecek proje kurulum artığı bulunamadı."
  exit 0
fi

resolve_target() {
  local p="$1"
  if [[ "$p" == /* ]]; then
    printf '%s' "$p"
  else
    printf '%s/%s' "$ROOT" "$p"
  fi
}

if [[ "$MODE" == "dry-run" ]]; then
  log_info "ÖNİZLEME (Dry-Run) — Hiçbir dosya silinmeyecek:"
  idx=0
  while [[ "$idx" -lt "${#ITEM_PATHS[@]}" ]]; do
    p="${ITEM_PATHS[$idx]}"
    full="$(resolve_target "$p")"
    state="YOK"
    [[ -e "$full" ]] && state="MEVCUT"
    guard="ENGELLENDİ"
    assert_safe_delete_path "$full" && guard="GÜVENLİ"
    printf '  - %s [%s | %s | %s] — %s\n' "$p" "$state" "${ITEM_SOURCES[$idx]}" "$guard" "${ITEM_DESCS[$idx]}"
    idx=$((idx + 1))
  done
  log_write "INFO" "Uninstall dry-run tamamlandi (${#ITEM_PATHS[@]} oge incelendi)."
  exit 0
fi

if [[ "$MODE" == "clean" ]]; then
  echo "Silinecek öğeler:"
  idx=0
  while [[ "$idx" -lt "${#ITEM_PATHS[@]}" ]]; do
    full="$(resolve_target "${ITEM_PATHS[$idx]}")"
    if [[ -e "$full" ]]; then
      printf '  - %s (%s)\n' "${ITEM_PATHS[$idx]}" "${ITEM_DESCS[$idx]}"
    fi
    idx=$((idx + 1))
  done

  if ! confirm_yn "Bu öğelerin silinmesini onaylıyor musunuz?"; then
    log_warn "Kaldırma iptal edildi."
    exit 0
  fi

  LOGS_DELETED=0
  idx=0
  while [[ "$idx" -lt "${#ITEM_PATHS[@]}" ]]; do
    p="${ITEM_PATHS[$idx]}"
    full="$(resolve_target "$p")"
    if [[ -e "$full" ]]; then
      if assert_safe_delete_path "$full"; then
        rm -rf "$full"
        if [[ "$full" == "$ROOT/logs" || "$full" == "$ROOT/logs/last-run.log" ]]; then
          LOGS_DELETED=1
          printf '%s[TAMAM]%s Silindi: %s\n' "$C_GREEN" "$C_RESET" "$p"
        elif [[ "$LOGS_DELETED" -eq 1 ]]; then
          printf '%s[TAMAM]%s Silindi: %s\n' "$C_GREEN" "$C_RESET" "$p"
        else
          log_ok "Silindi: $p"
        fi
      else
        log_warn "Güvenlik koruması nedeniyle atlandı: $p"
      fi
    fi
    idx=$((idx + 1))
  done

  if [[ -f "$MANIFEST_FILE" ]] && assert_safe_delete_path "$MANIFEST_FILE"; then
    rm -f "$MANIFEST_FILE"
  fi
  if [[ "$LOGS_DELETED" -eq 1 ]]; then
    printf '%s[TAMAM]%s Temizleme tamamlandı.\n' "$C_GREEN" "$C_RESET"
  else
    log_ok "Temizleme tamamlandı."
  fi
  exit 0
fi

if [[ "$MODE" == "select" ]]; then
  LOGS_DELETED=0
  idx=0
  while [[ "$idx" -lt "${#ITEM_PATHS[@]}" ]]; do
    p="${ITEM_PATHS[$idx]}"
    full="$(resolve_target "$p")"
    if [[ -e "$full" ]]; then
      if ! assert_safe_delete_path "$full"; then
        log_warn "Güvenlik koruması nedeniyle atlandı: $p"
      elif confirm_yn "Silinsin mi? $p (${ITEM_DESCS[$idx]})"; then
        rm -rf "$full"
        manifest_remove_path "$p"
        if [[ "$full" == "$ROOT/logs" || "$full" == "$ROOT/logs/last-run.log" ]]; then
          LOGS_DELETED=1
          printf '%s[TAMAM]%s Silindi: %s\n' "$C_GREEN" "$C_RESET" "$p"
        elif [[ "$LOGS_DELETED" -eq 1 ]]; then
          printf '%s[TAMAM]%s Silindi: %s\n' "$C_GREEN" "$C_RESET" "$p"
        else
          log_ok "Silindi: $p"
        fi
      else
        log_info "Korundu: $p"
      fi
    fi
    idx=$((idx + 1))
  done
  if [[ "$LOGS_DELETED" -eq 1 ]]; then
    printf '%s[TAMAM]%s Seçimli temizleme tamamlandı.\n' "$C_GREEN" "$C_RESET"
  else
    log_ok "Seçimli temizleme tamamlandı."
  fi
  exit 0
fi

print_human_error \
  "Geçersiz kaldırma modu: $MODE" \
  "Yalnızca clean, select veya dry-run modları desteklenir." \
  "./scripts/linux/kaldir.sh --dry-run veya parametresiz ./scripts/linux/kaldir.sh şeklinde çalıştırın."
exit 1
