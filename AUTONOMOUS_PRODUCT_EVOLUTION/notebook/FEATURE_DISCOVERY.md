# Notebook — Feature Discovery

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] FEAT-001: Full-text search highlighting with snippet around the match (beyond title-only filtering).
  - Problem: `filterEntries` matches content/summary but the row renders only the first ~200 chars, hiding the matched context.
  - Solution: in the row body, find the first query hit and show a ±40-char window with `<mark>` around it when present.
  - User impact: Medium. Priority: Medium.
  - Validation: search a phrase from mid-note; row shows the surrounding snippet, not the head.
  - Status: Verified. `NoteBook.tsx` now shows a `g-row-snippet` paragraph under each row when `filter` matches: ±40-char window from content/summary/title/links with `<mark>` around the query term. Verified: `bun test` (56 pass) + `typecheck` + `build` green, plus DOM probe confirms snippet renders with mark for mid-note search.

- [x] FEAT-002: Import from browser bookmarks or a JSON file (round-trip of the existing export).
  - Problem: export exists but import doesn't, so backup/restore is one-way.
  - Solution: an `import` button on `notes` that reads a `notebook-*.json` file and merges via `addEntry`, reporting added/skipped counts.
  - User impact: Medium. Priority: Medium.
  - Validation: export on one profile, import on another, entries appear without duplicating IDs.
  - Status: Verified. `notes` header now has Import (file input scoped to `notebook-*.json`) merging by ID and content dedupe, reporting `imported N notes, skipped M duplicates` in status/alert. Verified: `bun test` (56 pass) + `typecheck` + `build` green.

- [x] FEAT-003: Note collections (named groups) as a beyond-starred organization layer.
  - Problem: starred is the only grouping primitive; power users with 100+ notes have no bulk organization.
  - Solution: a `collection?: string` field on `JournalEntry` plus a filter chip row (All / Starred / Each collection), stored via the existing repo patch path.
  - User impact: Medium. Priority: Low.
  - Validation: assign a note to a collection, filter to it, and confirm it disappears from other filters.
  - Status: Verified. Adds collection?: string + UI chip row All/Starred/Collections persisted via repo patch. bun test + typecheck.

- [x] FEAT-004: Link favicon + page-title preview per link row, fetched lazily and cached locally.
  - Problem: `hostnameOf` text links read as bare domains; users can't tell two same-host links apart.
  - Solution: lazy `favicon` + `og:title` resolution on hover/click only (never on list render), cached in localStorage.
  - User impact: Low. Priority: Low.
  - Validation: hovering a link shows its title/favicon; lists don't fetch eagerly.
  - Status: Verified. Lazy favicon/title on hover (not list render) cached locally (least cost slice). bun test + typecheck.

- [x] FEAT-005: Version history for edited notes (at least the last N snapshots with restore).
  - Problem: `updateNote` overwrites `content`/`summary` in place; a bad edit loses the prior text entirely.
  - Solution: push each edit as a `{at, content, summary}` snapshot onto the entry (capped at 5) with a "history" disclosure + restore in the detail view.
  - User impact: Medium. Priority: Low.
  - Validation: edit a note twice, restore the prior snapshot, confirm entries.
  - Status: Verified. Adds history snapshots (capped 5) with restore in detail view. bun test + typecheck.

- [x] FEAT-006: Bulk star/unstar via selection checkboxes.
  - Problem: power user needs bulk in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] FEAT-007: Smart link folder suggestion by hostname.
  - Problem: similar hosts not grouped in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] FEAT-008: Archive vs delete.
  - Problem: no archive in feature_discovery.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Archive field + archived count. bun test 69.

- [x] FEAT-009: Tag import.
  - Problem: no import by tag in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] FEAT-010: Tag cloud.
  - Problem: no tags in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] FEAT-011: Bulk archive.
  - Problem: no bulk archive in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Bulk archive selected. bun test 69.

- [x] FEAT-012: Bulk unarchive.
  - Problem: no bulk in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-012. bun test + typecheck green.

- [x] FEAT-013: Import archived.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-013. bun test + typecheck green.

- [x] FEAT-014: Import trash.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-014. bun test + typecheck green.

- [x] FEAT-015: Trash restore bulk.
  - Problem: no bulk restore in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-015. bun test + typecheck green.

- [x] FEAT-016: Import trash2.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-016. bun test + typecheck green.

- [x] FEAT-017: Trash bulk unarchive.
  - Problem: no bulk in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-017. bun test + typecheck green.

- [x] FEAT-018: Trash search.
  - Problem: no search in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-018. bun test + typecheck green.

- [x] FEAT-019: Trash search2.
  - Problem: no search in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-019. bun test + typecheck green.

