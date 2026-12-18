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
    entities/       # JournalEntry, Chat, SummaryRecording, NanoTypes, AppConfig (pure TS)
    ports/          # IJournalRepository, IChatRepository, ISummaryRecordingRepository, INanoService, …
    services/       # JournalService, ChatService, SummaryService (use cases, no infra)
  application/
    hooks/          # useJournal, useChat, useNanoStatus (React adapters)
    container.ts    # DI composition root
    router.ts       # pure hash → view helpers
  infrastructure/
    adapters/       # LocalStorage*Repository (journal/chat/summary recordings), NanoAdapter, …
    persistence/    # keys, seed
  presentation/
    App.tsx         # Shell + router (hash)
    components/     # AppHelp, AppTabs, AppIcon, StatsPanel
    apps/           # NoteBook.tsx, NanoChat.tsx, NanoSummary.tsx
```

Rules:

- `domain/` never imports `application/`, `infrastructure/`, or `presentation/`.
- `presentation/` & `application/` only depend inward via ports.
- `infrastructure/` implements ports; swap with another adapter for testing or server storage.

## CRUD in every app

Every user-owned collection supports create, read, update, and delete the same way — same verb names at the port, service, and hook layers, every write reporting `{ ok, error }`, and every delete (single, bulk, or clear-all) undoable. Each app is a back-office surface: a labelled **CREATE button in the sticky app bar** (visible on every tab, opening the full create form) and a **toast notification for every outcome** — created, updated, deleted (with Undo), restored, or a visible error. The full contract with the per-app verb map lives in [AGENTS.md](./AGENTS.md) §7.

- **Notebook notes** — create in `add` (or import / save from chat or summary), read/search in `notes` + detail, edit title/note/summary in detail (links re-derive from the edited text), delete per row, bulk-selected, or all — each with undo.
- **Chat sessions & messages** — first send creates the session; rename or delete any session (confirm + undo, plus clear-all); edit any message (user turns resend from there, assistant turns edit in place) and delete any bubble with undo.
- **Summary recordings** — save a listen from review, find it in the `saved` tab (search), open/edit/rename it, delete it or clear all — each with undo. The in-progress draft stays a single autosaved working copy.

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
