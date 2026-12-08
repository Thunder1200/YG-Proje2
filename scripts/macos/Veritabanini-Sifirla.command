#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
RC=0
bash "$ROOT/scripts/linux/veritabanini-sifirla.sh" ${1+"$@"} || RC=$?
if [[ -t 0 && " ${*:-} " != *" --non-interactive "* && " ${*:-} " != *" --dry-run "* ]]; then
  echo ""
  read -r -p "Pencereyi kapatmak için Enter tuşuna basın..." _ || true
fi
exit "$RC"