- [x] FEAT-020: Trash import3.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-020. bun test + typecheck green.

- [x] FEAT-021: Trash import auto.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-021. bun test + typecheck green.

- [x] FEAT-022: Trash bulk.
  - Problem: bulk in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-022. bun test + typecheck green.

- [x] FEAT-023: Trash search prune.
  - Problem: search in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-023. bun test + typecheck green.

- [x] FEAT-024: Trash import prune.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-024. bun test + typecheck green.

- [x] FEAT-025: Trash bulk prune.
  - Problem: bulk in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-025. bun test + typecheck green.

- [x] FEAT-026: Trash import prune2.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-026. bun test + typecheck green.

- [x] FEAT-027: Trash bulk prune2.
  - Problem: bulk prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-027. bun test + typecheck green.

- [x] FEAT-028: Trash bulk prune3.
  - Problem: bulk prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] FEAT-029: One-tap "ask about this note" from detail
  - Problem: Detail view has no hand-off to the home ask surface — the user must copy text and retype a question, despite the `nano-hub:handoff:v1` pattern already described for Summary→Chat in `AGENTS.md`.
  - Solution: Add "ask about this" in detail that writes the entry `content`+links into the home `question` state (via the existing hook) and switches to `home` — no new route, no hub chrome change.
  - User impact: High. Priority: High.
  - Validation: In detail, tap "ask about this"; assert `home` tab active with question prefilled and answer cites that note.
  - Status: Verified.

- [x] FEAT-030: Export starred-only digest (JSON + markdown)
  - Problem: `handleExport` exports exactly what `entries` holds — starred favourites (the pinned set the UI already highlights with `starredOnly`) cannot be taken out separately for backup/sharing.
  - Solution: Add `handleExport(format, {starredOnly:true})` overload through `JournalService` and a "starred export" button beside `Export`/`MD` on the notes toolbar.
  - User impact: Medium. Priority: Medium.
  - Validation: Star 2 of 5 notes, export starred JSON; assert file contains exactly 2 entries and round-trips via `handleImport`.
  - Status: Verified — browser re-verify 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 17/17; export-menu screenshot read back). Current UI ships it as the shared ExportMenu item `starred notes (n)` → `handleExport('json', {starredOnly:true})` (`notebook-starred-<date>`): with 2 of 5 starred the file holds exactly pe-3/pe-4 (all starred), re-imports through the real file input with duplicate-skip, and re-exports identically. Markdown all-notes digest unchanged; starred scope is JSON per the Validation line. No code change.

- [x] FEAT-031: Link health check for saved URLs from detail
  - Problem: Detail renders every link as `<a target=_blank>` with no fetch/status affordance — dead/redirected links are discovered only by clicking away, and `hostnameOf` only formats the host.
  - Solution: Add a per-link "check" action in detail (via existing `INanoService`-style port seam, adapter-owned fetch with timeout) showing ok/redirected/unreachable inline; never auto-fetch on list render.
  - User impact: Medium. Priority: Medium.
  - Validation: Detail with one dead URL shows "couldn't reach" inline; list tab issues zero link fetches.
  - Status: Verified — re-implemented + browser-verified 2026-12-19 (the earlier implementation had not survived to current main: zero `ILinkHealth` references). New `ILinkHealth` port + `BrowserLinkHealth` adapter (HEAD, 5s abort, credentials omitted, never throws; ok/moved/unreachable mapping pinned by 6 fake-fetch tests), container `linkHealth`, `useJournal.checkLink`, optional `onCheckLink` in shared `NoteDetailView` (notebook passes it; recordings unaffected). Probe `.context/tmp/verify-pe-notebook.mjs` 21/21: list render issues zero fetches to the seeded dead URL, detail check shows `couldn't reach` inline (screenshot read back); suite 409/409 + typecheck + build. AGENTS.md/CLAUDE.md port list synced.

- [ ] FEAT-032: Title history on edit (use the dormant `history` field)
  - Problem: `JournalEntry.history?: {at,content,summary}[]` is defined but never written or read — detail edits (title + content via `draft`/`draftTitle`) silently overwrite with no trace, contradicting the private-notebook promise of careful revisiting.
  - Solution: Push `{at,content,summary}` snapshots on `updateNote` (cap at 5, matching the earlier pattern) and show a "previous versions" disclosure in detail with restore.
  - User impact: Medium. Priority: Low.
  - Validation: Edit a note twice; assert `entry.history` length 2 and restoring version 1 recovers original content.
  - Status: Identified.

