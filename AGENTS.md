# Nano Hub — Agent Instructions (do not repeat past mistakes)

Single source of truth for every agent working here. Read first, then follow. If you add or change behavior, update this file + `CLAUDE.md` in same commit.

## 1. Product — user perspective, never dev perspective

**Home (`#/`)** is ONE crisp card only. No feature lists, no tech jargon.

- Right: `◈` / `nano hub` (lowercase, 60px, bold) / one line `your private memory that quietly grows with you.` / big pill `explore apps` + tiny note underneath.
- Right: NO `On-device / Gemini Nano / Chrome`, NO `Bun/TS/Hexagonal/0 cloud`, NO `Day 1 of 7 shipped`, NO stats, NO benefit cards, NO `NanoStatus` card, NO footer links, NO meaning about apps.
- Copy is lowercase, plain, calm: `write a little each day…`, `clip anything. ask later.` — never `on-device AI workflows` on hub.

**Explore (`#/apps`)** — only reached via `explore apps` or `apps` nav. Shows `your apps` grid (7 cards). Today card says `TODAY` + `open →`, soon says `SOON` + `tap ⓘ to learn more`. Header is `your apps / start with today. more arrive slowly.` — nothing about build, deploy, or stack. Back is `← back`.

**App view (`#/day1`)** — completely standalone branded app. **No `nano hub` wordmark, no home/apps nav pills.** Only:
- Appbar is a **sticky back-office bar** (solid surface, bordered, never translucent — ghost-text bug): **CREATE pinned left and always visible on every tab** (`CreateButton`: `New note` / `New chat` / `New recording`, short `New` on phones), app title centered, gear + `i` at top-right (gear opens the settings **page** `#/settings`, `i` opens `AppHelp`). Back exits to hub from the rail (below).
- Title `clip anything. ask later.` + one-line sub (`save a link or a few lines…`)
- Tabs (`AppTabs`, local state only, no new routes): **vertical rail** (never horizontal), **expanded with labels by default on ≥880px screens** (icons-only on phones; the toggle persists per app in localStorage), sticky on desktop below the app bar, ↑/↓ keyboard nav with roving focus, active tab an ink pill (Whisper-Flow look, §3). The **← back button sits at the top of the rail** (not in the header). **`home` is always the first tab** — a minimal landing (title + one line + one primary CREATE action + count chips). NoteBook `home(ask)/add/notes/stats` (unified link+note box, starred filter), Chat `home/chat/chats/stats` (rename/delete any session, **no starter session** — first message creates it; every message editable/deletable), Summary `home/record/review/saved/stats` (saved recordings library — save/open/rename/delete). Every app has a `stats` tab (counts + bars, derived from existing data).
- The active tab's content only. No hub footer, no `day 01 • live • Gemini Nano on-device` tag, no `via Gemini Nano` labels in the UI chrome. No gamification (XP/levels/coins were tried and removed — user found it worst).
- Each future app (`Day N`) must follow same: hide hub header when `view === dayN`, show only its own app brand, and expose a single `←` that `onBack` to hub.

**Language:** Lowercase microcopy, 16px/14px, no shouts, no emoji as icons (allowed: `◈ ▣ ⌂ ◷ ◎`). Icons are single glyphs in `AppConfig.icon`, rendered via lucide in `AppIcon`.

## 2. Navigation — the button that looked broken

**Bug that burned us:** two `useEffect([view])` racing — first read stale `hash=""` on click and reset `view` to `home` before second could set `#/apps`, so Explore looked dead.

**Fix — never regress:**
- `src/application/router.ts` holds pure helpers only:
  ```ts
  resolveViewFromHash(hash): 'home'|'apps'|'settings'|'notebook'|'chat'|'summary'
  viewToHash(view): ''|'#/apps'|'#/settings'|'#/notebook'|'#/chat'|'#/summary'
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
src/presentation/  App.tsx (hash shell), components/AppHelp, components/Toast + toastStore.ts (global CRUD notifications), components/CreateButton, components/ThemeProvider + SettingsButton, SettingsPage.tsx (settings page), apps/DayN
```

