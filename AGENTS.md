# Nano Hub — Agent Instructions (do not repeat past mistakes)

Single source of truth for every agent working here. Read first, then follow. If you add or change behavior, update this file + `CLAUDE.md` in same commit.

## 1. Product — user perspective, never dev perspective

**Home (`#/`)** is ONE crisp card only. No feature lists, no tech jargon.

- Right: `◈` / `nano hub` (lowercase, 60px, bold) / one line `your private memory that quietly grows with you.` / big pill `explore apps` + tiny note underneath.
- Right: NO `On-device / Gemini Nano / Chrome`, NO `Bun/TS/Hexagonal/0 cloud`, NO `Day 1 of 7 shipped`, NO stats, NO benefit cards, NO `NanoStatus` card, NO footer links, NO meaning about apps.
- Copy is lowercase, plain, calm: `write a little each day…`, `clip anything. ask later.` — never `on-device AI workflows` on hub.

**Explore (`#/apps`)** — only reached via `explore apps` or `apps` nav. Shows `your apps` grid (7 cards). Today card says `TODAY` + `open →`, soon says `SOON` + `tap ⓘ to learn more`. Header is `your apps / start with today. more arrive slowly.` — nothing about build, deploy, or stack. Back is `← back`.

**App view (`#/day1`)** — completely standalone branded app. **No `nano hub` wordmark, no home/apps nav pills.** Only:
- Appbar: `← | ▣ Local Notebook LLM | i` (back exits to hub, `i` at top-right opens `AppHelp` modal) — sticky at the real top with a solid bg, never translucent (ghost-text bug).
- Title `clip anything. ask later.` + one-line sub (`save a link or a few lines…`)
- Player card (game HUD): `lvl N` badge + XP bar + day streak + today's quest chip. Apps only — never on hub.
- Tabs (`AppTabs`, local state only, no new routes): one job per screen. NoteBook `add/notes/ask/stats`, Chat `chat/chats/stats`, Planner `today/add/ideas/stats`, Agent `goal/runs/stats`, Summary `record/review/stats`. Every app has a `stats` tab (counts + bars, derived from existing data).
- The active tab's content only. No hub footer, no `day 01 • live • Gemini Nano on-device` tag, no `via Gemini Nano` labels in the UI chrome.
- Each future app (`Day N`) must follow same: hide hub header when `view === dayN`, show only its own app brand, and expose a single `←` that `onBack` to hub.

**Language:** Lowercase microcopy, 16px/14px, no shouts, no emoji as icons (allowed: `◈ ▣ ⌂ ◷ ◎`). Icons are single glyphs in `AppConfig.icon`, rendered via lucide in `AppIcon`.

**Gamification (game look, NOT coins):** XP + levels + quests + streaks + achievements as UI language. No currency, no shop, no rewards economy. XP: save/task-done +10, chat +5, agent run/summary save +15. Daily quests (one per app), 3-day streak milestone, one-time achievements. Core lives in `domain/entities/Gamification.ts` (pure) → `IGamificationRepository` → `LocalStorageGamificationRepository` → `useGamification` hook (award → toast via `RewardToast`). Hub never shows XP/stats.

## 2. Navigation — the button that looked broken

**Bug that burned us:** two `useEffect([view])` racing — first read stale `hash=""` on click and reset `view` to `home` before second could set `#/apps`, so Explore looked dead.

**Fix — never regress:**
- `src/application/router.ts` holds pure helpers only:
  ```ts
  resolveViewFromHash(hash): 'home'|'apps'|'day1'
  viewToHash(view): ''|'#/apps'|'#/day1'
  ```
- `App.tsx` must:
  - Init `useState(() => resolveViewFromHash(location.hash))`
  - Have exactly ONE `hashchange` listener that `setView(resolveViewFromHash(location.hash))`
  - Actions (`goHome/goExplore/openDay1`) are `useCallback` that do **both** `setView(view)` **and** `location.hash = viewToHash(view)` (or `history.pushState` for home) synchronously. Never put `view` in the `hashchange` effect deps, never have a second effect that restyles from `view` to `hash`.
- Test: `src/application/__tests__/router.test.ts` — `bun test` must stay green, covers `home / #/apps (Explore target) / #/day1 / unknown → home / round-trip`.

**CSS pitfall:** `page-enter { animation: fadeIn }` from `opacity:0` makes headless screenshots look ghosted. Use `opacity:1` plain. No entrance fades.

## 3. Architecture — Hexagonal + TS + Bun + Vercel

