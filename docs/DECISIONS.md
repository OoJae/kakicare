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

## 2026-07-27 — Phase 1 decisions (ScamShield vertical slice)

| # | Decision | Choice | Rationale |
|---|---|---|---|
| P1-1 | KB layout | One file per category + whitelist.json + url-heuristics.json, discriminated by `kind`; 32 patterns | Loader/exporter dispatch with zero filename coupling; §5.1 "one file per category". |
| P1-2 | KB advice vocabulary | Locked to `RECOMMENDED_ACTIONS` (`hang_up_ignore` → `block_sender`) | One vocabulary end-to-end; no mapping layer between KB advice and verdict actions. |
| P1-3 | Retrieval | Deterministic BM25 (k1=1.2, b=0.75), keywords ×2 weight, whitelist entries as first-class docs, top-k 5, tie-break by id. English-only tokenizer (dotted tokens whole); CJK not indexed — Hunyuan reads zh natively | No embeddings/network/randomness; SAFE verdicts can legally cite wl-* ids. |
| P1-4 | matchedPatternIds filter | Keep ids that exist in kb.byId; warn (not drop) on ids outside the retrieved set | Mock emits fixed ids that may not be in top-5; tighten to retrieved-only during Hunyuan tuning. |
| P1-5 | Retrieval does NOT feed the mock | Mock dispatches on task tag only | Eval on mock validates plumbing+contract; eval on Hunyuan validates classification quality. Retrieval quality unit-tested directly (hero → gov-imp-001 top-1). |
| P1-6 | Eval gating | Core 12 per-case (12/12 both providers); adversarial 8 `describe.skipIf` Hunyuan-only ≥85%; flip = `LLM_PROVIDER=hunyuan pnpm test scamshield.eval`, zero code change | pnpm test stays offline-green; the skipped block keeps the gap visible. |
| P1-7 | UI submit path | Client fetch → POST /api/scam-check (no server action) | One code path for UI, soak, e2e, and Phase 2 voice. |
| P1-8 | Action executor in apps/web/src/server | packages/agents stays persistence-free; each write individually try/caught; ScamCheck written last with executed statuses | Honest record — never fake success (principle 3). |
| P1-9 | Never-500 | Always 200 with `persisted` flag + nullable checkId; degraded MEDIUM verdict if orchestrator throws; UI claims "told Mei Ling" only when the alert write succeeded | Senior never sees an error page mid-demo; no false claims. |
| P1-10 | Double-tap safety | Form unmounts on submit + blocklist upsert + 3s route dedupe map (soak sleeps 4s — coordinated) | Chaos-pass (Phase 4) tests double-taps explicitly. |
| P1-11 | Live feed | 2s polling, keep-last-good on db:false, full unread count | Simple > clever (guide §2); worst case ≈2.5s « 5s SLO. SSE adds stage-Wi-Fi failure modes for zero demo benefit. |
| P1-12 | Alert privacy | No message content in Alert.body — category + sender pattern only | Guide §12 data minimization. |
| P1-13 | Reasons language | English in Phase 1; zh headline/action chips are fixed i18n templates (§6.2) | Honest: mock rules + Hunyuan-internal reasoning are English; zh reasons via response composer = Phase 2/3. |
| P1-14 | Quick-fill picker | DEMO_MODE=true only (user-confirmed 2026-07-27) | Stage: removes the riskiest live move. Real seniors: §7 minimal-choices preserved. |
| P1-15 | Sender extraction | +65 phone → bare 8/9-prefix mobile (word-bounded; 6xxx landlines excluded) → URL host → skip | Ref codes like SPF-2026-08814 and clinic landlines must never be "blocked". |

## 2026-07-27 — Phase 2 decisions (voice, medication, Proactive Engine)

