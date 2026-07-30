# syntax=docker/dockerfile:1
# One multi-stage Dockerfile, two targets (web / worker), full-node_modules
# strategy (DECISIONS Phase 4: Next standalone rejected — pnpm+prisma tracing
# risk; the worker needs the full workspace anyway, so layers are shared).

FROM node:26-slim AS base
# node:26 images ship no corepack — pin the exact packageManager version
RUN npm i -g pnpm@11.1.2
WORKDIR /app

# ── deps: manifests only → cached install layer shared by both targets ──
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/shared/package.json packages/shared/
COPY packages/adapters/package.json packages/adapters/
COPY packages/agents/package.json packages/agents/
COPY packages/db/package.json packages/db/
# allowBuilds in pnpm-workspace.yaml permits the prisma engine postinstalls.
# Generous fetch settings: large platform binaries (SWC, prisma engines) have
# flaked on default timeouts; also helps constrained-network VM builds.
RUN pnpm config set fetch-retries 5 && \
    pnpm config set fetch-timeout 300000 && \
    pnpm config set network-concurrency 8 && \
    pnpm install --frozen-lockfile

# ── source: full workspace + generated prisma client ────────────────────
FROM deps AS source
COPY . .
RUN pnpm --filter @kakicare/db exec prisma generate

# ── target: worker (also used by the migrate + demo-reset one-shots) ────
# cwd=/app → the data/ walk-up finds /app/data at level 0.
FROM source AS worker
ENV NODE_ENV=production
CMD ["node_modules/.bin/tsx", "apps/worker/src/index.ts"]

# ── target: web ─────────────────────────────────────────────────────────
# next build needs network (next/font/google is baked into the bundle here —
# runtime makes NO font requests). cwd=apps/web → walk-up 2 levels → /app/data.
FROM source AS web
RUN pnpm --filter @kakicare/web build
ENV NODE_ENV=production
EXPOSE 3210
# Role-switch CMD (Railway runs web AND worker from this one image via
# KAKI_ROLE; default = web). Compose still uses the explicit targets.
CMD ["sh", "deploy/start.sh"]
