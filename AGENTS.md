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
- Tabs (`AppTabs`, local state only, no new routes): **vertical rail** (never horizontal), **collapsed to icons by default** (expanding persists per app in localStorage), sticky on desktop, ↑/↓ keyboard nav with roving focus. The **← back button sits at the top of the rail** (not in the header). **`home` is always the first tab** — a minimal landing (title + one line + one primary action). The app header is title + info only, borderless and integrated into the app surface. NoteBook `home(ask)/add/notes/stats` (unified link+note box, starred filter), Chat `home/chat/chats/stats` (rename/delete any session, **no starter session** — first message creates it), Summary `home/record/review/stats`. Every app has a `stats` tab (counts + bars, derived from existing data).
- The active tab's content only. No hub footer, no `day 01 • live • Gemini Nano on-device` tag, no `via Gemini Nano` labels in the UI chrome. No gamification (XP/levels/coins were tried and removed — user found it worst).
- Each future app (`Day N`) must follow same: hide hub header when `view === dayN`, show only its own app brand, and expose a single `←` that `onBack` to hub.

**Language:** Lowercase microcopy, 16px/14px, no shouts, no emoji as icons (allowed: `◈ ▣ ⌂ ◷ ◎`). Icons are single glyphs in `AppConfig.icon`, rendered via lucide in `AppIcon`.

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
src/domain/       pure TS — entities (JournalEntry+links[], AppConfig), ports, services
src/application/  DI + hooks + router.ts (useJournal, useNanoStatus)
src/infrastructure/adapters/ LocalStorageJournalRepository + NanoAdapter (only place for localStorage / window.LanguageModel)
src/presentation/  App.tsx (hash shell), components/AppHelp, apps/DayN
```

- `domain/` imports nothing from other layers or `react`. `presentation/hooks` only via `getContainer()` ports.
- `NanoAdapter` is the only caller of `window.LanguageModel`/`Summarizer`. `useJournal` never touches `window`/`localStorage` directly. Chat browser APIs (density/handoff storage, clipboard, speech, print/download) go through container ports (`chatPrefs`/`clipboard`/`speechInput`/`chatShare`) and their `infrastructure/adapters` — never directly from `NanoChat`.
- `vercel.json` is the deploy script: `framework: vite`, `buildCommand: bun run build`, `installCommand: bun install`, `output: dist`, `git.deploymentEnabled` for `main` + `sravan1000/google-nano-browser-workflows` + `*`. Vercel auto-deploys on push — don't create CI scripts or GitHub Actions for deploy unless requested.
- Bun: `bun.lock` is tracked (fast `bun install --frozen-lockfile` on Vercel), `bun.lockb` ignored, `.env` ignored — never commit secrets. Scripts are `bun --bun vite` / `tsc --noEmit` / `bun test`.
- Alias `@/` → `src/` in `vite.config.ts` (using `import.meta.dirname` via `fileURLToPath`, not `__dirname`).

## 4. Local Notebook LLM (Day 1) — what to keep

Rebranded from Memory Journal. UI is minimal, link-first, no mood chips / word counts / stats clutter.

- Fields per note: `title` (auto-generated on save — first line of the note, else the first link's site; no title field in the UI), `links: string[]` (https://…, every URL the user pastes — not just the first), `note` (content), `starred?`. One unified add box — paste a URL or a few lines; **every** URL auto-detects into `links` (`allUrlsInText`, deduped, in order) and each gets its own chip.
- `summarize` merges `links + content`; fallback when Nano service not running is slice (visible as plain summary, not error).
- `save note` (`⌘S`) → `StorageResult { ok, error? }` — on failure show `.alert.error` visibly, never silence (browser spec). `clear` empties inputs. `export` downloads `notebook-YYYY-MM-DD.json`.
- `Home` is the ask surface (Google-style: "what's on your mind?") — no saved list on home. `NanoAdapter.askMemory` builds `context` with `[links: …]` (comma-joined) per note, prompt says `Answer ONLY using these notes/links … "Not in your notebook"`; if Nano `unsupported/unavailable` or `service not running`, `keywordSearch` answers from notes/links (this is expected in headless CI).
- `notes (n)` list: search input filters `title+content+summary+links`, star toggle filters starred, `★` per row stars/un-stars (`useJournal().toggleStar` → `JournalService.updateEntry` → repo patch), `×` per row deletes, `clear all` confirm. Tap a row for the **detail view** (full note + every link as its own clickable line + summary, editable via `useJournal().updateNote`, save with optional fresh summary). Jobs live on tabs now: `home` (ask) / `add` (unified box + ⌘S) / `notes` (saved + starred + export) / `stats` (`useJournal().stats`: total/words/days + links-vs-notes bars).
- `LocalStorageJournalRepository.loadEntries` migrates old saves (`link?: string`) into `links: string[]` on read — no destructive localStorage migration needed.
- Apps hand off to each other via `nano-hub:handoff:v1` (localStorage): Summary review → "Improve in Nano Chat" forwards the saved note into the chat box; Nano Chat assistant answers have "save as note" (auto-title, lands in the notebook). Summary record shows the **live transcript** while speaking.
- `ⓘ` at top-right uses `AppHelp` + `AppConfig` — `grep` that copy stays human (`today • made for you`, `quiet & private — stays on your device`) and never leaks code paths.

## 5. How to add Day 2+ (Bun-first)

1. Domain: add `AppConfig` entry + entity fields if needed (don't mutate Day 1 fields ad-hoc).
2. Ports first (`INanoService` / `IJournalRepository`) → adapters in `infrastructure/`.
3. Wire `container.ts` + hook in `application/hooks/`.
4. Presentation: `presentation/apps/DayN.tsx` with standalone appbar pattern (Section 1), register in `App.tsx` hash switch + `resolveViewFromHash`/`viewToHash` if new route.
5. `bun run test && bun run typecheck && bun run build` green, then `git add` only named files, `git commit` (no gpg if `Operation not permitted` — temporarily `commit.gpgsign false`, restore after), `git push origin sravan1000/google-nano-browser-workflows`.

## 6. Verification — do it every change

- Don't rely on `curl 200` alone. Run headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless --screenshot=.context/x.png https://nanohub-app.vercel.app/#/day1`) and **read the PNGs back** (`muse.read_file` — image attach). Check home, `#/apps`, `#/day1` render separately and look crisp at 1280×900.
- For notebook flows, run the puppeteer-core harness at `/tmp/verify-notebook2.mjs` (or similar) covering title/link/note → summarize → save/clear/⌘S → ask/search/export/delete → back/explore/open-card. Fallback `Unable to create text session … service not running` is not a bug.
- After renaming, search for stale strings: `grep -r "Memory Journal\|On-device\|Bun + TS\|NanoStatus\|on-device AI" src/presentation src/domain/entities/AppConfig.ts` — should be zero in user faces.

If you break any rule above, you’ve recreated a mistake this file was written to prevent.