| # | Decision | Choice / rationale |
|---|---|---|
| V1 | Mic placement | Recording on /senior/check (guide §7 specs paste+mic there); home 🎤 links to ?voice=1. Free-form home utterances need the Phase 3 orchestrator. |
| V2 | Transcript confirm tap | Read-back screen (judge legibility §6.1), exactly 2 buttons; the tap is the user gesture that unlocks verdict-audio autoplay (warmup()). |
| V3 | DEMO_MODE ASR forcing | /api/asr route: mock provider + DEMO_MODE → transcribe empty buffer (pinned hero contract). Never forced on a real provider. On-stage panic switch. |
| V4 | Transports | asr: raw-body POST 2MB; tts: GET usable as audio.src, mock 302 / real bytes, failure 502 never fake-success; med-label: raw bytes 5MB. |
| V5 | TTS cache | CachingTtsClient LRU decorator (64 entries/10MB) around the real client only. |
| V6 | One VoicePlayer | lib/voice.ts singleton: warmup/playSequence(phrase\|tts)/stop; preloads next item while current plays (Hokkien clip masks TTS latency); /api/phrase/[id] resolves clips server-side. |
| V7 | 🔊 replay in banner block | Media control, not a decision choice; pulses when autoplay blocked. |
| V8 | TC3 signer promoted | packages/adapters/src/tencent/tc3.ts (pure buildTc3Request testable); spike file is a re-export shim — prod and spikes can never drift. |
| V9 | Capture UX | Hold-to-record, hold measured from POINTERDOWN (getUserMedia latency must not eat the hold — found by e2e), <500ms discard, 15s cap, AnalyserNode bars, tracks stopped on every path. |
| V10 | e2e browser | Full chromium (`channel: "chromium"`), NOT headless-shell — probed: shell throws NotSupportedError on getUserMedia. Serial workers (shared mutable DB). |
| M1 | Med dedupe | @@unique(seniorId,name) + upsert with Title-Case normalizeDrugName. Migration hand-authored + `migrate deploy` (prisma migrate dev is TTY-gated in this environment). |
| M2 | Two-step Flow B | /api/med-label parses only; /api/medications saves after the senior confirms. Parse fail → retry-once → "one more photo ah?" (§7), never a form. |
| M3 | Schedule creation | Today's remaining + all tomorrow, skipDuplicates; stale future pendings deleted on time change; past-today skipped (no insta-escalation of fresh meds). |
| M4 | Taken semantics | updateMany guard pending\|escalated; idempotent double-tap; escalated→taken fires the "all okay now" info alert. |
| M5 | Worker policy | Pure classifyOverdueDose: >240min silent-miss (reboot safety), critical >ESCALATE_AFTER_MIN (30; demo 1) → escalated + urgent alert only on won transition (race-safe), non-critical >120min missed silently. |
| M6 | Reminder surfacing | Web-only 15s poll + full-screen overlay path-allowlisted (never over /senior/check). "Later ah" snooze is client-only — silences the tablet, NOT the family escalation. reminders/next has a 4h freshness window (historical escalated rows are history, not reminders — caught live). |
| M7 | Demo trigger | POST /api/demo/dose-now (404 unless DEMO_MODE) — overlay + escalation on cue; also powers the flow-b e2e. |
| M8 | Care dashboard | Zero changes — escalation/resolution alerts ride the existing 2s poll. |

## 2026-07-28 — Phase 3 decisions (orchestrator, check-ins, digest, simulated call)

