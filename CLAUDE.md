# Nano Hub — CLAUDE.md

On-device daily Gemini Nano hub. Chrome Built-in AI runs locally — journal memory + automations stay on device. One new app per day (Day 1 live, 7 total). If you add or change behavior, keep the hexagonal boundaries and docs in sync.

## Tech Stack

- **Runtime/Install:** Bun 1.3.9 (`bun.lock`, `packageManager` field). Fast install: `bun install`.
- **Framework:** React 19 + Vite 8 (TS strict, `jsx: react-jsx`).
- **Language:** TypeScript strict, ESM, bundler resolution. Path alias `@/` → `src/`.
- **Storage:** `localStorage` for now (`nano-hub:journal:v1`). All data client-side, no server.
- **AI:** Chrome Built-in AI — `window.LanguageModel` (new) + `window.ai` fallback + `Summarizer`. No API key.
- **Deploy:** Vercel (`vercel.json`): framework `vite`, `buildCommand: bun run build`, `output: dist`.

## How to Run

```bash
bun install
bun run dev          # http://127.0.0.1:5173/
bun run typecheck    # tsc --noEmit — must stay green
bun run build        # vite build → dist/
```

Entry: `index.html` → `src/main.tsx` → `src/presentation/App.tsx` (hash router: `#/day1`).

## Hexagonal Architecture — Hard Rules

```
src/
  domain/          # PURE TS, zero imports from other layers
    entities/      # JournalEntry, NanoTypes, AppConfig (types + helpers)
    ports/         # IJournalRepository, INanoService (interfaces)
    services/      # JournalService (use cases)
  application/     # Thin React/DI layer
    container.ts   # Composition root — getContainer() / setContainer()
    hooks/         # useJournal, useNanoStatus (only place that touches container + React state)
  infrastructure/  # Adapters implementing ports
    adapters/      # LocalStorageJournalRepository, NanoAdapter
    persistence/   # keys, seed
  presentation/    # UI only
    App.tsx        # Shell + hash routing (DO NOT put logic here)
    components/    # NanoStatus.tsx
    apps/          # Day1Journal.tsx, future DayN*.tsx
```

**Non-negotiable:**
1. `domain/` MUST NOT import from `application/`, `infrastructure/`, `presentation/`, or `react`.
2. `presentation/` and `application/hooks/` may ONLY depend on `domain/` + `application/container.ts` (ports), never directly on `infrastructure/adapters/*` (use `getContainer()`).
3. Adapters implement ports; swap via `setContainer()` for tests. Never add inline `localStorage` / `window.LanguageModel` calls in `presentation/` or `domain/` — go through a port.
4. `vite.config.ts` owns alias config (`@/domain`, etc.). Don't hardcode relative imports beyond one level.

## Key Files (Don't spread knowledge)

| Concern | File |
|---|---|
| Entities / types | `src/domain/entities/JournalEntry.ts` (`Mood`, `JournalEntry`), `NanoTypes.ts` (global `Window.LanguageModel` augmentation), `AppConfig.ts` (`APPS` array) |
| Ports | `src/domain/ports/IJournalRepository.ts`, `INanoService.ts` |
| Use cases | `src/domain/services/JournalService.ts` — filtering, `computeStats()`, `createEntry()` (auto-summarize), `askMemory()` |
| DI | `src/application/container.ts` |
| Storage adapter | `src/infrastructure/adapters/LocalStorageJournalRepository.ts` + `persistence/keys.ts` (`STORAGE_KEYS`), `seed.ts` |
| AI adapter | `src/infrastructure/adapters/NanoAdapter.ts` — `checkStatus()`, `createSession()`, `prompt()`, `summarize()`, `askMemory()` (Nano + keyword fallback) |
| UI | `src/presentation/App.tsx`, `apps/Day1Journal.tsx`, `components/NanoStatus.tsx`, `src/index.css` |
| Deploy | `vercel.json`, `package.json` (`bun --bun vite` scripts) |

## Memory & Storage Rules