- `domain/` imports nothing from other layers or `react`. `presentation/hooks` only via `getContainer()` ports.
- `NanoAdapter` is the only caller of `window.LanguageModel`/`Summarizer`. `useJournal` never touches `window`/`localStorage` directly. Chat browser APIs (density/handoff storage, clipboard, speech, print/download) go through container ports (`chatPrefs`/`clipboard`/`speechInput`/`chatShare`) and their `infrastructure/adapters` — never directly from `NanoChat`.
- `vercel.json` is the deploy script: `framework: vite`, `buildCommand: bun run build`, `installCommand: bun install`, `output: dist`, `git.deploymentEnabled` for `main` + `sravan1000/google-nano-browser-workflows` + `*`. Vercel auto-deploys on push — don't create CI scripts or GitHub Actions for deploy unless requested.
- Bun: `bun.lock` is tracked (fast `bun install --frozen-lockfile` on Vercel), `bun.lockb` ignored, `.env` ignored — never commit secrets. Scripts are `bun --bun vite` / `tsc --noEmit` / `bun test`.
- Alias `@/` → `src/` in `vite.config.ts` (using `import.meta.dirname` via `fileURLToPath`, not `__dirname`).
- **Model gate (test-before-select):** the settings page **Models** section lists the catalog (`domain/entities/Models.ts`: `gemini-nano`, `offline-basics` — add future models there). `ModelService.testAndSelect` probes via `IModelProbe` (implemented by `NanoAdapter`: a real `LanguageModel` availability + create + prompt sanity reply, or the real keyword engine over samples for offline) and persists via `IModelPreferences` → `LocalStorageModelPrefs` (`nano-hub:model:v1`) **only on pass** — a failed test selects nothing and keeps any previous selection. `App.tsx` gates notebook/chat/summary behind `ModelGate` ("first, choose your model") while no selection exists; hub/apps/settings stay open. Selecting `offline-basics` makes `NanoAdapter` skip the model paths (`prompt`/`summarize` refuse, `askMemory` matches directly) so callers land on their keyword/excerpt fallbacks. New settings sections are panels on `SettingsPage`, never new modals.
- **Design system (MUI, presentation-only):** all primitives are `@mui/material` components (Button, TextField, Checkbox, Select via TextField+MenuItem, Dialog, Alert toasts, Paper/Card/AppBar/BottomNavigation, IconButton, ButtonBase rail) — never hand-rolled button/input/dialog CSS again. `domain/` and `application/` never import MUI; `src/presentation/theme/appTheme.ts` is the theme plug point (`createAppTheme(mode)` → palette/shape/component overrides; hexes mirror the `--bg/--surface/--text` tokens in `index.css`, keep in sync). Two MUIv9 traps already burned once: sx `borderRadius: N` is multiplied by `shape.borderRadius` (16) — use px strings (`'24px'`); `aria-label` on `TextField` lands on the wrapper div — pass it via `slotProps={{ input: { 'aria-label': … } }}` (select fields: `slotProps.select`) or label-based lookups break. Remainder layout CSS (rows, panels, bubbles, rail, waveform) stays in index.css classes; migrated classes keep their classNames as inert hooks (e.g. `bo-save-btn`) so probes keep working.
- **Appearance (Whisper-Flow look + user theme):** the whole UI is floating pill chrome (hub bar, app bars, tab rail, composer, bottom nav) on warm paper / near-black ink tokens with one inverting ink accent (`--accent`/`--on-accent`) and one live signal color (`--live`, the Summary waveform). The user picks **light / dark / system** on the settings **page** (`SettingsPage.tsx`, route `#/settings` — a page, never a modal; gear in the hub bar and every app bar navigates there via `SettingsButton`/`onOpenSettings`); the choice persists via `IThemePreferences` → `LocalStorageTheme` (`nano-hub:theme:v1`), resolves in pure `domain/services/theme.ts`, and `ThemeProvider` stamps `data-theme="light|dark"` on `<html>` so hub + all apps switch at once. `index.html` carries a pre-paint boot script reading the same key (no flash). Component CSS keys dark variants off `[data-theme="dark"]` — never a new `@media (prefers-color-scheme: dark)` block (the one token fallback block in `index.css` is the no-boot-script safety net; an explicit user choice must beat the OS). Text on accent backgrounds is always `var(--on-accent)`, never hardcoded white.

