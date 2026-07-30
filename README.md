# KakiCare — "Ah Gong's Guardian" 🛡️🎤

> A proactive, dialect-fluent voice guardian that protects Singaporean seniors
> from scams, manages their medications, and keeps family in the loop — an
> orchestrated multi-agent system that **acts**, not just chats.
>
> Solo entry · "Age Well" AI Agent track · Tencent Cloud Hackathon Singapore 2026

**Why this matters:** **S$37,053** — average loss per senior scam victim (SPF, 2025;
seniors were the *only* age group where victims rose) · **60%** medication
non-adherence among chronic-disease seniors (J. Adv. Nursing, 2021) ·
**87,200** seniors living alone (MOH, 2024 — more than doubled since 2014).

## Quickstart

```bash
pnpm install
cp .env.example .env        # mock providers by default — no keys needed
pnpm db:up                  # Postgres via Docker
pnpm db:migrate && pnpm seed
pnpm dev                    # http://localhost:3210 → /senior and /care
pnpm worker                 # Proactive Engine (reminders + escalation)
pnpm test                   # 138 unit/contract tests · pnpm test:e2e → 34 E2E
```

Production stack (app + worker + db + Caddy TLS): see [docs/DEPLOY.md](docs/DEPLOY.md).

## The four flows (all live — [staged scripts](docs/DEMO.md))

- **A · ScamShield (hero):** hold the home mic, read a scam SMS aloud → intent-routed
  to ScamShield → RAG verdict against a 32-pattern Singapore scam KB → red banner
  **spoken in Hokkien** → sender blocked → caregiver's phone buzzes in <3s.
- **B · HealthKaki:** photograph a pill label → OCR → structured regimen → confirm →
  scheduled reminders → ignored critical dose escalates to a *dignified* family alert →
  taken late = "all okay now".
- **C · Check-ins:** Kaki greets every morning, the senior replies by voice, moods are
  tracked — three quiet days in a row sends family a gentle nudge, never an alarm.
- **D · Family call:** one tap either direction → full-screen TAP TO ANSWER →
  (honestly-simulated) video call with live signaling and real UserSig minting.

## Architecture

```mermaid
flowchart TD
    S[Senior PWA<br/>voice-first, ≥64px targets] --> API[Next.js API layer]
    C[Caregiver Dashboard<br/>live 2s alert feed] --> API
    API --> O[ORCHESTRATOR<br/>intent routing · injected context]
    O --> SS[ScamShield<br/>KB RAG + verdict]
    O --> HK[HealthKaki<br/>OCR → regimen]
    O --> CB[CaregiverBridge<br/>alerts · calls]
    O --> CI[Check-ins<br/>mood tagging]
    W[Proactive Engine<br/>node-cron worker] --> DB[(PostgreSQL<br/>Prisma)]
    API --> DB
    SS & HK & CI -.adapters.-> T[Tencent: Hunyuan · ADP · ASR · TTS · OCR]
    CB -.adapter.-> TR[TRTC]
    subgraph deploy [Docker Compose → Lighthouse · EdgeOne in front]
      API
      W
      DB
      CADDY[Caddy TLS]
    end
```

## Tencent products — where, exactly, and how honestly

