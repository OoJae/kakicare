# KakiCare — Decision Log

> Key choices with rationale. Judges love this; future sessions need it.

## 2026-07-26 — Phase 0 foundation decisions

| # | Decision | Choice | Rationale |
|---|---|---|---|
| 1 | Next.js version | Pin **Next 15.x exact** (guide says "14+") | Next 14 effectively EOL by mid-2026, untested on Node 26; Next 16 too new for a stage demo. React 19 stable. |
| 2 | Tailwind | **v4 CSS-first** (`@theme` in globals.css, no tailwind.config) | create-next-app default; senior a11y tokens defined as theme vars. |
| 3 | Internal packages | Source exports + `transpilePackages`, **no build step**; tsx for worker/scripts | Zero build orchestration; cross-package hot-reload; one non-Next runtime tool. |
| 4 | Worker location | `apps/worker` workspace (guide §3 tree omits it; §2 allows it) | Isolates node-cron deps; own tsconfig. |
| 5 | SQLite fallback | **Rejected** — §5.3 schema needs `String[]` + `Json` (unsupported on SQLite). Fallback = hosted Postgres URL (Neon/Supabase) | Avoids guaranteed schema rework; zero code change to switch. |
| 6 | Seed script location | `packages/db/src/seed.ts` (not root `scripts/seed.ts` from §3 tree) | Seed logic must live next to the Prisma client; root `pnpm seed` delegates. |
| 7 | `pnpm test` scope | Vitest only (unit + future eval-on-mock); Playwright = `pnpm test:e2e` | E2E boots a dev server — bad iteration speed if bundled. |
| 8 | Lint | ESLint 9 flat config, root, non-type-aware | Free from create-next-app; Next rules protect demo path; `tsc --noEmit` covers types. |
| 9 | `ChatOptions.task` tag | Added `task?: LlmTask` to the LlmClient interface (superset of master-prompt shape) | Real impl uses it for model routing + structured logging; mock dispatches on it without coupling to prompt wording. |
| 10 | m11 (UOB promo) expected verdict | **LOW → amber** (user-confirmed 2026-07-26) | Covers all 3 banner colours in demo/eval; models §12 verdict humility. |
| 11 | "Max 2 choices/screen" vs 3-tile home | Hub screens exempt; decision screens ≤2 | Guide §7 self-conflict (it specs the 3-tile home itself). |
| 12 | Seed determinism | `SEED_NOW` env anchor; fixed pattern tables, zero randomness | Data "alive today" at demo; tests pin the anchor. |
| 13 | Mock badge visibility | Shown whenever ANY provider is mock, **regardless of NODE_ENV** | "Never let a mock masquerade as real" is stronger than dev-only. |
| 14 | Spike deps | Hunyuan via raw fetch (OpenAI-compatible); TTS/ASR/OCR via per-product `tencentcloud-sdk-nodejs-*` packages | Hand-rolled TC3 signing bugs are indistinguishable from credential bugs — exactly what a spike must not be. |
| 15 | Node version risk | Node 26 in use; escape hatch = `.nvmrc` → Node 22 LTS if anything misbehaves | Nothing in the stack needs Node 26 features. |
| 16 | TypeScript 5.9.3 + ESLint 9.39.5 (not TS7/ESLint10) | `eslint-config-next` peers on ESLint ^9; Next 15 build pipeline untested with brand-new TS 7 | Boring-reliable beats newest (principle 1). Revisit post-hackathon. |
| 17 | Web app port **3210** (not 3000) | Port 3000 is occupied by another long-running local project on this machine | Pinned in dev/start scripts, health checks, Playwright. |

## Phase 4 hardening backlog (noticed during Phase 0)

- `next/font/google` fetches fonts at dev-server boot (observed retry noise offline). Self-host Inter + Noto Sans SC before Demo Day — stage Wi-Fi can't be trusted.
- `pnpm db:migrate -- --name x` arg pass-through hung once (interactive name prompt); run `prisma migrate dev --name x` from `packages/db` directly when naming migrations.

## Pending verification (TODO(verify) — needs Tencent console/keys)

- Hunyuan OpenAI-compatible endpoint host + current model names (`hunyuan-turbos`, `hunyuan-t1`).
- Tencent TTS voice ids for zh/en; any Minnan/Hokkien or Cantonese voice availability.
- ASR `SentenceRecognition` request shape + supported formats.
- Product availability in `ap-singapore` region.
- ADP access under hackathon credits + API surface.

## Latency log (filled when providers flip to real)

| Provider | Operation | Mock | Real | Date |
|---|---|---|---|---|
| — | — | — | — | — |
