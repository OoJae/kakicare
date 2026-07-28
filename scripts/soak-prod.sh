#!/usr/bin/env bash
# Phase 4 gate (guide §10.5): 20-run Flow A soak against the PRODUCTION build
# with "zero unhandled errors" checked in the server log, automated.
#   pnpm soak:prod
set -euo pipefail
cd "$(dirname "$0")/.."

LOG="scratch/soak-prod-server.log"
mkdir -p scratch

echo "── building production bundle…"
pnpm build > /dev/null

echo "── resetting demo state…"
pnpm demo:reset > /dev/null

echo "── starting prod server (log → $LOG)…"
DEMO_MODE=true pnpm --filter @kakicare/web start > "$LOG" 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null || true' EXIT

for i in $(seq 1 60); do
  if curl -sf http://localhost:3210/api/health > /dev/null 2>&1; then break; fi
  sleep 1
  [ "$i" = 60 ] && { echo "server never came up"; tail -20 "$LOG"; exit 1; }
done
echo "── server up; running 20-run soak…"

pnpm soak --runs=20

echo "── grepping server log for unhandled errors…"
# allowlist: none currently benign in prod — every error marker fails the gate
if grep -nE "unhandledRejection|UnhandledPromise|ERR_|Error:|failed twice|degraded verdict" "$LOG" | grep -vE "ExperimentalWarning"; then
  echo "SOAK-PROD FAIL: server log not clean (see above)"
  exit 1
fi
echo "SOAK-PROD PASS: 20/20 + server log CLEAN — record in docs/DEMO.md"
