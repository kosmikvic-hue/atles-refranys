#!/usr/bin/env bash
# Supabase Auth (GoTrue) local, amb la versió fixada i la suma SHA-256 comprovada. Ús: gotrue.sh migra | arrenca
set -euo pipefail
cd "$(dirname "$0")/../.."
VERSIO=v2.199.0
SHA256=caf7471bab439765aa7ce82d929a71546d2265b22cb3854949138e5c3011856f
DIR=.local/gotrue
if [ ! -x "$DIR/auth" ] || [ "$(cat "$DIR/VERSIO" 2>/dev/null)" != "$VERSIO" ]; then
  mkdir -p "$DIR"
  curl -fsSL -o "$DIR/auth.tgz" "https://github.com/supabase/auth/releases/download/$VERSIO/auth-$VERSIO-x86.tar.gz"
  echo "$SHA256  $DIR/auth.tgz" | sha256sum -c - >/dev/null
  tar xzf "$DIR/auth.tgz" -C "$DIR"
  echo "$VERSIO" > "$DIR/VERSIO"
fi
[ -f .local/gotrue.env ] || { echo "Falta .local/gotrue.env: executeu pnpm local:entorn." >&2; exit 1; }
set -a; . ./.local/gotrue.env; set +a
case "${1:-}" in
  migra)
    "$DIR/auth" migrate > .local/gotrue-migra.log 2>&1 || { cat .local/gotrue-migra.log >&2; exit 1; }
    ;;
  arrenca)
    "$DIR/auth" serve > .local/gotrue.log 2>&1 &
    echo $! > .local/gotrue.pid
    for _ in $(seq 1 30); do
      if curl -fs -o /dev/null "http://127.0.0.1:$PORT/health"; then echo "Auth local a punt (PID $(cat .local/gotrue.pid))"; exit 0; fi
      sleep 1
    done
    echo "Auth local no ha arrencat: vegeu .local/gotrue.log" >&2
    exit 1
    ;;
  *)
    echo "Ús: gotrue.sh migra | arrenca" >&2
    exit 2
    ;;
esac