```
src/domain/       pure TS — entities (JournalEntry+link, AppConfig), ports, services
src/application/  DI + hooks + router.ts (useJournal, useNanoStatus)
src/infrastructure/adapters/ LocalStorageJournalRepository + NanoAdapter (only place for localStorage / window.LanguageModel)
src/presentation/  App.tsx (hash shell), components/AppHelp, apps/DayN
```

- `domain/` imports nothing from other layers or `react`. `presentation/hooks` only via `getContainer()` ports.
- `NanoAdapter` is the only caller of `window.LanguageModel`/`Summarizer`. `useJournal` never touches `window`/`localStorage` directly.
- `vercel.json` is the deploy script: `framework: vite`, `buildCommand: bun run build`, `installCommand: bun install`, `output: dist`, `git.deploymentEnabled` for `main` + `sravan1000/google-nano-browser-workflows` + `*`. Vercel auto-deploys on push — don't create CI scripts or GitHub Actions for deploy unless requested.
- Bun: `bun.lock` is tracked (fast `bun install --frozen-lockfile` on Vercel), `bun.lockb` ignored, `.env` ignored — never commit secrets. Scripts are `bun --bun vite` / `tsc --noEmit` / `bun test`.
- Alias `@/` → `src/` in `vite.config.ts` (using `import.meta.dirname` via `fileURLToPath`, not `__dirname`).

## 4. Local Notebook LLM (Day 1) — what to keep

Rebranded from Memory Journal. UI is minimal, link-first, no mood chips / word counts / stats clutter.

- Fields per note: `title?`, `link?` (https://…), `note` (content). Either link or text works. `link` is stored on the entry and shown as clickable hostname in the list.
- `summarize` merges `link + content`; fallback when Nano service not running is slice (visible as plain summary, not error).
- `save note` (`⌘S`) → `StorageResult { ok, error? }` — on failure show `.alert.error` visibly, never silence (browser spec). `clear` empties inputs. `export` downloads `notebook-YYYY-MM-DD.json`.
- `ask your notebook` + `ask Nano` — `NanoAdapter.askMemory` builds `context` with `[link: …]` per note, prompt says `Answer ONLY using these notes/links … "Not in your notebook"`; if Nano `unsupported/unavailable` or `service not running`, `keywordSearch` answers from notes/links (this is expected in headless CI).
- `notes (n)` list: search input filters `title+content+summary+link`, `×` per row deletes, `clear all` confirm. Jobs live on tabs now: `add` (form + ⌘S) / `notes` (list + export) / `ask` / `stats` (`useJournal().stats`: total/words/days + links-vs-notes bars).
- Save earns +10 xp (`q-note` quest, `first-note`/`ten-notes` achievements) via `useGamification().award` when `entries.length` grows.
- `ⓘ` at top-right uses `AppHelp` + `AppConfig` — `grep` that copy stays human (`today • made for you`, `quiet & private — stays on your device`) and never leaks code paths.

## 5. How to add Day 2+ (Bun-first)

1. Domain: add `AppConfig` entry + entity fields if needed (don't mutate Day 1 fields ad-hoc).
2. Ports first (`INanoService` / `IJournalRepository`) → adapters in `infrastructure/`.
3. Wire `container.ts` + hook in `application/hooks/`.
4. Presentation: `presentation/apps/DayN.tsx` with standalone appbar pattern (Section 1), register in `App.tsx` hash switch + `resolveViewFromHash`/`viewToHash` if new route.
5. `bun run test && bun run typecheck && bun run build` green, then `git add` only named files, `git commit` (no gpg if `Operation not permitted` — temporarily `commit.gpgsign false`, restore after), `git push origin sravan1000/google-nano-browser-workflows`.

## 6. Verification — do it every change

- Don't rely on `curl 200` alone. Run headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless --screenshot=.context/x.png https://tel-aviv-phi.vercel.app/#/day1`) and **read the PNGs back** (`muse.read_file` — image attach). Check home, `#/apps`, `#/day1` render separately and look crisp at 1280×900.
- For notebook flows, run the puppeteer-core harness at `/tmp/verify-notebook2.mjs` (or similar) covering title/link/note → summarize → save/clear/⌘S → ask/search/export/delete → back/explore/open-card. Fallback `Unable to create text session … service not running` is not a bug.
- After renaming, search for stale strings: `grep -r "Memory Journal\|On-device\|Bun + TS\|NanoStatus\|on-device AI" src/presentation src/domain/entities/AppConfig.ts` — should be zero in user faces.

If you break any rule above, you’ve recreated a mistake this file was written to prevent.
