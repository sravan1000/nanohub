# Nano Hub — Autonomous Product Evolution

Permanent, append-only backlog for product/UX/engineering/test/accessibility/performance/feature improvements.

**One repo, one deploy, three sub-apps.** The hub shell (`App.tsx`, home/explore) is cross-cutting and is tracked under whichever sub-app it most affects; there is no 4th directory for it.

## Sub-apps

| Sub-app | Directory | Source | Tabs |
|---------|-----------|--------|------|
| notebook | `notebook/` | `src/presentation/apps/NoteBook.tsx` | home / add / notes / stats |
| chat | `chat/` | `src/presentation/apps/NanoChat.tsx` | home / chat / chats / stats |
| summary | `summary/` | `src/presentation/apps/NanoSummary.tsx` | home / record / review / saved / stats |

## Files

- `CRITIQUE.md` — adversarial product + quality review log (written by the `critique` skill, drained by product-evolution like any other file here).
- `GLOBAL_PROGRESS.md` — cycle log: date, what was added, what was implemented.
- `GLOBAL_DISCOVERY.md` — cross-cutting findings that don't belong to one sub-app.
- `APP_REGISTRY.md` — the three sub-apps, one line each, with source path.
- Per sub-app (×3):
  - `PRODUCT_IMPROVEMENTS.md`
  - `UX_IMPROVEMENTS.md`
  - `ENGINEERING_IMPROVEMENTS.md`
  - `TEST_IMPROVEMENTS.md`
  - `ACCESSIBILITY_IMPROVEMENTS.md`
  - `PERFORMANCE_IMPROVEMENTS.md`
  - `FEATURE_DISCOVERY.md`
  - `APP_PROGRESS.md`

## How the loop works

1. Research round: for each sub-app × each of 7 categories, re-read the real code and append genuinely new, filter-passed tasks continuing ID sequences.
2. Work loop: pick the single highest-priority feasible unchecked task across all three, implement scoped, verify (`bun test && bun run typecheck && bun run build` + manual UX), mark Verified, commit + push one task per commit.
3. Alternate research ↔ work until told to stop. Always stop after a commit+push, never mid-task.

Every idea must satisfy AGENTS.md/CLAUDE.md before it enters a checklist (no stats/benefit cards/NanoStatus on hub/explore, no gamification, user-perspective copy only, `domain/` purity, Day N = separate files, keep AGENTS.md+CLAUDE.md in sync).

## History

Backlog is append-only forever: never delete, uncheck, regenerate, renumber, or silently change scope. Only flip `[ ]` → `[x]` once Status is Verified.

## Status 2026-12-10 (research round 23)

Paths verified against `src/presentation/apps/NoteBook.tsx` (notebook/), `src/presentation/apps/NanoChat.tsx` (chat/), `src/presentation/apps/NanoSummary.tsx` (summary/). Counts after append: notebook 35 new (PROD/UX/ENG/TEST/A11Y/PERF/FEAT-029-033, 5 each; 6 unchecked per category file incl. *-028), chat 35 new (same ranges), summary 35 new (same ranges), plus GLOBAL-033 cross-cutting (2 unchecked in GLOBAL_DISCOVERY incl. GLOBAL-032). Total unchecked tasks: 128 incl. prose line in this index (127 real; 126 per-app *-028-033 + 2 GLOBAL-032-033). Next free IDs: *-034 per app per prefix, GLOBAL-034.

## Status 2026-12-18 (critique first run)

First `critique`-skill run appended `CRITIQUE.md`: CRIT-001–019 (10 Actionable, 9 Owner decision) covering cross-cutting (no error boundary, 1.67 MB single chunk, slice-comment archaeology, dead tab-rail port, presentation test gap), storage (whole-collection single-key blobs, no storage meter in settings), hub/shell (home≡explore duplication, model-gate friction), settings (no e2e coverage after the broken-nav incident), and per-app doubts (notebook dual search + stats-bar honesty + link check, chat ⚠ truncation warning + empty-notebook starters + pin split, summary record/review overlap + 8s live-preview cost + insights baseline complexity). Next free critique ID: CRIT-020.

## Status 2026-12-18 (critique run 2, continuous pass 1)

