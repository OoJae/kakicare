#!/bin/sh
# Role-switch entrypoint for single-image deploys (Railway preview): the web
# image contains the full workspace, so the worker can run from it too.
#   KAKI_ROLE=worker → Proactive Engine; anything else → Next web server.
set -e
if [ "$KAKI_ROLE" = "worker" ]; then
  exec node_modules/.bin/tsx apps/worker/src/index.ts
fi
# -H :: = dual-stack bind — Railway's edge reaches containers over IPv6;
# IPv4 clients (local compose, curl) still work.
exec pnpm --filter @kakicare/web exec next start -p 3210 -H ::
