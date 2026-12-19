# nano hub — CLAUDE.md
> Read `AGENTS.md` first. This file is the short Claude mirror — both must be updated together.

Private local hub with four apps live (NoteBook, Chat, Summary, Export). If you add or change behavior, keep the hexagonal boundaries and docs in sync.

## Skills (single home: .agents/skills/)

All project skills live in `.agents/skills/<name>/SKILL.md` (never `.claude/skills/`) so any agent harness discovers them; full trigger lists in AGENTS.md → Skills. Currently: **critique** (audit/question the hub + apps; findings to `AUTONOMOUS_PRODUCT_EVOLUTION/CRITIQUE.md`) and **product-evolution** (drain/generate the `AUTONOMOUS_PRODUCT_EVOLUTION/` improvement backlog, one task per commit). New skill = folder there + bullet in both files.

## How to Run

```bash
bun install
bun run dev          # http://127.0.0.1:5173/
bun run typecheck    # tsc --noEmit
bun run build        # vite build → dist/
bun test             # 554 unit/service/component tests, must stay green
```

Entry: `index.html` → `src/main.tsx` (registers `public/sw.js` in prod) → `src/presentation/App.tsx` (hash router: `#/` home, `#/apps` explore, `#/notebook`, `#/chat`, `#/summary`, `#/export`, `#/reports`, `#/settings`; legacy `#/day1`, `#/day2`, `#/video` redirect).

## Hexagonal — Hard Rules

```
src/domain/          pure TS — entities, ports, services
src/application/     container.ts + hooks + router.ts
src/infrastructure/  adapters (LocalStorage*, NanoAdapter, Browser*) + persistence
src/presentation/    App.tsx, ReportsPage.tsx, SettingsPage.tsx, components/, apps/{NoteBook,NanoChat,NanoSummary,NanoExport}.tsx
```

1. `domain/` never imports `application/`, `infrastructure/`, `presentation/`, or `react`.
2. Adapters implement ports. Never put `localStorage` / `window.LanguageModel` outside adapters. UI gets data via `getContainer()` hooks. Chat browser APIs (density/handoff, clipboard, speech, print/download) sit behind `chatPrefs`/`clipboard`/`speechInput`/`chatShare`/`linkHealth` ports — `NanoChat` never calls them directly. Cross-tab `storage` sync uses `application/hooks/useStorageSync.ts`.
3. `vite.config.ts` owns `@/` aliases (uses `fileURLToPath`, not `__dirname`).
4. Each app = separate file under `presentation/apps/`. Don't cram.
5. Design system is MUI (`@mui/material`) in `presentation/` only — never hand-roll button/input/dialog CSS. Theme plug point: `presentation/theme/appTheme.ts` (`THEME_TOKENS` + `createAppTheme`); sx `borderRadius` numbers are ×16 (use px strings); TextField `aria-label` goes via `slotProps.input`, not the wrapper.

Key files: `domain/entities/AppConfig.ts` (APPS + i copy), `JournalEntry.ts` (now has `links: string[]`, `allUrlsInText`), `NanoAdapter.ts` (link-aware context + fallback; Chrome-shape-tolerant session create/stream reading), `LocalStorageJournalRepository.ts` (forces `StorageResult`, migrates old single-`link` saves to `links`), `application/router.ts` (pure hash helpers), `presentation/components/Toast.tsx` + `toastStore.ts` + `CreateButton.tsx` (back-office CREATE + per-verb toasts), `presentation/components/ThemeProvider.tsx` + `presentation/SettingsPage.tsx` (settings page: appearance + models) + `domain/services/ModelService.ts`.

## Product — User Perspective Only

