#!/usr/bin/env bash
# Arrenca un Postgres local per a l'Atles a .local/pg (port 54322), sense Docker.
set -euo pipefail
cd "$(dirname "$0")/../.."
BIN="${PG_BIN:-$(pg_config --bindir 2>/dev/null || echo /usr/lib/postgresql/17/bin)}"
[ -x "$BIN/postgres" ] || BIN=/usr/lib/postgresql/17/bin
DADES=.local/pg
PORT="${ATLES_PG_PORT:-54322}"
if [ ! -f "$DADES/PG_VERSION" ]; then
  mkdir -p "$DADES"
  "$BIN/initdb" -D "$DADES" -U postgres --auth=trust --encoding=UTF8 --locale=C.UTF-8 >/dev/null
fi
if ! "$BIN/pg_ctl" -D "$DADES" status >/dev/null 2>&1; then
  "$BIN/pg_ctl" -D "$DADES" -l .local/pg.log -o "-p $PORT -k /tmp -c listen_addresses=127.0.0.1" -w start >/dev/null
fi
echo "Postgres local a postgres://postgres@127.0.0.1:$PORT"