Second `critique` run appended `CRITIQUE.md`: CRIT-020–038 (13 Actionable, 6 Owner decision) covering cross-cutting (obfuscator doubling payload 809 KB → 1.67 MB, handoff router bypass via synthetic hashchange, triplicated global-nav markup, dead NanoStatus/keys, GLOBAL-005 Verified-vs-code drift), storage (silent journal-corruption wipe, write-only `history` growth, swallowed draft/queue quota failures, measured 200×40-chat 3.2 MB blob + backup pair vs ~5 MB quota), hub/shell (AppConfig jargon vs §1, single-tab model selection), settings (Google Fonts + link-fetch vs privacy copy), per-app (notebook native `confirm()` + dead mood/collection, chat 8-vs-10 context-window split, summary five transcript caps + repo-direct undo), performance (unbounded chat/list DOM), accessibility (outline-none focused headings). Seen-again notes appended for CRIT-001/002/003/004/006/009/019. Method: full code read + one preview server (4173), desktop/phone/dark/gated screenshots read back, UI CRUD exercised, `bun test` 267 pass + typecheck clean. Next free critique ID: CRIT-039.

## Status 2026-12-18 (critique run 2, continuous pass 2)

Pass 2 appended CRIT-039–056 (15 Actionable, 3 Owner decision): place-keeping amnesia (tab/thread/composer reset), arbitrary preference persistence (`use notebook`, `template`), template-chip title overwrite, dual-surface divergent undo clocks, no service worker vs offline copy, recordings lack export, write-only share token, import scheme/field validation, cross-tab stale lists, raw error text on notebook/summary faces, probe≠real-path fidelity, dead `title` state, chat voice fire-and-forget, per-call model session churn, dead `.gpt-new` focus fallback, quadruplicated palette drift, light `--text-3` contrast 4.29:1, CLAUDE.md drift. Method: same preview server, explicit-light screenshots, remount/draft/reload/cross-tab/import-href probes, token contrast computed. Next free critique ID: CRIT-057. Drain ownership note: critique records only — `product-evolution` fixes (see CRITIQUE.md header).

## Status 2026-12-18 (product-evolution drain + critique run 3)

Drain pass verified CRIT-004, CRIT-006, CRIT-019, CRIT-023, CRIT-026, CRIT-028, CRIT-030, CRIT-046, CRIT-048, CRIT-055 (CRITIQUE.md), notebook PROD-033, summary UX-034 + PROD-035, chat UX-030 + PROD-035 — one commit per task on this branch (see GLOBAL_PROGRESS.md). Critique run 3 appended CRIT-057–058 (error-copy grep evasion; duplicated cross-tab sync pattern). Unchecked total drops accordingly; next free critique ID: CRIT-059.

## Status 2026-12-18 (UI/UX integration run, apps only)

Owner-requested UI/UX pass over NoteBook/Chat/Summary (global nav + hub home excluded and untouched — diff-audited). Appended CRIT-059–073 to CRITIQUE.md: 8 fixed + verified in the same run (list title starvation + thead misalignment, phone-rail active-tab visibility + scroll landing via `AppTabs`, chat composer/tools overlap, cross-app verb naming unified to "save to notes", thread serif heading, pin-vs-save icons, summary stats grid/manual labels, detail/record grammar), 7 deferred as Owner decisions (delete-confirm friction CRIT-067, home-tab jobs CRIT-068, dual ask surfaces + handoff provenance CRIT-069, icon-only notebook actions CRIT-070, detail sub-structure CRIT-071, stats denominators CRIT-072, ultra-wide panel caps CRIT-073). Method: preview server 4173, desktop/phone/dark/light screenshots read back (`.context/uiux/before-*`/`after-*`), geometry probes; `bun test` 316 pass, typecheck + build clean, `verify:e2e` 60/60. Next free critique ID: CRIT-074.

## Status 2026-12-18 (chrome audit + skill update)