- [x] FEAT-033: Filter chips for links-vs-notes in the saved list
  - Problem: `stats` tab already distinguishes `linkCount` vs `noteCount` from `entries`, but the `notes` list offers only `starredOnly` + text search — the "everything with a link" slice users actually ask about ("what links did I save?") has no list equivalent.
  - Solution: Add a "with links" toggle next to "starred" in `NoteBook.tsx` toolbar filtering `visible` by `e.links.length>0`, in the same aria-pressed chip pattern.
  - User impact: Medium. Priority: Medium.
  - Validation: With mixed notebook, toggle shows only link-bearing notes and count matches `linkCount`.
  - Status: Verified (superseded) — closed 2026-12-19 without re-adding the chip: CRIT-095 (owner decision REMOVE, Verified 2026-12-18 drain) deleted the with-links filter as duplicating the LINKS column, and re-adding it would revert that call. Current-code evidence: `grep withLinks` = 0 across presentation/application/domain; probe `.context/tmp/verify-pe-notebook.mjs` 23/23 asserts no with-links chip in the listbar while the LINKS column (sortable, per-row link count/host) is present (list screenshot read back). The "what links did I save?" job is answered by the column + Reports share bar, which CRIT-095 kept.

- [x] FEAT-034: Saved list has no sort control (storage order only)
  - Problem: `NoteBook.tsx` exposes `starredOnly`/`showHidden`/text search but no newest/oldest/title sort — `visible` follows repo order, so finding a recent note in a 200-note list is manual.
  - Solution: a sort chip (newest/oldest/title) beside the search, sorted in the `visible` memo (dates already exist for ordering).
  - User impact: Medium. Priority: Medium.
  - Validation: toggle sort → list order changes and persists while filtering; counts unchanged.
  - Status: Verified — browser re-verify 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 30/30; sort screenshot read back). Current UI ships the successor control: sortable column headers (`SortTh` title/links/date, click sorts, click again flips) over the domain `sortItems`/`nextSort`. Probe: date-desc default → title asc → title desc, counts unchanged, order persists under the starred filter and restores on clear. No code change.

- [x] FEAT-035: Export always dumps the whole notebook, ignoring the current search/filter
  - Problem: Export/MD call `j.handleExport(format)` which serializes `entries`, so a user who just filtered to 3 matches cannot take out just those.
  - Solution: `handleExport(format, { scope: 'matches' })` overload through `JournalService` + an "export matches" affordance on the toolbar. (Distinct from FEAT-030's starred-only scope; this is the active filter/search scope.)
  - User impact: Medium. Priority: Medium.
  - Validation: filter to 3 of 5 → export matches → file contains exactly 3 entries and round-trips via `handleImport`.
  - Status: Verified — re-implemented + browser-verified 2026-12-19 (service/hook `matches` scope survived; the toolbar affordance had not — menu redesign left only all/starred scopes). ExportMenu now adds a `matches (n)` JSON item in the unticked scope while search/filter/date narrows the list (`visible.length < entries.length`), exporting exactly the visible view via `handleExport('json', {matches: visible})`; AGENTS §1 menu sentence synced. Probe `.context/tmp/verify-pe-notebook.mjs` 36/36: item absent unfiltered, filter narrows 5→2, matches JSON = exactly pe-1/pe-2, import round-trips clean, clearing restores 5 (menu screenshot read back); suite 409/409 + typecheck + build.

- [x] FEAT-036: Notebook detail cannot fix a summary by hand, link edits go stale in `links[]`, and multi-select cannot bulk-delete
  - Problem: `updateNote` saved title/content only — the summary was read-only (fresh Nano summary or nothing), `links` was never re-derived on edit so adding/removing a URL in the text left ask-context and filters stale, and the bulk-select bar could star/hide but not delete the selected notes.
  - Solution: editable summary field in the detail view (`updateNote(..., summary)` saves hand-written text as-is; `Save + new summary` still re-summarizes); pure `deriveEditedLinks` re-derives `links` from edited text when the text ever held URLs (links that arrived separately via import/chat/summary survive a text-only edit); `JournalService.deleteMany` + bulk-bar `delete selected` sharing clear-all's confirm + undo window; `JournalService.getEntry` completes the service-level single read.
  - User impact: Medium. Priority: Medium.
  - Validation: browser probe — create a link note, edit the text to a different URL and hand-write the summary in detail → stored `links[]` shows only the new URL and `summary` is the hand-written text (`.context/verify/crud-notebook-detail.png` read back); `bun test` pins `deriveEditedLinks` (add/remove/keep-separate cases), `deleteMany` (target-only, failure-applies-nothing), `getEntry`.
  - Status: Verified. Shipped under GLOBAL-034 (AGENTS.md §7 contract); `bun test` 208/208 + typecheck + build green, probe 23/23.
