#!/usr/bin/env bash
# Entorn local complet: Postgres, esquema, dades i API (PostgREST). Vegeu el README.
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p .local
./scripts/local/postgres.sh
pnpm -s local:entorn
set -a; . ./.env.local; set +a
pnpm -s bd:prepara
pnpm -s dades:importa > .local/importacio.json
echo "Importació feta: .local/importacio.json"
./scripts/local/postgrest.sh
