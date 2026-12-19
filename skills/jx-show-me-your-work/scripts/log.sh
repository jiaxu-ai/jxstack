#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 6 ]]; then
  echo "Usage: $0 <logfile> <phase> <decision> <why> <evidence> <result>" >&2
  exit 2
fi

LOGFILE="$1"
shift

sanitize() {
  local s="$1"
  s="${s//$'\t'/ }"
  s="${s//$'\r'/ }"
  s="${s//$'\n'/ }"
  if [[ "$s" == =* || "$s" == +* || "$s" == -* || "$s" == @* ]]; then
    s="'$s"
  fi
  printf '%s' "$s"
}

mkdir -p "$(dirname "$LOGFILE")"
if [[ ! -f "$LOGFILE" ]]; then
  printf "ts\tphase\tdecision\twhy\tevidence\tresult\n" > "$LOGFILE"
fi

TS="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
printf "%s\t%s\t%s\t%s\t%s\t%s\n" \
  "$TS" \
  "$(sanitize "$1")" \
  "$(sanitize "$2")" \
  "$(sanitize "$3")" \
  "$(sanitize "$4")" \
  "$(sanitize "$5")" >> "$LOGFILE"