Owner questions (rail back button, per-app home tabs, common stats/reports, why critique missed them) triggered a critique-skill upgrade (`.agents/skills/critique/SKILL.md`: mandatory Chrome & navigation lens, common-surface check, Decision-on-every-item, controls-judged/owner-questions verdict lists, fence-coupling rule) and a record-only critique run appending CRIT-074–077 with decisions: remove rail ← back (duplicates nav home), remove chat/summary home tabs + rename notebook's to "ask", adopt one common `#/reports` page with app filter and retire per-app stats tabs, rename chat thread tab to "thread". Kept after audit: nav home/app items/gear/collapse, rail Create, rail help. Next free critique ID: CRIT-078.
Drain (same day, owner-triggered "run on critique"): CRIT-074–077 implemented and Verified in CRITIQUE.md — rail back removed, chat/summary home tabs removed + notebook home relabelled "ask", common #/reports page shipped (per-app stats tabs retired; CRIT-072 caps retired with them), thread tab renamed. Suite 317 pass, typecheck/build clean, verify:e2e 60/60, screenshots in .context/uiux/after-*. Next free critique ID: CRIT-078.
Round-2 critique + drain (2026-12-18): new CRIT-078–083 recorded and implemented same session — settings rail back removed, phone sort select + search clear in all lists, seed notes removed (fresh notebook/reports are honestly empty), empty-notebook ask guidance, reports filter persisted + storage line de-duplicated to Settings. Also drained CRIT-038 (focus outline), CRIT-053 (dead .gpt-new fallback → .bo-create-btn), CRIT-073 (thread capped 980px), CRIT-068 (resolved via CRIT-075). Suite 317 pass, typecheck/build clean, verify:e2e 60/60, screenshots .context/uiux/after-*. Next free critique ID: CRIT-084.
Navbar unification (2026-12-18, CRIT-084–086 drained): app rail metrics/materials copied from main nav (44px rows, radius 12, 232px column, flat phone rail), help letter-i replaced with Info icon + slim foot + stale dialog copy fixed, empty chat thread aligned to shared empty-state grammar with forced-height void removed. Suite 317 pass, typecheck/build clean, verify:e2e 60/60, screenshots .context/uiux/after-nav-*. Next free critique ID: CRIT-087.
Navbar unification (2026-12-18, CRIT-084–086 drained): app rail metrics/materials copied from main nav (44px rows, radius 12, 232px column, flat phone rail), help letter-i replaced with Info icon + slim foot + stale dialog copy fixed, empty chat thread aligned to shared empty-state grammar with forced-height void removed. Suite 317 pass, typecheck/build clean, verify:e2e 60/60, screenshots .context/uiux/after-nav-*. Next free critique ID: CRIT-087.
Rail collapse + help placement (2026-12-18, CRIT-087–088 drained): AppTabs gained a main-nav-style collapse toggle (session-held module state, icon rail at ≥761px, hidden on phones) and the help icon moved beside the app title (compact 32px in the head row; phone row-end via order). Suite 318 pass, verify:e2e 60/60, screenshots .context/uiux/after-rail-*. Next free critique ID: CRIT-089.
Notebook dedup + rail polish (2026-12-18, CRIT-089–091 drained): notebook ask removed (Chat is the single ask surface; detail hands off via shared handoff), add tab removed (rail Create is the sole create entry, notes is the only tab), collapse icons matched to main nav (PanelLeft pair) and rail foot pinned to viewport bottom full-height. Suite 318 pass, verify:e2e 60/60. Next free critique ID: CRIT-092.
Date dropdown (2026-12-18, CRIT-092 drained): shared DateSeg is now an MUI select in all three lists (custom still reveals from/to inputs); .bo-seg CSS deleted. Critique skill also gained this session's pattern library (duplicate-job traces, navbar metric diffs, affordance parity, phone-hidden controls, horizontal budget, geometry probes, empty-state grammar, seed/first-run audit, stale-reference + selector sweeps, hand-rolled sibling checks). Suite 318 pass, verify:e2e 60/60. Next free critique ID: CRIT-093.
Export overflow menus (2026-12-18, CRIT-093 drained): all list-footer export actions now behind one shared ⋮ ExportMenu (ListTools); Import/density/clear stay visible. verify:e2e 60/60 incl. download-through-menu. Next free critique ID: CRIT-094.
Export menu beside date filter (2026-12-18, CRIT-094 drained): ⋮ ExportMenu moved from list footers into listbars beside DateSeg in all three apps; notebook clear-all-sources button removed from footer into the ⋮ menu (confirm+undo intact). verify:e2e 60/60. Next free critique ID: CRIT-095.
With-links filter removed (2026-12-18, CRIT-095 drained): chip/state/filter deleted from Notebook (LINKS column already shows it); starred filter and Reports share bar stay. Suite 318 pass, verify:e2e 60/60. Next free critique ID: CRIT-096.
Critique skill consolidated (2026-12-18): added owner-shorthand decoding, same-family overflow menus, placement-by-scope, place-keeping audit, filter-vs-column redundancy, remove-button≠remove-verb, collapsed-state composition parity, shared-component caller enumeration; scope refreshed (reports page, current tab sets). No app code changed.
Full critique drain (2026-12-18, CRIT-003..109): drained all remaining open items (CRIT-003/007/008/011-018/020/022/031-036/040-043/045/047/049-052/054/056-058/067/070/071/096-109) — fixed `useSpeechRecognizer` callback-ref teardown regression, inline ModelGate offline test, single global nav + gear, zero external Google Fonts + `public/sw.js` offline shell, `THEME_TOKENS` single source, `useStorageSync` hook, `userFacingError` source audit, orphaned CSS removal, and AGENTS/CLAUDE/e2e alignment. Suite 320 pass, typecheck + build clean, `verify:e2e` 60/60. Next free critique ID: CRIT-110.
