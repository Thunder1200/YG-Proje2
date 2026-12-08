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
  local extra pg_dir
  for extra in "$HOME/.local/bin" "/opt/homebrew/bin" "/usr/local/bin"; do
    if [[ -d "$extra" && ":$PATH:" != *":$extra:"* ]]; then
      PATH="$extra:$PATH"
    fi
  done
  # macOS Homebrew keg-only PostgreSQL kurulumlarını da PATH'e ekle
  for pg_dir in /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin; do
    if [[ -d "$pg_dir" && ":$PATH:" != *":$pg_dir:"* ]]; then
      PATH="$pg_dir:$PATH"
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

# Gizlilik koruması: kullanıcı adı, ev dizini, bilgisayar adı ve sırları maskeler.
# Tüm hassas değerler -v yerine ENVIRON ile aktarılır (argv / ps aux sızıntısı ve \ kaçış bozulması önlenir).
sanitize_text() {
  local input="${1:-}"
  local cur_user cur_host cur_host_short cur_home
  local env_pgpass env_jwt env_dburl file_pgpass="" file_jwt="" file_dburl=""
  cur_user="${USER:-$(whoami 2>/dev/null || true)}"
  cur_host="$(hostname 2>/dev/null || true)"
  cur_host_short="${cur_host%%.*}"
  cur_home="${HOME:-}"
  env_pgpass="${PGPASSWORD:-}"
  env_jwt="${JWT_SECRET:-}"
  env_dburl="${DATABASE_URL:-}"

  if [[ -f "$ROOT/src/backend/.env" ]]; then
    file_pgpass="$(read_env_value "PGPASSWORD" "" 2>/dev/null || true)"
    file_jwt="$(read_env_value "JWT_SECRET" "" 2>/dev/null || true)"
    file_dburl="$(read_env_value "DATABASE_URL" "" 2>/dev/null || true)"
  fi

  printf '%s\n' "$input" | \
    _SAN_U="$cur_user" \
    _SAN_H="$cur_home" \
    _SAN_HOST="$cur_host" \
    _SAN_HSHORT="$cur_host_short" \
    _SAN_PGP_ENV="$env_pgpass" \
    _SAN_PGP_FILE="$file_pgpass" \
    _SAN_JWT_ENV="$env_jwt" \
    _SAN_JWT_FILE="$file_jwt" \
    _SAN_DBU_ENV="$env_dburl" \
    _SAN_DBU_FILE="$file_dburl" \
    awk '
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
    function mask_pg_urls(str,    out, seg, colon_idx, at_idx) {
      out = ""
      while (match(str, /postgres(ql)?:\/\/[^:@\/[:space:]]+:[^@\/[:space:]]+@/)) {
        out = out substr(str, 1, RSTART - 1)
        seg = substr(str, RSTART, RLENGTH)
        # "://" sonrasındaki ilk ":" ile "@" arasını maskele
        colon_idx = index(seg, "://")
        rest = substr(seg, colon_idx + 3)
        at_idx = index(rest, ":")
        if (at_idx > 0) {
          out = out substr(seg, 1, colon_idx + 2 + at_idx) "[REDACTED]@"
        } else {
          out = out "[POSTGRES_URL_REDACTED]"
        }
        str = substr(str, RSTART + RLENGTH)
      }
      return out str
    }
    {
      line = $0
      line = replace_lit(line, ENVIRON["_SAN_DBU_ENV"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_DBU_FILE"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_PGP_ENV"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_PGP_FILE"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_JWT_ENV"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_JWT_FILE"], "[REDACTED]")
      line = replace_lit(line, ENVIRON["_SAN_H"], "<HOME>")
      line = replace_lit(line, ENVIRON["_SAN_HOST"], "<HOST>")
      line = replace_lit(line, ENVIRON["_SAN_HSHORT"], "<HOST>")
      line = replace_lit(line, ENVIRON["_SAN_U"], "<USER>")
      gsub(/([A-Za-z]:\\Users\\)[^\\[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(\/Users\/)[^\/[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(\/home\/)[^\/[:space:]"'\'']+/, "<HOME>", line)
      gsub(/(PGPASSWORD|JWT_SECRET|DATABASE_URL)[[:space:]]*=[[:space:]]*"[^"]*"/, "[SECRET_REDACTED]", line)
      gsub(/(PGPASSWORD|JWT_SECRET|DATABASE_URL)[[:space:]]*=[[:space:]]*'\''[^'\'']*'\''/, "[SECRET_REDACTED]", line)
      gsub(/(PGPASSWORD|JWT_SECRET|DATABASE_URL)[[:space:]]*=[[:space:]]*[^[:space:]]+/, "[SECRET_REDACTED]", line)
      line = mask_pg_urls(line)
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

trim_whitespace() {
  local s="$1"
  s="${s#"${s%%[![:space:]]*}"}"
  s="${s%"${s##*[![:space:]]}"}"
  printf '%s' "$s"
}

read_env_value() {
  local target_key="$1"
  local default_val="${2:-}"
  local env_file="$ROOT/src/backend/.env"
  if [[ ! -f "$env_file" ]]; then
    printf '%s' "$default_val"
    return 0
  fi
  local line k v val=""
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line//$'\r'/}"
    line="$(trim_whitespace "$line")"
    [[ -z "$line" || "$line" == \#* || "$line" != *=* ]] && continue
    k="$(trim_whitespace "${line%%=*}")"
    [[ "$k" != "$target_key" ]] && continue
    v="$(trim_whitespace "${line#*=}")"
    if [[ "$v" == \"*\" && "$v" == *\" && "${#v}" -ge 2 ]] || [[ "$v" == \'*\' && "$v" == *\' && "${#v}" -ge 2 ]]; then
      v="${v:1:${#v}-2}"
    fi
    val="$v"
  done <"$env_file"
  if [[ -n "$val" ]]; then
    printf '%s' "$val"
  else
    printf '%s' "$default_val"
  fi
}

# Yalnızca izinli proje anahtarlarını .env dosyasından güvenli biçimde dışa aktarır
load_allowed_env_file() {
  local env_file="${1:-$ROOT/src/backend/.env}"
  [[ -f "$env_file" ]] || return 1
  local line k v
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line//$'\r'/}"
    line="$(trim_whitespace "$line")"
    [[ -z "$line" || "$line" == \#* || "$line" != *=* ]] && continue
    k="$(trim_whitespace "${line%%=*}")"
    case "$k" in
      PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE|DATABASE_URL|PORT|JWT_SECRET|NODE_ENV|CORS_ORIGIN)
        v="$(trim_whitespace "${line#*=}")"
        if [[ "$v" == \"*\" && "$v" == *\" && "${#v}" -ge 2 ]] || [[ "$v" == \'*\' && "$v" == *\' && "${#v}" -ge 2 ]]; then
          v="${v:1:${#v}-2}"
        fi
        export -- "$k=$v"
        ;;
      *)
        continue
        ;;
    esac
  done <"$env_file"
}

read_api_port() {
  local raw
  raw="$(read_env_value "PORT" "3000")"
  if [[ "$raw" =~ ^[0-9]+$ ]] && [[ "$raw" -ge 1 && "$raw" -le 65535 ]]; then
    printf '%s' "$raw"
  else
    printf '3000'
  fi
}

# Verilen hedef ve kök altındaki hiçbir üst bileşenin symlink (-L) olmadığını doğrular
has_no_symlink_under_base() {
  local base="$1"
  local target="$2"
  local cur="$target"
  while [[ "$cur" != "$base" && "$cur" != "/" && "$cur" != "." && -n "$cur" ]]; do
    if [[ -L "$cur" ]]; then
      return 1
    fi
    cur="$(dirname "$cur")"
  done
  if [[ -L "$base" ]]; then
    return 1
  fi
  return 0
}

# Yol güvenliği koruması: yalnızca proje içi güvenli çıktı/kurulum yollarına ve proje .desktop kısayollarına izin verir
assert_safe_delete_path() {
  local target="$1"
  if [[ -z "$target" || "$target" == "/" || "$target" == "$HOME" || "$target" == "$ROOT" ]]; then
    return 1
  fi
  # Sonundaki eğik çizgileri temizle
  while [[ "$target" == */ && "$target" != "/" ]]; do
    target="${target%/}"
  done
  local abs_target="$target"
  if [[ "$abs_target" != /* ]]; then
    abs_target="$ROOT/$abs_target"
  fi
  # '..' kaçışına ve symlink'e kesinlikle izin verme
  if [[ "$abs_target" == *"/.."* || "$abs_target" == *"../"* || "$abs_target" == ".." ]]; then
    return 1
  fi

  local xdg_apps="${XDG_DATA_HOME:-$HOME/.local/share}/applications"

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
      has_no_symlink_under_base "$ROOT" "$abs_target"
      return $?
      ;;
  esac

  # .desktop kısayolları: yalnızca tek dosya adı bileşeni (içinde '/' yok) ve symlink değil
  local dir_part base_part
  dir_part="$(dirname "$abs_target")"
  base_part="$(basename "$abs_target")"
  if [[ "$dir_part" == "$xdg_apps" || "$dir_part" == "$HOME/.local/share/applications" || "$dir_part" == "$HOME/Desktop" ]]; then
    if [[ "$base_part" =~ ^yg-proje2-[a-z0-9-]+\.desktop$ ]] && [[ ! -L "$abs_target" && ! -L "$dir_part" ]]; then
      return 0
    fi
  fi

  return 1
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
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, os, sys
mp, tp, rp, ds, ts = sys.argv[1:6]
data = {"schemaVersion": 1, "project": "YG-Proje2", "updatedAt": ts, "items": []}
if os.path.exists(mp):
    try:
        parsed = json.load(open(mp, "r", encoding="utf-8"))
        if isinstance(parsed, dict) and isinstance(parsed.get("items"), list):
            data = parsed
    except Exception:
        pass
data["updatedAt"] = ts
if not any(x.get("path") == rp for x in data["items"] if isinstance(x, dict)):
    data["items"].append({"type": tp, "path": rp, "description": ds, "createdAt": ts})
with open(mp, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
' "$MANIFEST_FILE" "$item_type" "$item_path" "$item_desc" "$now"
  else
    # Node ve python3 yoksa JSON kaçışlı güvenli satır ekle
    local esc_type esc_path esc_desc
    esc_type="${item_type//\\/\\\\}"; esc_type="${esc_type//\"/\\\"}"
    esc_path="${item_path//\\/\\\\}"; esc_path="${esc_path//\"/\\\"}"
    esc_desc="${item_desc//\\/\\\\}"; esc_desc="${esc_desc//\"/\\\"}"
    if [[ ! -f "$MANIFEST_FILE" ]]; then
      printf '{\n  "schemaVersion": 1,\n  "project": "YG-Proje2",\n  "updatedAt": "%s",\n  "items": [\n    {"type": "%s", "path": "%s", "description": "%s", "createdAt": "%s"}\n  ]\n}\n' \
        "$now" "$esc_type" "$esc_path" "$esc_desc" "$now" >"$MANIFEST_FILE"
    elif ! grep -Fq "\"path\": \"$esc_path\"" "$MANIFEST_FILE" 2>/dev/null; then
      local tmp_m="${MANIFEST_FILE}.tmp.$$"
      awk -v entry="    {\"type\": \"$esc_type\", \"path\": \"$esc_path\", \"description\": \"$esc_desc\", \"createdAt\": \"$now\"}" '
        /^  \]$/ { print "    ," entry; print; next }
        { print }
      ' "$MANIFEST_FILE" >"$tmp_m" && mv "$tmp_m" "$MANIFEST_FILE"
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
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
try:
    data = json.load(open(sys.argv[1], "r", encoding="utf-8"))
    for it in data.get("items", []):
        if isinstance(it, dict):
            print("\t".join([str(it.get("type", "file")), str(it.get("path", "")), str(it.get("description", ""))]))
except Exception:
    pass
' "$MANIFEST_FILE"
  else
    # macOS BSD ve GNU awk uyumlu sekme ayracı
    awk '
      {
        s = $0
        if (match(s, /"path"[[:space:]]*:[[:space:]]*"[^"]+"/)) {
          seg = substr(s, RSTART, RLENGTH)
          sub(/^"path"[[:space:]]*:[[:space:]]*"/, "", seg)
          sub(/"$/, "", seg)
          printf "file\t%s\tKurulum kaydi\n", seg
        }
      }
    ' "$MANIFEST_FILE" 2>/dev/null || true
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
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys
mp, target = sys.argv[1:3]
try:
    data = json.load(open(mp, "r", encoding="utf-8"))
    data["items"] = [x for x in data.get("items", []) if not (isinstance(x, dict) and x.get("path") == target)]
    with open(mp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
except Exception:
    pass
' "$MANIFEST_FILE" "$target_path"
  fi
}
