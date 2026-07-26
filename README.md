# KakiCare — "Ah Gong's Guardian" 🛡️

> A proactive, dialect-fluent voice guardian that protects Singaporean seniors
> from scams, manages their medications, and keeps family in the loop — a
> multi-agent system that **acts**, not just chats.

**Status: Phase 0 (foundation) complete — under active hackathon development.**
Full README (architecture, Tencent products table, honest mock disclosure,
quickstart) lands in Phase 4 per `docs/KAKICARE_BUILD_GUIDE.md` §9.

## Quickstart (dev)

```bash
pnpm install
cp .env.example .env        # mock providers by default — no keys needed
pnpm db:up                  # Postgres via Docker
pnpm db:migrate && pnpm seed
pnpm dev                    # http://localhost:3210 → /senior and /care
pnpm worker                 # Proactive Engine heartbeat
pnpm test                   # unit + eval-on-mock (23 tests)
```

**Honesty note:** all Tencent integrations (Hunyuan, ASR, TTS, OCR, TRTC, ADP)
currently run as deterministic mocks behind adapters — the amber MOCK badge in
the UI shows exactly which. They flip to real implementations as credentials
arrive; the demo will state precisely what is real vs simulated.