| Tencent product | Where it's used | Code | Status |
|---|---|---|---|
| **WorkBuddy** *(official AI Agent track tool)* | Authored the 10-case adversarial eval expansion (`data/seed/adversarial-workbuddy.json`), maintainer-curated | usage log: `docs/DECISIONS.md` | **In use** — 250-credit trial (2,000 grant pending via helpdesk) |
| **Hunyuan LLM** | ScamShield classification, intent routing, med-label parsing, mood tagging | `packages/adapters/src/llm/hunyuan.ts` · spike: `scripts/spike/hunyuan-chat.ts` | **Adapter ready** — deterministic mock today; flips with one env var (`LLM_PROVIDER=hunyuan`). Roadmap engineering — the hackathon provides WorkBuddy credits, not cloud API keys |
| **ADP** (Agent Development Platform) | Scam-KB RAG + orchestrator agent app (dual-track, code-first) | `packages/adapters/src/adp/adp.ts` · KB export: `scripts/kb-export-adp.ts` (38 docs ready) | **Adapter + export ready** — pending account (`AGENT_PLATFORM=adp`) |
| **ASR** (SentenceRecognition) | Push-to-talk voice input (Flows A/C) | `packages/adapters/src/asr/tencent.ts` · spike: `scripts/spike/asr.ts` | **Adapter ready** — mocked (canned transcripts) |
| **TTS** (TextToVoice) | Spoken verdicts + reminders (zh/en) with LRU phrase caching | `packages/adapters/src/tts/tencent.ts`, `caching.ts` · spike: `scripts/spike/tts.ts` | **Adapter ready** — mock plays placeholder silence |
| **OCR** (GeneralAccurateOCR) | Med-label photo → regimen (Flow B) | `packages/adapters/src/ocr/tencent.ts` · spike: `scripts/spike/ocr.ts` | **Adapter ready** — mock returns a canned label |
| **TRTC** | Senior↔caregiver video (Flow D) | `packages/adapters/src/rtc/trtc.ts` — UserSig endpoint minting live today | **Signaling/ring/answer real; media transport simulated** (amber badge) until SDKAppID |
| **Lighthouse** | Production host for the whole compose stack | `Dockerfile`, `docker-compose.yml`, [docs/DEPLOY.md](docs/DEPLOY.md) | **Stack verified locally**; VM pending account |
| **EdgeOne** | DNS/CDN/TLS in front of Caddy | [docs/DEPLOY.md](docs/DEPLOY.md) §2.5 | **Runbook written** — pending account |
| *(shared)* TC3-HMAC-SHA256 signer | Auth for all Tencent cloud APIs | `packages/adapters/src/tencent/tc3.ts` | **Ready** — exercised by all four spikes |

## What's real vs. mocked (judges, read this)

**Real and running:** the five-agent orchestration (`packages/agents`), scam-KB
retrieval + verdict pipeline, Postgres persistence, the proactive worker
(dose top-up + graduated escalation), the live caregiver alert feed, call
signaling/ring/answer + UserSig minting, and the full senior/caregiver UX with
its measured accessibility law.

**Mocked behind adapters:** Hunyuan, ASR, TTS, OCR, TRTC media, ADP — the
**amber MOCK badge in the UI shows exactly which, live**. Each has a real
implementation behind one env switch; the 12-message eval harness re-runs
unchanged against the real model (`LLM_PROVIDER=hunyuan pnpm test scamshield.eval`).
These adapters are engineering roadmap, built deliberately: the hackathon's
track tooling is WorkBuddy (a development agent), so the cloud-API layer runs
on deterministic mocks — disclosed here and in the deck, never hidden.

**AI-generated:** the Hokkien voice clips were synthesized (Meta MMS-TTS Min Nan
from our Tai-lo romanization; `ai_generated: true` in
`data/audio/hokkien/manifest.json`). Roadmap: Tencent's Minnan voice or native
recordings — the phrase bank swaps files with zero code change.

We never fake success: simulated elements carry on-screen badges and are named in the pitch.

## Testing

| Layer | What | Where |
|---|---|---|
| Unit + contract | 138 tests: mock classifier 12/12, dose/escalation/mood/digest truth tables, call state machine, TC3 signer, enum parity | `packages/**/__tests__` |
| Eval harness | The 12-message contract (12/12 required, both providers) + 8 + 10 WorkBuddy-authored adversarial (Hunyuan-gated, target ≥85%) | `packages/agents/src/__tests__/scamshield.eval.ts` |
| E2E | 34 tests: Flows A–D, voice loop, home-mic orchestrator, **9-scenario chaos suite**, **measured §7 a11y audit** | `apps/web/e2e/` |
| Soak | `pnpm soak:prod` — 20-run Flow A against the prod build, zero-unhandled-errors log grep | `scripts/soak-prod.sh` |

## Deployment

- **Official target:** Tencent Lighthouse + EdgeOne — full runbook in [docs/DEPLOY.md](docs/DEPLOY.md); the compose stack (app · worker · db · Caddy) is verified locally today.
- **Interim public preview (live):** https://web-production-93b72.up.railway.app — Railway, clearly labeled interim (single-instance by design; DEMO_MODE on). `/senior` on a tablet, `/care` on a phone.

## Docs

[Build guide](docs/KAKICARE_BUILD_GUIDE.md) · [Battle plan](docs/BATTLE_PLAN.md) ·
[Demo scripts + rehearsal log](docs/DEMO.md) · [Decision log](docs/DECISIONS.md) ·
[Deploy runbook](docs/DEPLOY.md) · [Pitch assets](docs/PITCH.md)
