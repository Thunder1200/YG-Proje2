#!/usr/bin/env bash
# YG-Proje2 — Ortak Cross-Platform Yardımcı Kütüphane (Linux / macOS / Git Bash)
# Tüm scriptler tarafından source edilir; sabit yol içermez, gizlilik korumalı log yazar.

if [[ -z "${ROOT:-}" ]]; then
  ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
fi

LOG_DIR="$ROOT/logs"
LOG_FILE="$LOG_DIR/last-run.log"
MANIFEST_FILE="$ROOT/.install-manifest.json"
NON_INTERACTIVE="${NON_INTERACTIVE:-0}"
DRY_RUN="${DRY_RUN:-0}"
ROLLBACK_ITEMS=()

# Renk kodları (yalnızca gerçek TTY çıktısında aktif)
if [[ -t 1 && -z "${NO_COLOR:-}" ]]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_GREEN=$'\033[0;32m'
  C_YELLOW=$'\033[0;33m'
  C_RED=$'\033[0;31m'
  C_BLUE=$'\033[0;34m'
  C_CYAN=$'\033[0;36m'
else
  C_RESET=""
  C_BOLD=""
  C_GREEN=""
  C_YELLOW=""
  C_RED=""
  C_BLUE=""
  C_CYAN=""
fi

ensure_runtime_paths() {
  local extra
  for extra in "$HOME/.local/bin" "/opt/homebrew/bin" "/usr/local/bin"; do
    if [[ -d "$extra" && ":$PATH:" != *":$extra:"* ]]; then
      PATH="$extra:$PATH"
    fi
  done
  if ! command -v node >/dev/null 2>&1 && [[ -s "$HOME/.nvm/nvm.sh" ]]; then
    # shellcheck disable=SC1091
    source "$HOME/.nvm/nvm.sh" >/dev/null 2>&1 || true
  fi
  export PATH
}

detect_os() {
  local u
  u="$(uname -s 2>/dev/null || echo unknown)"
  case "$u" in
    Darwin) echo "macos" ;;
    Linux) echo "linux" ;;
    MINGW*|MSYS*|CYGWIN*) echo "windows-bash" ;;
    *) echo "unknown" ;;
  esac
}

detect_pkg_manager() {
  local os
  os="$(detect_os)"
  if [[ "$os" == "macos" ]]; then
    if command -v brew >/dev/null 2>&1; then
      echo "brew"
    else
      echo "unknown"
    fi
    return 0
  fi
  if command -v rpm-ostree >/dev/null 2>&1; then
    echo "rpm-ostree"
  elif command -v apt-get >/dev/null 2>&1; then
    echo "apt"
  elif command -v dnf >/dev/null 2>&1; then
    echo "dnf"
  elif command -v pacman >/dev/null 2>&1; then
    echo "pacman"
  else
    echo "unknown"
  fi
}

