# Nano Hub — Daily Gemini Nano Browser Apps (Hexagonal + TS + Bun)

On-device daily app hub. Chrome Built-in AI (Gemini Nano) runs locally — memory & automation stay on your device. One new app per day.

## Quick start (Bun)

```bash
bun install
bun run dev
```

Open http://127.0.0.1:5173/ — Day 1 at http://127.0.0.1:5173/#/day1

Typecheck & build:

```bash
bun run typecheck
bun run build
```

## Hexagonal architecture

```
src/
  domain/
    entities/       # JournalEntry, NanoTypes, AppConfig (pure TS)
    ports/          # IJournalRepository, INanoService (interfaces)
    services/       # JournalService (use cases, no infra)
  application/
    hooks/          # useJournal, useNanoStatus (React adapters)
    container.ts    # DI composition root
  infrastructure/
    adapters/       # LocalStorageJournalRepository, NanoAdapter
    persistence/    # keys, seed
  presentation/
    App.tsx         # Shell + router (hash)
    components/     # NanoStatus
    apps/Day1Journal.tsx
```

Rules:

- `domain/` never imports `application/`, `infrastructure/`, or `presentation/`.
- `presentation/` & `application/` only depend inward via ports.
- `infrastructure/` implements ports; swap with another adapter for testing or server storage.

## Enable Gemini Nano

1. Chrome 127+ → `chrome://flags/#optimization-guide-on-device-model` → Enable BypassPerfRequirement + Enable → restart
2. Verify at `chrome://on-device-internals/`

The hub falls back to keyword retrieval when Nano isn't available — journal still works.

## Deploy to Vercel

- Framework: Vite, output: `dist`, build: `bun run build`, install: `bun install`
- `vercel.json` already configured with the above.

```bash
# if you have Vercel CLI
vercel --prod
# or push to GitHub and import in Vercel dashboard
```

## Roadmap

- Day 1: Memory Journal (live)
- Day 2: Automation Planner
- Day 3: Agent Chat + Tasks
- Day 4: Inbox → Ideas
- Day 5: Writer Coach
- Day 6: Focus Tracker
- Day 7: Daily Briefing
