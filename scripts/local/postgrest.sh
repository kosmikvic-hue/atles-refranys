#!/usr/bin/env bash
# Baixa (si cal) i arrenca PostgREST amb la passarela /rest/v1, com l'API de Supabase.
set -euo pipefail
cd "$(dirname "$0")/../.."
VERSIO="${POSTGREST_VERSIO:-v14.18}"
BIN=.local/bin/postgrest
if [ ! -x "$BIN" ] || ! "$BIN" --version 2>/dev/null | grep -q "${VERSIO#v}"; then
  mkdir -p .local/bin
  curl -fsSL "https://github.com/PostgREST/postgrest/releases/download/$VERSIO/postgrest-$VERSIO-linux-static-x86-64.tar.xz" | tar -xJ -C .local/bin
fi
"$BIN" .local/postgrest.conf > .local/postgrest.log 2>&1 &
echo $! > .local/postgrest.pid
pnpm exec tsx scripts/local/passarela-rest.ts > .local/passarela.log 2>&1 &
echo $! > .local/passarela.pid
for _ in $(seq 1 30); do
  if curl -fs -o /dev/null "http://127.0.0.1:${ATLES_API_PORT:-54321}/rest/v1/"; then echo "API local a punt"; exit 0; fi
  sleep 1
done
echo "L'API local no ha arrencat: vegeu .local/postgrest.log i .local/passarela.log" >&2
exit 1
