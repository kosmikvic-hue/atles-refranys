#!/usr/bin/env bash
# Entorn local complet: Postgres, Auth, esquema, dades i API (PostgREST + Auth). Vegeu el README.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p .local
./scripts/local/postgres.sh
pnpm -s local:entorn
set -a; . ./.env.local; set +a
pnpm -s bd:prepara
pnpm -s dades:importa > .local/importacio.json
echo "Importació feta: .local/importacio.json"
pnpm exec tsx scripts/local/bustia-correu.ts > .local/bustia.log 2>&1 &
echo $! > .local/bustia.pid
./scripts/local/gotrue.sh arrenca
./scripts/local/postgrest.sh
