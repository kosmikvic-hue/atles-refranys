#!/usr/bin/env bash
# Atura l'entorn local pels PID desats a .local/*.pid (mai per nom: el box és compartit).
set -uo pipefail
cd "$(dirname "$0")/../.."
for fitxer in .local/passarela.pid .local/postgrest.pid .local/gotrue.pid .local/bustia.pid; do
  [ -f "$fitxer" ] || continue
  pid="$(cat "$fitxer")"
  if kill -0 "$pid" 2>/dev/null; then
    pkill -TERM -P "$pid" 2>/dev/null
    kill "$pid" 2>/dev/null && echo "Aturat $fitxer (PID $pid)"
  fi
  rm -f "$fitxer"
done
BIN="${PG_BIN:-$(pg_config --bindir 2>/dev/null || echo /usr/lib/postgresql/17/bin)}"
[ -x "$BIN/pg_ctl" ] || BIN=/usr/lib/postgresql/17/bin
[ -f .local/pg/postmaster.pid ] && "$BIN/pg_ctl" -D .local/pg stop -m fast >/dev/null && echo "Postgres local aturat"
exit 0
