#!/usr/bin/env bash
# Build and (re)start the site on this box. Run from the repo checkout after a pull:
#   deploy/build-and-restart.sh prod      # box #1, main
#   deploy/build-and-restart.sh staging   # box #2, staging
# The live site keeps serving the previous build until the new one is ready.
set -euo pipefail

ROLE="${1:-}"
case "$ROLE" in
  prod) CONFIG=ecosystem.config.js; NAME=metawebpunks; PORT_DEFAULT=3031 ;;
  staging) CONFIG=ecosystem.staging.config.js; NAME=metawebpunks-staging; PORT_DEFAULT=3032 ;;
  *) echo "usage: $0 prod|staging" >&2; exit 2 ;;
esac

cd "$(dirname "$0")/.."
exec 9>"/tmp/${NAME}-deploy.lock"
flock -n 9 || { echo "another ${NAME} deploy is running" >&2; exit 1; }

[[ -f .env.local ]] || { echo "missing .env.local (see docs/ESTATE.md)" >&2; exit 1; }

echo "[1/4] npm ci"
npm ci --no-audit --no-fund

echo "[2/4] build into .next-build"
rm -rf .next-build
# The serving build's generated types name the pages it had. If a page has moved or gone since, the
# type check below fails on them. The running server doesn't use them.
rm -rf .next/types .next/dev/types
MWP_ENV="$ROLE" NEXT_DIST_DIR=.next-build NEXT_TELEMETRY_DISABLED=1 npx next build

echo "[3/4] swap build and reload ${NAME}"
rm -rf .next-old
[[ -d .next ]] && mv .next .next-old
mv .next-build .next
pm2 startOrReload "$CONFIG" --update-env
pm2 save >/dev/null

echo "[4/4] health check"
PORT="$(grep -E '^PORT=' .env.local | cut -d= -f2 || true)"
PORT="${PORT:-$PORT_DEFAULT}"
for i in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/flags/" >/dev/null; then
    echo "ok: ${NAME} answering on :${PORT}"; rm -rf .next-old; exit 0
  fi
  sleep 1
done
echo "health check failed; rolling back" >&2
if [[ -d .next-old ]]; then rm -rf .next && mv .next-old .next && pm2 reload "$CONFIG" --update-env; fi
exit 1
