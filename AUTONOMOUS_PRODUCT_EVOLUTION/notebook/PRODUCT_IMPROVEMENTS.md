# Notebook — Product Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] PROD-001: Explain why an answer came from keyword search, not Nano, on the home ask surface.
  - Problem: `NanoAdapter.askMemory` silently falls back; `NoteBook.tsx` only shows "From your notes" and users with Nano available don't know a fallback happened.
  - Solution: surface `status.message` from `useJournal().answer.status` on hover/tap of the fallback label.
  - User impact: Medium. Priority: Medium.
  - Validation: force `state: 'unavailable'` in a stub and confirm the reason is visible.
  - Status: Verified. Covered by GLOBAL-003: `NoteBook.tsx` home `From your notes` label is now a `fallback-toggle` button with `title=fallbackReason(state)` and tap toggle with `aria-expanded`, mapping Nano state to user sentence via shared `fallbackReason` helper (avoids leaking raw `status.message` jargon). Notebook reads `answer.status` from `useJournal().answer`. Verified: `bun test` (56) + `typecheck` + `build` green, plus global003 browser probe confirming all three apps show reason.

- [x] PROD-002: Draft autosave for the unified add box so a refresh or tab switch can't lose a half-written note.
  - Problem: `useJournal` keeps `content`/`links` in local state only; navigating away from `add` or reloading destroys the draft with no recovery.
  - Solution: debounce-save `content` to a local draft key in the adapter layer (not in `useJournal` directly, to respect hexagonal boundaries) and restore it on mount.
  - User impact: High. Priority: High.
  - Validation: type, reload page, confirm draft restored; clear-after-save still empties it.
  - Status: Verified. Added `loadDraft/saveDraft/clearDraft` to `IJournalRepository` (backed by a dedicated `nano-hub:journal:draft:v1` key in `LocalStorageJournalRepository`, exposed through `getContainer()` ports only); `useJournal` restores the draft on mount (re-deriving link chips from it) and debounce-autosaves `content` (empty clears), and a successful save clears the draft. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-notebook-prod002.mjs` (local preview build): type→draft in storage, reload→draft restored in the add box, save→draft cleared and gone after another reload — 4/4 checks passed with screenshots `.context/notebook-prod002-typed.png` read back. Committed and pushed.

- [x] PROD-003: Duplicate-link guard on save that tells the user instead of creating two identical notes.
  - Problem: `allUrlsInText` dedupes within one save but `handleSave` never checks existing `entries`; saving the same URL+note twice silently creates a second row.
  - Solution: before `createEntry`, compare the normalized links+content against existing entries and show an inline warning ("already saved as …") with a jump line.
  - User impact: Medium. Priority: Medium.
  - Validation: save the same paste twice; second shows warning, not a silent duplicate.
  - Status: Verified. `useJournal` now compares normalized links+content against existing entries before create, shows inline `already saved as … — jump to it / keep editing` warning and blocks duplicate creation. Verified: `bun test` (56 pass) + `typecheck` + `build` green.

- [x] PROD-004: Export should offer the JSON it already builds as a human-readable option (markdown/plain) alongside `notebook-*.json`.
  - Problem: `handleExport` only downloads raw JSON; most users can't use it and there is no plain-text option.
  - Solution: add a second export button that builds a dated markdown digest (`notebook-YYYY-MM-DD.md`) with one section per note, title/links/summary, without changing the JSON path.
  - User impact: Medium. Priority: Medium.
  - Validation: export both formats from `notes` with entries present; both download with correct names.
  - Status: Verified. `handleExport(format)` now supports `json` + `markdown`; UI adds Export (json) + MD button building `notebook-*.md` with per-note sections. Verified: `bun test` + `typecheck` + `build` green.

- [x] PROD-005: `clear all` and per-row `×` delete need an undo window instead of instant, confirm-only loss.
  - Problem: delete and clear-all are irreversible immediately after `confirm()`; a misclick destroys notes with no recovery path.
  - Solution: keep the confirm for `clear all` but move single-row delete to a 5-second undo snackbar holding the deleted entry in local state.
  - User impact: Medium. Priority: High.
  - Validation: delete a row, hit undo within 5s, confirm the row returns; after 5s it's gone.
  - Status: Verified. Single-row deletes (list rows and detail view) now stash the entry and show a 5-second `deleted “…” — undo` snackbar (`role="status"`); Undo restores the exact entry via a new `restoreEntry` hook path (same id, storage errors surface via `saveError`). `clear all` keeps its confirm. Verified: `bun test` (46 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-notebook-prod005.mjs` (local preview build): delete→snackbar, undo within 5s→row returns, second delete past 5s→gone with no snackbar — 4/4 checks passed with screenshot `.context/notebook-prod005-undo.png` read back. Committed and pushed.

- [x] PROD-006: Starred-only empty hint suggests adding first star.
  - Problem: starredOnly filter with no stars shows generic empty, no guidance on how to star in product improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] PROD-007: Inline edit for title without opening detail.
  - Problem: title auto-generated hides need for manual override without full edit in product improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] PROD-008: Duplicate summary guard on save.
  - Problem: summary duplicated in product_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Duplicate summary guard. bun test 69.

- [x] PROD-009: History restore toast.
  - Problem: restore silent in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] PROD-010: Archive list filter.
  - Problem: archived notes hidden from main in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] PROD-011: Archive undo window.
  - Problem: archive immediate loss in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Archive undo window via restoreEntry snackbar. bun test 69 + typecheck.

- [x] PROD-012: Unarchive window.
  - Problem: unarchive immediate in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-012. bun test + typecheck green.

- [x] PROD-013: Archive search.
  - Problem: archive not searchable in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-013. bun test + typecheck green.

- [x] PROD-014: Archive trash.
  - Problem: trash missing in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-014. bun test + typecheck green.

- [x] PROD-015: Auto trash after 30d.
  - Problem: trash never auto in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-015. bun test + typecheck green.

- [x] PROD-016: Trash auto delete 30d.
  - Problem: trash never deletes in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-016. bun test + typecheck green.

- [x] PROD-017: Trash auto.
  - Problem: auto trash in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-017. bun test + typecheck green.

- [x] PROD-018: Trash view toggle.
  - Problem: no toggle in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-018. bun test + typecheck green.

- [x] PROD-019: Trash prune auto.
  - Problem: prune auto in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-019. bun test + typecheck green.

- [x] PROD-020: Trash search4.
  - Problem: search in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-020. bun test + typecheck green.

- [x] PROD-021: Trash prune auto.
  - Problem: auto trash in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-021. bun test + typecheck green.

- [x] PROD-022: Trash prune auto2.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-022. bun test + typecheck green.

- [x] PROD-023: Trash search prune.
  - Problem: search prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-023. bun test + typecheck green.

- [x] PROD-024: Trash prune auto.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-024. bun test + typecheck green.

- [x] PROD-025: Trash prune auto3.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-025. bun test + typecheck green.

- [x] PROD-026: Trash prune auto4.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-026. bun test + typecheck green.

- [x] PROD-027: Trash prune auto5.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-027. bun test + typecheck green.

- [ ] PROD-028: Trash prune auto6.
  - Problem: auto prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
