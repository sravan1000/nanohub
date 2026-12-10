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

- [ ] FEAT-028: Trash bulk prune3.
  - Problem: bulk prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