- Home is an editorial hero only (Studio v2): mono kicker, Fraunces headline `your private memory that quietly grows with you.`, `explore apps` + `open notebook`, then the quiet `hub-foot` line. No app index on home — Explore is the single directory (the old home preview duplicated it exactly). No dev jargon, no stats, no benefit cards, no `NanoStatus` on hub.
- Explore (`#/apps`) is `your apps` — the numbered index rows full-page, header `your apps / start with today. more arrive slowly.` (global nav home is the hub return — no duplicate `← back`).
- App view (`#/notebook`, `#/chat`, `#/summary`, `#/export`) is standalone back-office under the persistent global navigation (single `GlobalNavItems` renderer + `SettingsButton`: wordmark + home + apps + notebook/chat/summary/export/reports items with the current app lit + optional install app; position configurable in settings → appearance → navigation bar: left / right sidebar / bottom bar; on phones ≤719px left/right sidebars open as a slide-out `Drawer` on that side from a thumb-corner button, while bottom bar shows 4 core links + `more` bottom sheet with every page; scroll auto-hides, chevron collapses on desktop). **No in-app top bar** — the app's own navbar is the `AppTabs` rail immediately after the global nav: title, the one full-width **CREATE** (`New note`/`New chat`/`New recording`/`Export notes`) always visible, tabs, Info-icon foot only (CRIT-074: rail ← back removed — it duplicated the nav home button; CRIT-084/085: rail metrics = hub-sidebar metrics, help is an Info icon); gear lives only in the global nav. Same pattern for every future day.
- **Appearance — Studio v2, user-chosen theme, MUI design system:** warm-stone ground with white surfaces and warm ink, system serif (`--serif`, zero external font requests — CRIT-031) display + platform sans UI, ink accent that inverts per theme, vermillion `--live` waveform in Summary. `public/sw.js` caches the shell for offline reloads (CRIT-043; `nano-hub-shell-v6`, `updateViaCache: 'none'`). PWA installable via `public/manifest.webmanifest`, brand icons in `public/icons/`, and `useInstallPrompt` (Settings → appearance → install as an app + nav drawer/sidebar when promptable). The global nav is a flat sidebar/bottom bar; each app's rail sits right after it in the same flat language (no card, no second top bar); explore apps are numbered index rows (home has no app preview). Primitives are `@mui/material` (Button, TextField, Dialog, Alert toasts, BottomNavigation, Paper) themed by `presentation/theme/appTheme.ts` (`THEME_TOKENS` verified in sync with `index.css` by `contrast.test.ts` — CRIT-054). The gear in the global nav opens the settings **page** (`#/settings`, never a modal): **light / dark / system** (first run defaults to dark), persisted via `IThemePreferences`→`LocalStorageTheme` (`nano-hub:theme:v1`), resolved in pure `domain/services/theme.ts`, applied by `ThemeProvider` stamping `data-theme` on `<html>` (plus the pre-paint boot script in `index.html`). Dark CSS keys off `[data-theme="dark"]`, never new `prefers-color-scheme` blocks; text on accents is `var(--on-accent)`.
- **Models + gate:** settings page **model** section lists `domain/entities/Models.ts` (`gemini-nano`, `edge-phi`, `firefox-ai`, `smollm2-360m`, `qwen2.5-0.5b`, `qwen2.5-1.5b`, `offline-basics`). `ModelService.testAndSelect` probes (`IModelProbe` on `NanoAdapter`: real LanguageModel session sanity / qwen via lazy `@huggingface/transformers` — first probe downloads the weights, progress via probe `onProgress`, never preselected / real keyword engine) and persists (`nano-hub:model:v1`) **only on pass**; the selected tile's button is a disabled marker, never a re-test trigger. Until a model is selected, notebook/chat/summary/export show `ModelGate` ("first, choose your model", offering inline `use offline basics` test + `choose in settings` — CRIT-008/097). Offline-basics selection forces keyword/excerpt fallbacks in `NanoAdapter`. New settings = new panels on `SettingsPage`.
- **Storage ceiling (decided, CRIT-006):** collections stay single-blob `localStorage` keys — the settings **storage** tab meters per-app sizes vs the ~5 MB quota (`IStorageUsage` → `LocalStorageUsage`), the chat backup is uncapped (best-effort) and never blocks the primary save — no character caps anywhere in the app, and quota failures surface plainly via `userFacingError`. No per-entity keys unless the meter shows real quota pain.
- Every app: `AppTabs` rail after the global nav (icon-only ≤1020px, one sticky horizontal row ≤760px with full-width content), no per-app `home` tab (CRIT-075: notebook opens on `add` with `notes` tab only, chat on `thread`, summary on `record`; counts on the common `#/reports` page, CREATE not repeated — the rail carries the one button), one job per tab. Lists share one table shape: title head (no duplicate CREATE), one `bo-listbar` (search + dropdown all/today/yesterday/last week/custom dates + filter toggles + `export` button last; notebook's opens scope-labelled options — ticked notes show only `selected (n)` JSON/markdown (all-notes options hide); unticked shows all notes JSON/markdown, starred), sortable column headers (`SortTh`), quiet footer actions, one panel width (`bo-panel` 760px). Export is the kanban exception: a four-column board (scripting/approval/generation/ready) with search + format filter instead of the table shape, cards moving by drag or arrows. Button rule everywhere: text buttons except the one contained primary per panel and the rail Create. No gamification.
- Tabs: NoteBook `notes` tab only (CRIT-089/090/096: ask retired to Chat — the single ask surface, detail hands off there; add tab retired — rail Create is the create entry and a successful Create note lands on the notes list (created toast, new note on top); unified link+note box, every URL auto-detects, starred filter, footer `clear all sources` behind confirm Dialog), Chat `thread/chats` (multi-session, rename/delete any session, every message editable/deletable), Summary `record/review/saved` (record surface: chapter index over the live transcript via `segmentTranscript` — sentence-packed ~700-char segments titled by first sentence, chip tap selects the range, FEAT-029; opening with a restored draft lands on record (UX-033), saved recordings: save/open/rename/delete). One common reports page `#/reports` (app filter dropdown, load-failure honesty) replaces the per-app stats tabs (CRIT-076/100/101).

## Navigation — Never Regress

Bug: two `useEffect([view])` racing and killing Explore clicks.

Fix: single source in `router.ts`, single `hashchange` listener, actions do `setView` + `location.hash` atomically. `router.test.ts` proves `#/apps` maps to Explore and unknown hashes fail closed to `home`. No `page-enter fadeIn opacity:0` in CSS.

## CRUD — Consistent in Every App

Full contract: `AGENTS.md` §7. Short version — every user-owned collection ships create/read/update/delete at port, service, hook, and UI layers, with the same verb names; every write returns `{ ok, error }` (a failure shows `.alert.error`, never a fake success); every delete (single, bulk, clear-all) snapshots first and offers undo.

**Back-office visibility (never regress):** the app-bar CREATE button is visible on every tab and lands on the fully-visible create form; **every verb announces itself with a global toast** (`src/presentation/components/Toast.tsx` + `toastStore.ts`, `useToast().notify` + `crudToastText`) — created/updated/deleted(+Undo)/restored/error/info. Tab-local flashes are context only, never the sole signal. Identical error/info toasts collapse into the showing one (Undo toasts never dedupe). Toast Undo must call the latest handler via ref, not a stale closure.

- Notebook notes: `add`/`import`/cross-app save → `notes` list + detail → detail edits title/note/summary (links re-derive from edited text; previous-version snapshots with Restore — FEAT-032) → row/detail delete, bulk `delete selected`, `clear all` (all undoable).
- Chat sessions + messages: first send creates the session → `chats` list + thread → per-bubble copy / copy as markdown (speaker role kept — FEAT-034), rename, any-message edit (user = resend from there, assistant = in place), pin/regenerate → session delete, per-message delete, `clear all chats` (confirm + undo everywhere).
- Summary recordings: `Stop & save` on record auto-saves the listen (`meeting recorded` toast + View, fresh blank surface); Pause/Resume mid-listen keeps the recognizer + accumulator (UX-030) — the 5-minute silence auto-stop saves identically in the background, and a `Save meeting` button rescues tab-switch stops; while the worker runs the UI shows `getting ready…`, and detail `Save changes` appears only when edits are actually dirty; every save triggers `generateRecordingInsights` filling summary + action items into the recording (offline keyword fallback; insights model calls bounded via `sampleBatches`/`headTailWindow` — sampled batches, windowed title prompt, Qwen generation timeout/token caps in `NanoAdapter` — so huge transcripts settle instead of fanning out to ~50 sequential calls; action extraction via `prompt()`, never `summarize()`). `label speakers` on the record surface bakes You/Other turn labels (editable names; line turns, question breaks in flowing text, existing labels renamed by appearance order) into the transcript (FEAT-032). `Save recording` in review covers paste/upload → `saved` list (search, sort, date range) → detail stacked fields (transcript/summary/action items, all editable, `Save to notes`, `Open in NoteBook` deep-links the entry (UX-035), regenerate) → rename → export (detail: full transcript `.txt` + summary-led Markdown downloads — FEAT-031; `Export all` JSON) → delete, `clear all` (Dialog confirm + undo).
- Exports: kanban board (`board` tab; columns scripting → approval → generation → ready; cards carry video/ppt/podcast tags and move by drag or arrows — backward always, forward one guarded step in `canMoveTo`). Wizard (`Export notes` rail Create) picks saved notebook notes → format (video/ppt/podcast) → details (video: landscape/youtube/reel/post × 720p/1080p/4k × look/captions; ppt: theme + speaker notes; podcast: speaking pace) → review; `create export` saves the card in scripting, then `VideoService.runScripting` runs in the background — Nano weaves the notes (their own words, never summaries) into a short story (title/logline/chapters; offline/failed → fallback story from note openings, thoughts woven in as their own chapter), then writes scenes/slides/segments from that story — and lands the card in approval (`awaiting-approval`). There the user reviews the story + script, adds thoughts (`update script with my thoughts` — thoughts persist on the card and ride every rewrite), or accepts (`accept script & generate` → `VideoService.generateExport`): video renders via `BrowserHyperFramesRenderer` (composition `data-composition-id`/`data-width`/`data-height`, per-scene `data-start`/`data-duration`, recorded in-browser), ppt builds a real .pptx (`domain/entities/Pptx.ts` stored-zip OOXML, speaker notes optional), podcast packages episode script + timed .srt and plays via device voice (no recorded audio — the UI says so); stage+progress persist at each step, toasting per transition, resuming on open. Detail shows story + script + per-kind preview, renames (dirty-only `Save changes`), downloads per kind (video MP4/WebM/MOV/MKV/AVI dropdown with unencodable containers disabled; `download pptx`; podcast script/subtitles; all anchors DOM-attached before click — GLOBAL-039), `make again` back to scripting; card delete/`clear all exports` undoable. Pre-rename video saves normalize into video cards on load (storage key stays `nano-hub:video:v1`); `#/video` aliases `#/export`.
- Drafts (notebook draft, chat offline queue) are working slots, not collections — the documented exception. Summary working drafts are a small list (FEAT-030, cap 4, `nano-hub:summary:drafts:v1`): newest restores into the record editor, older park with Restore/Discard (undoable); new listen/recording/restore parks current text first; autosave flushes on tab-hide/pagehide too (PERF-030) and quota failures show a banner.

## Notebook (Day 1) — Local Notebook LLM

- `clip` card: `title? / links: https://… (any number, auto-detected) / note` — either works, `summarize` merges all links + note.
- `save note` / `⌘S` shows `.alert.error` on storage failure (never swallow), `clear` empties, `export` downloads `notebook-*.json`.
- `ask your notebook` → `ask Nano` — Nano prompt is `Answer ONLY using these notes/links … "Not in your notebook"` with `[links: …]` context (every link, comma-joined). Fallback keyword search when Nano `unsupported/service not running` is expected.
- `notes` list: searchable, sortable, inclusive date-range filter, clickable hostname per link, per-row `×`, bulk `delete selected`, `clear all` (undoable). Chats list carries the same sort + date-range controls. Detail view edits title + note + summary by hand; links re-derive from the edited text on save. `ⓘ` opens `AppHelp` modal from `AppConfig`.

## Deploy — Vercel Auto on Push

- `vercel.json`: `vite`, `bun run build` → `dist`, `bun install`. `git.deploymentEnabled` covers `main` + `*`. GitHub Actions (`.github/workflows/ci.yml`, `codeql.yml`) run checks only; Vercel deploys on push. Connected repo `sravan1000/nanohub`, prod URL `https://nanohub-app.vercel.app`.
- `bun.lock` is tracked, `.env` ignored, never commit secrets. `packageManager: bun@1.3.9`.

## Pre-push

- [ ] `bun test && bun run typecheck && bun run build` green
- [ ] `grep -r "Memory Journal\|On-device\|Bun + TS\|NanoStatus" src/presentation src/domain/entities/AppConfig.ts` empty for user copy
- [ ] No `domain/` imports `infrastructure/`/`presentation/`
- [ ] CRUD verbs present for any touched collection (create/read/update/delete + undo), CREATE visible in the app rail, and create→edit→delete→undo **plus the toast per verb** probed through the UI (`.context/tmp/verify-crud-toasts.mjs`)
- [ ] Headless Chrome screenshots (`.context/*.png`) read back and crisp; for appearance/settings/model changes also `.context/tmp/verify-theme.mjs` (settings page + gate + test-before-select + both themes)
- [ ] `AGENTS.md` + this file updated in same commit

Full rules, pitfalls, and checklists: see `AGENTS.md`.