- Keys in `STORAGE_KEYS` — never hardcode string keys elsewhere.
- `saveEntries()` returns `StorageResult { ok, error? }`. **Never swallow a failed save** — UI must show visible error (check `useJournal.handleSave` / `Day1Journal` alert). This is enforced by browser delivery spec.
- `seedSampleData()` runs once (`nano-hub:seeded` flag) so first open has 2 samples. Don't reseed if entries exist.
- Export is JSON via `Blob` download — keep client-side.

## Gemini Nano Usage

- Only through `NanoAdapter` (port `INanoService`). Never call `window.LanguageModel` directly in UI.
- `checkStatus()` states: `available | downloadable | downloading | unavailable | unsupported | error | checking`. `available`/`downloadable` trigger `createSession()` / `activate()`.
- `askMemory()` always works: if Nano unavailable → `keywordSearch()` fallback so journal never dead-ends. Documented in `NanoAdapter.keywordSearch`.
- `createSession()` systemPrompt is in `NanoAdapter` — keep answers under 120 words, memory-aware, concise.
- When adding new AI features (planner, chat), add a method to `INanoService` port first, implement in `NanoAdapter`, add fallback in adapter if needed — never in domain.

Enabling locally: Chrome 127+ → `chrome://flags/#optimization-guide-on-device-model` → BypassPerfRequirement + Enable → restart → verify `chrome://on-device-internals/`.

## How to Add a New Daily App (Day 2+)

1. **Domain:** if needed, add entity / extend `AppConfig.APPS` with `status: 'live'` for today, keep others `soon`.
2. **Port (if new capability):** extend `INanoService` / `IJournalRepository` or create new port in `src/domain/ports/`.
3. **Infrastructure:** implement port in `src/infrastructure/adapters/` (reuse `NanoAdapter` / `LocalStorageJournalRepository`).
4. **Application:** wire in `container.ts`, add hook in `src/application/hooks/` (`useX.ts`) that calls `journalService` / `nanoService` via `getContainer()`.
5. **Presentation:** create `src/presentation/apps/DayN*.tsx`, export component, register in `presentation/App.tsx` hash switch (`#/dayN`) and top nav.
6. **Checks:** `bun run typecheck` + `bun run build` must pass. No direct `localStorage` / `window.*` in new UI.

Keep each day in its own file under `presentation/apps/`. Do not cram future days into Day1Journal.

## Coding Conventions

- TS strict — `noUnusedLocals`/`noUnusedParameters` are on. No `any` without justification; use specific types.
- Ports return `{ ok, error? }` or `AskResult { answer, fallback }` — never throw to UI (catch in adapter/hook and surface).
- CSS is plain CSS in `src/index.css` (no Tailwind). One global file, no per-component CSS modules.
- Path alias `@/domain/...` etc. — prefer over deep relative `../../`.
- No new dependencies without need. Bun-first: `bun add`, update `bun.lock`, keep `packageManager` field.
- Commit messages: `Day N: short imperative` or `fix:` / `refactor:`.

## Pre-Push Checklist (Self-verify)

- [ ] `bun run typecheck` green
- [ ] `bun run build` green (`dist/` regenerated)
- [ ] No `domain/` imports `infrastructure/`/`presentation/` (check with grep)
- [ ] Storage failure path still shows UI error (manual test: block storage in devtools)
- [ ] Nano fallback still answers asked memory when disabled
- [ ] `README.md` + this file updated if architecture changed
- [ ] `vercel.json` unchanged unless intentional

## Troubleshooting

- `EPERM listening 127.0.0.1` — sandbox/network restriction, not a code bug. Run locally: `bun run dev`.
- `bun install: unable to write to tempdir` — set `TMPDIR=/tmp bun install`.
- `__dirname` warning in `vite.config.ts` — already uses `import.meta.url` + `fileURLToPath`; don't revert to `__dirname`.
- Nano `unsupported` — instruct user to enable flags (see `NanoStatus` help details). Don't break journal when Nano missing.