## 4. Local Notebook LLM (Day 1) — what to keep

Rebranded from Memory Journal. UI is minimal, link-first, no mood chips / word counts / stats clutter.

- Fields per note: `title` (auto-generated on save — first line of the note, else the first link's site; no title field in the UI), `links: string[]` (https://…, every URL the user pastes — not just the first), `note` (content), `starred?`. One unified add box — paste a URL or a few lines; **every** URL auto-detects into `links` (`allUrlsInText`, deduped, in order) and each gets its own chip.
- `summarize` merges `links + content`; fallback when Nano service not running is slice (visible as plain summary, not error).
- `Create note` (`⌘S`, in the app-bar CREATE flow) → `StorageResult { ok, error? }` — on success a `created` toast (plus the inline flash), on failure `.alert.error` **and** an `error` toast, never silence (browser spec). `clear` empties inputs. `export` downloads `notebook-YYYY-MM-DD.json`.
- `Home` is the ask surface (Google-style: "what's on your mind?") — no saved list on home. `NanoAdapter.askMemory` builds `context` with `[links: …]` (comma-joined) per note, prompt says `Answer ONLY using these notes/links … "Not in your notebook"`; if Nano `unsupported/unavailable` or `service not running`, `keywordSearch` answers from notes/links (this is expected in headless CI).
- `notes (n)` list: search input filters `title+content+summary+links`, star toggle filters starred, `★` per row stars/un-stars (`useJournal().toggleStar` → `JournalService.updateEntry` → repo patch), `×` per row deletes, `clear all` confirm. Tap a row for the **detail view** (full note + every link as its own clickable line + summary, all editable via `useJournal().updateNote` — title, note text, and a hand-fixed summary save as-is, or `Save + new summary` re-summarizes; **links re-derive from the edited text** via `deriveEditedLinks`, so adding/removing a URL in the text updates `links[]`, while links that arrived separately (import/chat) survive a text-only edit). The multi-select bar also has `delete selected` (`JournalService.deleteMany`, confirm + the same undo window as clear-all). Jobs live on tabs now: `home` (ask) / `add` (unified box + ⌘S) / `notes` (saved + starred + export) / `stats` (`useJournal().stats`: total/words/days + links-vs-notes bars).
- `LocalStorageJournalRepository.loadEntries` migrates old saves (`link?: string`) into `links: string[]` on read — no destructive localStorage migration needed.
- Apps hand off to each other via `nano-hub:handoff:v1` (localStorage): Summary review → "Improve in Nano Chat" forwards the saved note into the chat box; Nano Chat assistant answers have "save as note" (auto-title, lands in the notebook). Summary record shows the **live transcript** while speaking.
- `ⓘ` at top-right uses `AppHelp` + `AppConfig` — `grep` that copy stays human (`today • made for you`, `quiet & private — stays on your device`) and never leaks code paths.

## 5. How to add Day 2+ (Bun-first)

1. Domain: add `AppConfig` entry + entity fields if needed (don't mutate Day 1 fields ad-hoc).
2. Ports first (`INanoService` / `IJournalRepository`) → adapters in `infrastructure/`.
3. Wire `container.ts` + hook in `application/hooks/`.
4. Presentation: `presentation/apps/DayN.tsx` with standalone appbar pattern (Section 1), MUI primitives only (Section 3); plug-play = `AppConfig` entry (hub card) + one `APP_COMPONENTS`/`VIEW_TO_APP` line in `App.tsx` + `resolveViewFromHash`/`viewToHash` route if new view. New model = `Models.ts` catalog entry + probe in `NanoAdapter` (Section 3 gate). New theme look = `presentation/theme/appTheme.ts` factory only.
5. Ship **full CRUD** for its collection (Section 7) — create/read/update/delete present in port, service, hook, and UI, delete always undoable — plus its row in the Section 7 table. A Day N app missing a verb is not done.
6. `bun run test && bun run typecheck && bun run build` green, then `git add` only named files, `git commit` (no gpg if `Operation not permitted` — temporarily `commit.gpgsign false`, restore after), `git push origin sravan1000/google-nano-browser-workflows`.

## 6. Verification — do it every change

- Don't rely on `curl 200` alone. Run headless Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome --headless --screenshot=.context/x.png https://nanohub-app.vercel.app/#/day1`) and **read the PNGs back** (`muse.read_file` — image attach). Check home, `#/apps`, `#/day1` render separately and look crisp at 1280×900.
- For notebook flows, run the puppeteer-core harness at `/tmp/verify-notebook2.mjs` (or similar) covering title/link/note → summarize → save/clear/⌘S → ask/search/export/delete → back/explore/open-card. Fallback `Unable to create text session … service not running` is not a bug.
- For CRUD changes, probe create → edit → delete → undo (and clear-all → undo) in **each** touched app through the real UI (`.context/tmp/verify-crud.mjs` against a preview build is the pattern; stub `window.LanguageModel` headless or chat sends take the offline-queue path and no thread is created). A service test alone never proves a UI verb exists. The probe must also assert the **visible toast per verb** (`.toast` text: created/updated/deleted/restored, delete toasts carry a working Undo) — `.context/tmp/verify-crud-toasts.mjs` is the reference probe (29/29 at ship time), and `bun run verify:e2e` (49/49) is the full regression.
- After renaming, search for stale strings: `grep -r "Memory Journal\|On-device\|Bun + TS\|NanoStatus\|on-device AI" src/presentation src/domain/entities/AppConfig.ts` — should be zero in user faces.
- For theme/settings/model changes, run `.context/tmp/verify-theme.mjs` against a preview build (35/35 at ship time): gear navigates to the settings **page** (no dialog), appearance applies + persists, explicit light beats a dark OS, system follows the OS, all three apps gate on "first, choose your model" until a model passes its test (offline probe + stubbed Gemini session), selection lifts the gate, Summary live waveform pulses — and read back light + dark screenshots (`.context/verify/settings-*.png`, `model-gate-dark.png`). `scripts/verify-e2e.mjs` seeds `nano-hub:model:v1=offline-basics` in its storage stub (the gate would otherwise block its CRUD flows on every reload).

## 7. CRUD consistency — every app, every collection

Every user-owned collection ships the same four verbs through the same layers (port → service → hook/component → UI). No app is exempt; a missing verb is a bug, not a simplification. This table is the contract — when you add a collection, add its row here in the same commit.

| Collection | Create | Read | Update | Delete |
|---|---|---|---|---|
| Notebook notes (`JournalEntry`) | `add` unified box (`⌘S`), import, save-as-note from chat/summary | `notes` list (search / starred / with-links / hidden, sort, inclusive date range) + detail view, `home` ask, export | detail edits title + note + summary (links re-derive from text); star; hide/show; bulk star/hide | row `×` / detail `Delete` (undo), bulk `delete selected` (confirm + undo), `clear all` (confirm + undo) |
| Chat sessions (`ChatSession`) | first send creates it (no starter session), `new chat` draft, duplicate | `chats` list (search, sort, inclusive date range) + open thread, `home` continue chip, export/print | rename; `clear active` empties the thread | `Delete` (confirm + undo), `clear all chats` (confirm + undo) |
| Chat messages (`ChatMessage`) | send (offline queue while Nano is unavailable) | thread view, stats | edit any user turn (resend from there) or assistant text in place; pin; regenerate last | per-bubble delete (undo restores at its original index) |
| Summary recordings (`SummaryRecording`) | `Stop & save` on record auto-saves the listen (`meeting recorded` toast + View action, then a fresh blank surface); `Save recording` from review for paste/upload; every save triggers the insights worker (`SummaryService.generateRecordingInsights`) filling summary + action items into the recording | `saved` list (search, sort, inclusive date range) + detail view with transcript/summary/action-items sub-tabs, stats count | detail edits transcript / summary / action items / title → `Save changes` (worker refills gaps); rename in the list; detail/list `Save to notes` forwards transcript+summary to the notebook; `Regenerate summary & action items` | row delete (undo), `clear all` (two-tap arm + undo) |

Rules:

- **CREATE is always visible (back-office rule):** every app's sticky app bar carries a labelled `CreateButton` (`New note` / `New chat` / `New recording`) on **every** tab — never bury create inside one tab or behind a collapsed rail. List page-heads and the `home` primary action repeat it. Clicking it lands on the create surface with every field visible and focus in the first field (notebook unified box; chat composer as a fresh draft; summary record surface with any prior draft kept one Undo away). The create form's submit button is itself labelled as a create (`Create note`, `Save recording`/`Update recording`).
- **Every verb announces itself:** outcomes surface as global toasts (`components/Toast.tsx` + pure `toastStore.ts`, mounted once in `App.tsx`, bottom-right, max 3 stacked) via `useToast().notify(kind, crudToastText(...))` — `created` / `updated` / `deleted` (with an **Undo** action) / `restored` / `error` / `info`. Tab-local flashes (`.saved-flash`, `recordingFlash`) may stay as inline context but are **never the only signal** — they hide on other tabs. Failed writes toast `error` **and** keep their inline alert with Retry. Toast Undo actions must invoke the **latest** handler through a ref (`applyClearAllUndoRef`, `undoActionsRef`, `undoRecordingRef` pattern): a toast fires after its render, so a captured closure reads pre-delete snapshots and silently no-ops.
- **Background first, save buttons only when dirty:** when a meeting ends — explicit Stop **or** the 5-minute silence auto-stop (`onSilenceStop` in the speech hook, same `saveCurrentListen` path) — the recording saves and the insights worker runs with no further clicks. While generation is pending the UI says so (`getting ready…` in the detail meta, list row, and empty summary/action tabs via `generatingIds`); completion announces `recording updated — summary & action items ready`. Detail editors (recording detail, notebook detail) track a saved baseline: **Save changes appears only when a field actually differs** (with an `unsaved changes` status), and worker refreshes never overwrite fields the user edited mid-generation.
- **Lists are back-office lists:** every collection list (notes, chats, recordings) supports text search, sort (newest/oldest/title), and an inclusive local-day date range (All / Today / Last 7 days / from–to) via the pure `domain/services/dateRange.ts` helpers — never a list you can only scroll. Rows expose labelled actions (Open / Save to notes / Rename / Delete), not icon-only mystery buttons.
- **Verbs line up by name:** ports `load*/get*/create*/update*/delete*/clearAll`, services and hooks expose the same verbs (`loadEntries/getEntry/createEntry/updateEntry/deleteEntry/deleteMany/clearAll`, `loadSessions/getSession/createSession/renameSession…` — session *rename* is its title update). Presentation never calls a repository directly; undo restores go through a service save path.
- **Writes report failure:** every write returns `{ ok, error }` (`StorageResult` family — `clearAll` included, never `void`). A failed write shows `.alert.error` and never a success flash; chat additionally keeps the optimistic change visible with Retry on quota. Storage failure is never swallowed and never dressed as success.
- **Every delete is undoable:** single delete and clear-all both snapshot first and offer an undo toast — notebook `restoreEntry`/`undoClearAll`, chat `undoDelete`/`undoDeleteMessage`/`undoClearAllChats`, summary `undoDeleteRecording`/`undoClearAllRecordings`. Bulk deletes (notebook multi-select) share the clear-all undo window.
- **Update means every user field:** notebook detail edits title + note + summary (`saveEdit`); chat edits *any* message, not just the last (per-bubble edit — user turns resend-from-here, assistant turns save in place); summary edits transcript + summary + title + template + lang and renames from the list.
- **Drafts are the documented exception:** the notebook half-written draft, the summary working draft, and the chat offline queue are single working slots, not collections — they autosave/clear but get no list/detail UI. (The queue clears all-or-nothing; that is its delete.) The selected model is the same shape: one slot (`IModelPreferences`), written only by a passing probe (`ModelService.testAndSelect`) — no list/detail CRUD.
- **Pin it:** service-level `bun test` covers each verb (target-only writes, unknown-id, storage-failure) and a browser probe exercises create → edit → delete → undo through the UI before the verb counts as shipped (§6).

If you break any rule above, you’ve recreated a mistake this file was written to prevent.