| # | Decision | Choice / rationale |
|---|---|---|
| O1 | Context injection | `runOrchestrator(input, ctx?)` second optional param — server-derived trusted data stays out of the client-validated AgentEvent union; agents package stays persistence-free; ADP maps ctx to session variables later. |
| O2 | /api/orchestrate is text-in | Client does /api/asr first — size caps + DEMO forcing stay in one place. |
| O3 | Home mic = free-form recorder + result sheet | The orchestrator demo moment; transcript always shown (no-confirm tradeoff documented — only the scam path has side effects and it's the same pipeline as the confirmed flow). |
| O4 | Mock intent/mood = ordered keyword rules | Scam-first ordering (hero transcript contains "call…transfer…savings" — must never route family_call); order proven by test. |
| O5 | ASR `hint=checkin` (amends V3) | Mock+DEMO+hint → forces the check-in transcript instead of the hero SMS; Flow C stays demoable in DEMO_MODE. |
| O6 | Flow C web-poll only; 3-low evaluated at save time | Pending = derived state + in-memory demo force (create-nothing-until-reply, self-clears); latestMoodPerDay collapse prevents same-day streak manufacturing; mood note once/day. |
| O7 | Replies + digest template-guarded | No compose.reply LLM call; zh headline/action templates guarantee correctness (§6.2); LLM polish deferred with Hunyuan. |
| O8 | Seed day −2 → low | History ends [low, low, cheerful] — one live tired reply makes 3 and the gentle note lands on cue. Transcripts are hand-authored history, deliberately not regenerated through mock rules. |
| C1 | Call signaling in-memory (globalThis) | Prisma-client HMR pattern; lazy timeouts (45s missed / 6s ended-grace / 12s heartbeat GC) in a pure unit-tested machine. CONSTRAINT: single server instance (true for dev + single-VM deploy); escape hatch = CallSession table behind the same route contract. Ended-grace renders "call ended" but NEVER blocks redial (found by e2e). |
| C2 | UserSig minted on answer | The token plumbing runs end-to-end on mock TODAY; TRTC keys later change only TrtcTokenProvider internals + a TrtcCallVideo slot. |
| C3 | Senior call overlay: NO path allowlist, z-50 | Human-initiated + urgent ≠ machine-scheduled; nothing can fire it accidentally; real phones ring over everything. Answer + small decline (≤2 choices). Dedicated 3s poll (15s reminder cadence far too slow for pickup). |
| C4 | Simulated call honesty | Self-view camera is video-only (`audio:false` — no transport = capturing mic would be theater + feedback risk); amber SIMULATED badge always visible on mock and ASSERTED by e2e. |
| C5 | /senior/family built | Symmetric state machine; senior→caregiver missed calls write a gentle info alert (caregiver-side missed = they watched it happen; no alert). |
| C6 | Ring via VoicePlayer `{kind:"src"}` ×8 | Single-audio-element invariant kept; senior-side autoplay may block (visual takeover primary, disclosed). |
| H1 | Hokkien = AI-generated (user choice) | Timeboxed open-TTS attempt; manifest `ai_generated` disclosure; Tencent Minnan-voice catalog check stays on the keys checklist; placeholder silence is the graceful fallback. |

## 2026-07-29 — Phase 4 decisions (hardening, deploy, submission)

| # | Decision | Choice / rationale |
|---|---|---|
| P4-1 | In-flight scam-check dedupe | The 3s map now stores the PROMISE set before any await — overlapping same-text requests share one execution; a ghost double-tap can never double-buzz Mei Ling. Regression-tested by chaos C5. |
| P4-2 | RecordButton dual-threshold guard | Discard only if hold <500ms (accidental tap) OR recorded audio <250ms (permission prompt ate the hold). A genuine hold with slow recorder setup is KEPT — found when the suite's loaded-machine holds tripped a single-threshold gate. |
| P4-3 | A11y policy | Primary/actionable senior text ≥24px; en-mirror captions ≥18px (documented exception); `ink/50` banned (→ ink/60 ≈4.9:1); dev/disclosure chrome `data-a11y-exempt`; decision screens = explicit expected-button lists (🔊 replay is a voicing affordance). ENFORCED by e2e/a11y.spec.ts (fonts, touch boxes, no-scroll, computed contrast). |
| P4-4 | Chaos-as-code | 9 deterministic scenarios (abort/offline/slow/keep-last-good/double-tap/mic-denied/oversize/TAKEN-fail/call-vanish) in e2e/chaos.spec.ts; the non-automatable ones (airplane mode, server kill, db stop) live in DEMO.md's manual drill. |
| P4-5 | Call-vanish grace (P2-6) | Client-side prev-phase ref renders a local "call ended" screen ~4s when the server state jumps active→idle (restart) — the call never just vanishes on the senior. |
| P4-6 | Prewarm at boot | instrumentation.ts warms KB+few-shots+phrase-bank+db pool (non-fatal each). Evidence: first-hit 650ms→35ms. TODO(flip): Hunyuan warm call + TTS cache pre-seed. |
| P4-7 | Stage runs the PRODUCTION build | `pnpm build && DEMO_MODE=true pnpm --filter @kakicare/web start` — no dev-compile jank on the first on-stage tap; steady median 20ms (vs 78ms dev). |
| P4-8 | Fonts backlog CLOSED | next/font/google is baked into the build output — zero runtime font requests (network needed at BUILD time only; deploy ships locally-built images). |
| P4-9 | Docker strategy | ONE multi-stage Dockerfile, targets web+worker, FULL node_modules (Next standalone rejected: pnpm+prisma tracing risk; worker needs the workspace anyway — layers shared). node:26-slim (Debian, safe Prisma engines), pnpm pinned. |
| P4-10 | Compose profiles in ONE file | `prod` + `ops` profiles — `pnpm db:up` and bare `up` unchanged (db only). `migrate` one-shot (prisma migrate deploy — sidesteps the migrate-dev TTY gate, closing that backlog item) is the only migrator; app/worker gate on its completion. db/app ports bound to 127.0.0.1. |
| P4-11 | Caddy dual TLS | Domain block (auto Let's Encrypt) + `https://:8443 tls internal` — LAN HTTPS = real mic/camera two-device rehearsal before any cloud. |
| P4-12 | demo:reset guard | Refuses NODE_ENV=production without DEMO_MODE=true; prints target DB host. The compose ops one-shot sets both explicitly. |
| P4-13 | Railway interim preview (user-approved) | Public HTTPS URL for rehearsal + submission fallback; single-instance (in-memory signaling); clearly labeled interim — Lighthouse+EdgeOne stays the official target. |

## 2026-07-30 — Submission Sprint decisions (post-intel reframe)

| # | Decision | Choice / rationale |
|---|---|---|
| S1 | Official brief reconciled | Track tool = WorkBuddy (desktop agent, 2,000 credits via signup email); judging 30/40/30+5 (AI Agent 40-pt focus: "autonomous planning and tool invocation"); deliverables web link + demo video + PPT; Google Form submission; Demo Day 18–23 Aug (finalists Aug 10). Full ledger: docs/HACKATHON_INTEL.md. |
| S2 | "Pending Tencent keys" retired as a blocker | The hackathon provides WorkBuddy tool credits, not cloud API keys. Adapter layer reframed as deliberate roadmap engineering (disclosed in README/deck); Hunyuan/ASR/TTS/OCR/TRTC/ADP flips remain post-hackathon work. |
| S3 | Working team name "KakiCare" (solo) | User confirms with organizers; file naming `KakiCare-<Deliverable>-KakiCare`. |
| S4 | Video + deck produced by Claude (v1) | Screen-recorded real flows + subtitles + generated VO; deck as real .pptx from PITCH.md outline. User reviews; may overlay phone-filmed shots. |
| S5 | WorkBuddy plan | (a) genuine build-task usage logged here per session; (b) TIMEBOXED evaluation of a companion WorkBuddy Skill (the "Skill ZIP" deliverable option implies packageable skills — a caregiver-assistant skill hitting our public API would demo "tool invocation" in Tencent's own platform) — decided only after hands-on; (c) deck slide 5 uses the rubric's own words. |

### WorkBuddy usage log (S5a — append per session)

| Date | Task given to WorkBuddy | Outcome / notes |
|---|---|---|
| 2026-07-30 | W1: research 2025–26 SG scam variants (SPF/ScamShield/ST) and author 10 adversarial eval cases as pinned-schema JSON (prompt: `scratch/workbuddy/W1-prompt.md`; model: Balanced 0.59×) | 10/10 cases Zod-valid on FIRST parse. Maintainer curation: **0 label corrections**, 2 cosmetic text edits (deduplicated a reused fabricated phone number). Shipped as `data/seed/adversarial-workbuddy.json`, now gating CI (shape test always; ≥85% aggregate Hunyuan-gated). Credits: **18.57** (0 → 18.57/250, Balanced 0.59×; usage screenshots in `scratch/workbuddy/`). Deliberately did NOT use the cheap Hy3 model — Hunyuan authoring cases that Hunyuan is later evaluated on would soften the adversarial claim. |
| 2026-07-30 | W2a: judge one-pager PDF from a pinned fact sheet (`scratch/workbuddy/W2a-brief.md`) | Content 100% faithful to the brief (0 content corrections). 3 layout defects in its generated PDF (title/eyebrow collision, HERO badge over text, unwrapped stat captions) — fixed by the maintainer in WorkBuddy's own `gen_onepager.py` and regenerated locally, zero extra credits. Shipped: `deliverables/KakiCare-One Pager-KakiCare.pdf`. |
| 2026-07-30 | W2b: printable Demo Day runbook + contingency card from docs/DEMO.md content | **0 corrections** — every command, clip path, and honesty line verbatim-correct. Shipped: `docs/assets/demo-runbook-workbuddy.pdf`, linked from DEMO.md. |
| 2026-07-30 | W2c: zh-CN bilingual speaker notes for the 10-slide deck | Slide-8 honesty disclosures survived translation at FULL strength (琥珀色 MOCK 徽章 / AI 生成闽南语 / 「我们不伪造我们没有的东西」; ≥85% correctly framed as 目标). 2 corrections: "kaki" gloss (看护→老友/伙伴), removed an invented "四个官方语系" claim. Shipped: `docs/PITCH_NOTES_ZH.md`. Credits for W2a–c: pending user's usage read-out. |

## Historical backlog (Phase 0) — resolved

- ~~next/font/google dev-fetch noise~~ → closed as build-time-only (P4-8).
- ~~prisma migrate dev TTY hang~~ → prod migrations run via the compose `migrate` one-shot with `migrate deploy` (P4-10); local naming still uses `--create-only` + `migrate deploy` when needed.

## Pending verification (TODO(verify) — needs Tencent console/keys)

- Hunyuan: `chat()` is implemented against TokenHub international (`tokenhub-intl.tencentcloudmaas.com`, model `hy4`; host and model id checked against Tencent's docs 2026-12-23), but **`hy4` has not been tested live**. The one live call (2026-12-24) returned HTTP 402 and no reply has ever come back. TokenHub freezes a USD 30 deposit per Hunyuan language model, free tokens included, so live testing is on hold. ASR, TTS and OCR have not been called with real credentials either; every provider still defaults to `mock`. Still open: eval score and latency. `hy4` thinks by default; the documented off switch is `reasoning_effort: "no_think"`.
- Live eval must be run through dotenv (Vitest does not read `.env`, so a plain `pnpm test` stays on mock and passes): `LLM_PROVIDER=hunyuan pnpm exec dotenv -e .env -- pnpm test scamshield.eval`, then check the output says `provider=hunyuan`.
- Tencent TTS voice ids for zh/en; any Minnan/Hokkien or Cantonese voice availability.
- ASR `SentenceRecognition` request shape + supported formats.
- Product availability in `ap-singapore` region.
- ADP access under hackathon credits + API surface.

## Latency log (filled when providers flip to real)

| Provider | Operation | Mock | Real | Date |
|---|---|---|---|---|
| — | — | — | — | — |

## S6 — Demo video v1 production (Jul 30)

- **Toolchain:** HyperFrames (general-video workflow, automation/no-storyboard → autonomous). Project: `scratch/kakicare-video/kakicare-promo`.
- **VO:** HeyGen unauthenticated in this session → local Kokoro TTS (`af_heart`, warm female) via python3.13 venv `~/.hyperframes-kokoro`. 10 segments; scene durations trued to real VO lengths.
- **Runtime drift:** real VO landed the cut at ~2:25 vs the 2:50 storyboard target — accepted (tighter beats > padding); flagged for user review.
- **No BGM in v1** (scope-exact: brief listed VO + subtitles only). Easy to add on request — MusicGen is ready locally.
- **Honesty in the artifact:** footage is real Playwright captures (no cuts inside Flow A); Hokkien beat carries on-screen "AI-GENERATED VOICE (META MMS-TTS MIN NAN)"; the honesty beat shows the actual MOCK-badge pixels cropped from the verdict screenshot; narration says "we don't fake what we don't have."
- **Framework bug dodged:** a second `<video>` inside one sub-comp decoded blank → moved the care-dashboard footage to host-root media (archetype B) driven by the main timeline. Fixed; verified by snapshot.
- **Fallback-clip ladder:** `deliverables/clips/` — flow-a-voice, flow-a-care-alert, flow-b-reminder, flow-c-checkin, flow-d-call (hstacked both sides), hokkien-verdict-audio (verdict still + clip).

## S7 — WorkBuddy W1 integration (Jul 30)

- **New eval set** `data/seed/adversarial-workbuddy.json` (w01–w10): 7 HIGH scams across the previously-uncovered categories (job_scam, parcel, tech_support, fake_friend_call, ecommerce, bank_phish, lottery) + 3 decoys (2 SAFE, 1 LOW). Separate file (not appended to `adversarial.json`) so provenance stays auditable and the original 8-case contract (P1-6) is untouched.
- **Gate**: `SeedMessageFileSchema` (packages/shared) + `pnpm tsx scripts/validate-seed-messages.ts` — calibrated on the existing 12+8 before judging W1 output. New Hunyuan-only aggregate mirrors the existing pattern; latencies deliberately NOT pushed into the core printer.
- **Honest wording everywhere**: the ≥85% is a *gated target* — no Hunyuan run has ever executed (no key). w10 is design-adjacent to core m11 by construction (both unsolicited bank-promo LOW decoys) — kept, noted in the file.
- Vitest: 137→138 passed, 1→2 skipped; total automated = 138 + 34 e2e = 172 (the deck's "172" is now literally accurate).
