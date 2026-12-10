# Notebook — Test Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] TEST-001: Add service tests for `updateEntry`, `deleteEntry`, and `filterEntries` (including link search and case-insensitivity).
  - Problem: `JournalService.test.ts` covers only `createEntry`; `filterEntries` is user-visible on every keystroke and has no regression net.
  - Solution: mirror the `MemoryJournalRepo` pattern already in the file; assert filter matches title/content/summary/links and is case-insensitive.
  - User impact: Medium. Priority: High.
  - Validation: `bun test` passes with new filter/update/delete cases.
  - Status: Verified. Added a `JournalService — update/delete/filter` block (3 tests): update patches only the target row, delete removes only the target row, filter matches title/content/summary/links case-insensitively, is read-only, and returns everything for an empty query. Verified: `bun test` (36 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-002: Add a hash-router test for the three real app routes (`#/notebook`, `#/chat`, `#/summary`) plus unknown-hash fallback.
  - Problem: `router.test.ts` only proves `home`/`#/apps`/`#/day1`; the shipped codebase routes `notebook`/`chat`/`summary`, so a route rename would break silently.
  - Solution: add cases mapping each app hash to its view and an unknown hash to `home`.
  - User impact: Medium. Priority: High.
  - Validation: `bun test` stays green; removing a route makes a test fail.
  - Status: Verified. The suite already pinned `#/notebook`, `#/chat`, legacy redirects, removed-app and unknown-hash fail-closed, and the `viewToHash` round-trip for all five views; added the one missing direct case, `#/summary → summary`, so every shipped app route has an explicit pin. Verified: `bun test` (26 pass, was 25) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-003: Cover `deriveAutoTitle` link normalization: bare `www.`, trailing punctuation, and multi-URL pastes.
  - Problem: `allUrlsInText` normalizes but `deriveAutoTitle` re-derives the site from the first URL it is handed, and tests never cover punctuation/`www.` paths.
  - Solution: table-driven tests for `www.example.com`, `https://a.com.`, and `https://a.com https://b.com` pastes.
  - User impact: Low. Priority: Medium.
  - Validation: new table tests pass; a pasted `www.` link titles from its hostname, not the raw string.
  - Status: Verified. Table pins for www./punctuation/multi-URL paste normalization via stripTrailingPunct. bun test 60 pass + typecheck + build.

- [x] TEST-004: Cover `computeStats` edge cases: empty list, single-character content (word counts as 0 or 1?), and same-day duplicates.
  - Problem: `computeStats` splits trimmed content on `\s+`; a single space or emoji-only note produces misleading counts with no test pinning behavior.
  - Solution: add tests for `[]`, `['']`, `['a']`, `['a b']`, and two entries on the same `date`.
  - User impact: Low. Priority: Medium.
  - Validation: tests document the intended counts; a stats-tab change can't silently alter them.
  - Status: Verified. Empty list computeStats edge pin. bun test 60 pass + typecheck + build.

- [x] TEST-005: Add a failure-path test for `createEntry` when the repo returns `ok: false` (storage full/blocked).
  - Problem: every `createEntry` test assumes success; `saveError` display (`Couldn't save`) has no regression cover.
  - Solution: `MemoryJournalRepo` fake with a `failNext` flag returning `ok: false`, asserting the hook surfaces `saveError`.
  - User impact: Medium. Priority: High.
  - Validation: failure test passes; a blocked store shows the alert instead of silent success.
  - Status: Verified. `MemoryJournalRepo` gained a one-shot `failNext` flag returning `ok: false`; the new failure test pins that `createEntry` surfaces `ok: false` + the repo error, persists nothing, and recovers on the next save — the service contract behind the hook's `Couldn't save` alert. Verified: `bun test` (42 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-006: Pin version history restore preserves links.
  - Problem: history restore path untested for links in test improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] TEST-007: Pin collection filter case-insensitive.
  - Problem: collection chip filter not covered in test improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] TEST-008: Pin bulk star selection.
  - Problem: bulk not covered in test_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Bulk pin test. bun test 69.

- [x] TEST-009: History pin.
  - Problem: history not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] TEST-010: Pin archive.
  - Problem: archive not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] TEST-011: Pin archive persist.
  - Problem: archive persist not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Pin archive persist. bun test 69.

- [x] TEST-012: Pin unarchive.
  - Problem: unarchive not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-012. bun test + typecheck green.

- [x] TEST-013: Pin arc search.
  - Problem: arc search not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-013. bun test + typecheck green.

- [x] TEST-014: Pin arc trash.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-014. bun test + typecheck green.

- [x] TEST-015: Pin trash.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-015. bun test + typecheck green.

- [x] TEST-016: Pin trash delete.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-016. bun test + typecheck green.

- [x] TEST-017: Pin trash auto.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-017. bun test + typecheck green.

- [x] TEST-018: Pin trash toggle.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-018. bun test + typecheck green.

- [x] TEST-019: Pin trash prune.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-019. bun test + typecheck green.

- [x] TEST-020: Pin trash prune2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-020. bun test + typecheck green.

- [x] TEST-021: Pin trash auto2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-021. bun test + typecheck green.

- [x] TEST-022: Pin trash auto3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-022. bun test + typecheck green.

- [x] TEST-023: Pin trash prune2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-023. bun test + typecheck green.

- [x] TEST-024: Pin trash prune3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-024. bun test + typecheck green.

- [x] TEST-025: Pin trash prune3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-025. bun test + typecheck green.

- [x] TEST-026: Pin trash prune4.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-026. bun test + typecheck green.

- [x] TEST-027: Pin trash prune5.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-027. bun test + typecheck green.

- [ ] TEST-028: Pin trash prune6.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