# Gizlilik koruması: kullanıcı adı, ev dizini, bilgisayar adı ve sırları maskeler
sanitize_text() {
  local input="${1:-}"
  local cur_user cur_host cur_host_short cur_home env_pgpass env_jwt
  cur_user="${USER:-$(whoami 2>/dev/null || true)}"
  cur_host="$(hostname 2>/dev/null || true)"
  cur_host_short="${cur_host%%.*}"
  cur_home="${HOME:-}"
  env_pgpass="${PGPASSWORD:-}"
  env_jwt="${JWT_SECRET:-}"

  # .env içindeki gizli değerleri de maske listesine ekle (varsa)
  if [[ -f "$ROOT/src/backend/.env" ]]; then
    local file_pgpass file_jwt
    file_pgpass="$(read_env_value "PGPASSWORD" "" 2>/dev/null || true)"
    file_jwt="$(read_env_value "JWT_SECRET" "" 2>/dev/null || true)"
    [[ -n "$file_pgpass" && -z "$env_pgpass" ]] && env_pgpass="$file_pgpass"
    [[ -n "$file_jwt" && -z "$env_jwt" ]] && env_jwt="$file_jwt"
  fi

  printf '%s' "$input" | awk \
    -v u="$cur_user" \
    -v h="$cur_home" \
    -v host="$cur_host" \
    -v hshort="$cur_host_short" \
    -v pgp="$env_pgpass" \
    -v jwt="$env_jwt" \
    '
    function replace_lit(str, needle, repl,    idx, out, nlen) {
      if (needle == "" || length(needle) < 2) return str
      nlen = length(needle)
      out = ""
      while ((idx = index(str, needle)) > 0) {
        out = out substr(str, 1, idx - 1) repl
        str = substr(str, idx + nlen)
      }
      return out str
    }
    {
      line = $0
      line = replace_lit(line, pgp, "[REDACTED]")
      line = replace_lit(line, jwt, "[REDACTED]")
      line = replace_lit(line, h, "<HOME>")
      line = replace_lit(line, host, "<HOST>")
      line = replace_lit(line, hshort, "<HOST>")
      line = replace_lit(line, u, "<USER>")
      gsub(/([A-Za-z]:\\Users\\)[^\\[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(\/Users\/)[^\/[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(\/home\/)[^\/[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(PGPASSWORD|JWT_SECRET|DATABASE_URL)[[:space:]]*=[[:space:]]*[^[:space:]]+/, "&_MASKED", line)
      gsub(/(PGPASSWORD|JWT_SECRET|DATABASE_URL)[[:space:]]*=[[:space:]]*[^[:space:]]+_MASKED/, "[SECRET_REDACTED]", line)
      gsub(/(postgres(ql)?:\/\/[^:@\/[:space:]]+:)[^@\/[:space:]]+@/, "\\1[REDACTED]@", line)
      print line
    }
    '
}

log_init() {
  local script_name="${1:-yg-proje2}"
  mkdir -p "$LOG_DIR"
  local ts os_name pkg_mgr
  ts="$(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || date '+%Y-%m-%d %H:%M:%S')"
  os_name="$(detect_os)"
  pkg_mgr="$(detect_pkg_manager)"
  {
    printf '==================================================\n'
    printf 'YG-Proje2 Log | Script: %s\n' "$script_name"
    printf 'Zaman (UTC): %s | Sistem: %s | Paket Yoneticisi: %s\n' "$ts" "$os_name" "$pkg_mgr"
    printf 'Gizlilik: Kullanici adi, ev dizini, cihaz adi ve parolalar maskelenmistir.\n'
    printf '==================================================\n'
  } >"$LOG_FILE"
}

log_write() {
  local level="$1"
  local msg="$2"
  mkdir -p "$LOG_DIR"
  local clean
  clean="$(sanitize_text "$msg")"
  printf '[%s] %s\n' "$level" "$clean" >>"$LOG_FILE"
}

log_info() {
  local msg="$1"
  printf '%s[BILGI]%s %s\n' "$C_BLUE" "$C_RESET" "$msg"
  log_write "INFO" "$msg"
}

log_ok() {
  local msg="$1"
  printf '%s[TAMAM]%s %s\n' "$C_GREEN" "$C_RESET" "$msg"
  log_write "OK" "$msg"
}

log_warn() {
  local msg="$1"
  printf '%s[UYARI]%s %s\n' "$C_YELLOW" "$C_RESET" "$msg"
  log_write "WARN" "$msg"
}

# 3 bölümlü insan dostu hata çıktısı
print_human_error() {
  local what="$1"
  local why="$2"
  local action="$3"
  printf '\n%s==================================================%s\n' "$C_RED" "$C_RESET" >&2
  printf '%s[HATA] İşlem Tamamlanamadı%s\n' "$C_RED" "$C_RESET" >&2
  printf '%s==================================================%s\n' "$C_RED" "$C_RESET" >&2
  printf '%sNe oldu:%s            %s\n' "$C_BOLD" "$C_RESET" "$what" >&2
  printf '%sNeden oldu:%s         %s\n' "$C_BOLD" "$C_RESET" "$why" >&2
  printf '%sŞimdi ne yapmalısın:%s %s\n' "$C_BOLD" "$C_RESET" "$action" >&2
  printf 'Detaylı kayıt (gizlilik korumalı): logs/last-run.log\n\n' >&2
  log_write "ERROR" "Ne oldu: $what | Neden: $why | Cozum: $action"
}

progress_bar() {
  local current="$1"
  local total="$2"
  local label="$3"
  local width=24
  local pct=0
  if [[ "$total" -gt 0 ]]; then
    pct=$(( current * 100 / total ))
  fi
  if [[ "$pct" -gt 100 ]]; then pct=100; fi
  local filled=$(( pct * width / 100 ))
  local empty=$(( width - filled ))
  local bar_f="" bar_e="" i
  for ((i = 0; i < filled; i++)); do bar_f+="#"; done
  for ((i = 0; i < empty; i++)); do bar_e+="-"; done
  printf '%s[%s%s] %3d%%%s — %s\n' "$C_CYAN" "$bar_f" "$bar_e" "$pct" "$C_RESET" "$label"
  log_write "PROGRESS" "${pct}% - ${label}"
}

# Varsayılanı H (Hayır) olan açık E/H onayı
confirm_yn() {
  local prompt="$1"
  if [[ "$NON_INTERACTIVE" -eq 1 ]]; then
    log_warn "Etkileşimsiz mod aktif; onay gerektiren adım atlandı: $prompt"
    return 1
  fi
  local answer=""
  printf '%s [E/H] (varsayılan: H): ' "$prompt"
  read -r answer || return 1
  answer="${answer//$'\r'/}"
  case "$answer" in
    e|E|evet|EVET|Evet|y|Y|yes|YES) return 0 ;;
    *) return 1 ;;
  esac
}

read_env_value() {
  local key="$1"
  local default_val="${2:-}"
  local env_file="$ROOT/src/backend/.env"
  if [[ ! -f "$env_file" ]]; then
    printf '%s' "$default_val"
    return 0
  fi
  local line val=""
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line//$'\r'/}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    if [[ "$line" == "$key="* ]]; then
      val="${line#*=}"
    fi
  done <"$env_file"
  # Çevresindeki tırnakları temizle
  if [[ "$val" == \"*\" && "$val" == *\" ]] || [[ "$val" == \'*\' && "$val" == *\' ]]; then
    val="${val:1:${#val}-2}"
  fi
  if [[ -n "$val" ]]; then
    printf '%s' "$val"
  else
    printf '%s' "$default_val"
  fi
}

# Yol güvenliği koruması: yalnızca proje içi güvenli çıktı/kurulum yollarına ve proje .desktop kısayollarına izin verir
assert_safe_delete_path() {
  local target="$1"
  if [[ -z "$target" || "$target" == "/" || "$target" == "$HOME" || "$target" == "$ROOT" ]]; then
    return 1
  fi
  # Göreli yol geldiyse ROOT ile birleştir
  local abs_target="$target"
  if [[ "$abs_target" != /* ]]; then
    abs_target="$ROOT/$abs_target"
  fi
  # '..' kaçışına kesinlikle izin verme
  if [[ "$abs_target" == *"/.."* || "$abs_target" == *"../"* || "$abs_target" == ".." ]]; then
    return 1
  fi

  # İzin verilen kesin güvenli hedefler
  case "$abs_target" in
    "$ROOT/src/backend/node_modules"|\
    "$ROOT/src/frontend/node_modules"|\
    "$ROOT/src/frontend/dist"|\
    "$ROOT/src/backend/.env"|\
    "$ROOT/logs"|\
    "$ROOT/logs/last-run.log"|\
    "$ROOT/.install-manifest.json"|\
    "$ROOT/tmp"|"$ROOT/temp"|\
    "$ROOT/tmp/"*|"$ROOT/temp/"*)
      return 0
      ;;
    "$HOME/.local/share/applications/yg-proje2-"*.desktop|\
    "$HOME/Desktop/yg-proje2-"*.desktop)
      return 0
      ;;
    *)
      return 1
      ;;
  esac
}

register_rollback() {
  local path="$1"
  ROLLBACK_ITEMS+=("$path")
}

run_rollback() {
  if [[ "${#ROLLBACK_ITEMS[@]}" -eq 0 ]]; then
    return 0
  fi
  log_warn "İşlem kesintiye uğradı; yarım kalan geçici dosyalar temizleniyor..."
  local item
  for item in "${ROLLBACK_ITEMS[@]}"; do
    if assert_safe_delete_path "$item" && [[ -e "$item" ]]; then
      rm -rf "$item"
      log_info "Geri alındı (temizlendi): $item"
    fi
  done
  ROLLBACK_ITEMS=()
}

manifest_record_item() {
  local item_type="$1"
  local item_path="$2"
  local item_desc="$3"
  local now
  now="$(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || echo 'unknown')"

  if command -v node >/dev/null 2>&1; then
    node -e '
      const fs = require("fs");
      const [manifestPath, type, relPath, desc, ts] = process.argv.slice(1);
      let data = { schemaVersion: 1, project: "YG-Proje2", updatedAt: ts, items: [] };
      if (fs.existsSync(manifestPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
          if (parsed && Array.isArray(parsed.items)) data = parsed;
        } catch {}
      }
      data.updatedAt = ts;
      if (!data.items.some((x) => x.path === relPath)) {
        data.items.push({ type, path: relPath, description: desc, createdAt: ts });
      }
      fs.writeFileSync(manifestPath, JSON.stringify(data, null, 2) + "\n", "utf8");
    ' "$MANIFEST_FILE" "$item_type" "$item_path" "$item_desc" "$now"
  else
    # Node yoksa minimal geçerli JSON üret
    if [[ ! -f "$MANIFEST_FILE" ]]; then
      printf '{\n  "schemaVersion": 1,\n  "project": "YG-Proje2",\n  "updatedAt": "%s",\n  "items": [\n    {"type": "%s", "path": "%s", "description": "%s", "createdAt": "%s"}\n  ]\n}\n' \
        "$now" "$item_type" "$item_path" "$item_desc" "$now" >"$MANIFEST_FILE"
    fi
  fi
}

manifest_list_tsv() {
  if [[ ! -f "$MANIFEST_FILE" ]]; then
    return 0
  fi
  if command -v node >/dev/null 2>&1; then
    node -e '
      const fs = require("fs");
      try {
        const data = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        for (const it of (data.items || [])) {
          console.log([it.type || "file", it.path || "", it.description || ""].join("\t"));
        }
      } catch {}
    ' "$MANIFEST_FILE"
  else
    grep -oE '"path"[[:space:]]*:[[:space:]]*"[^"]+"' "$MANIFEST_FILE" 2>/dev/null \
      | sed -E 's/"path"[[:space:]]*:[[:space:]]*"([^"]+)"/file\t\1\tKurulum kaydi/' || true
  fi
}

manifest_remove_path() {
  local target_path="$1"
  if [[ ! -f "$MANIFEST_FILE" ]]; then
    return 0
  fi
  if command -v node >/dev/null 2>&1; then
    node -e '
      const fs = require("fs");
      const [manifestPath, target] = process.argv.slice(1);
      try {
        const data = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        data.items = (data.items || []).filter((x) => x.path !== target);
        fs.writeFileSync(manifestPath, JSON.stringify(data, null, 2) + "\n", "utf8");
      } catch {}
    ' "$MANIFEST_FILE" "$target_path"
  fi
}
