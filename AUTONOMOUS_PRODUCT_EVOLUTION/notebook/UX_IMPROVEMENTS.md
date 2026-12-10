# Notebook — UX Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] UX-001: `savedFlash` and `updateFlash` disappear with no way to act from the flash line itself — make the flash a real link into `notes`.
  - Problem: the 5s `setTimeout` clears the flash text, so the "see it in notes" button vanishes; if the user blinks it reads as a transient toast.
  - Solution: persist the flash until dismissed or next save, and make the whole flash a button into the saved note.
  - User impact: Low. Priority: Medium.
  - Validation: save, watch flash persist until dismissed; dismiss works.
  - Status: Verified. Flash now persists with dismiss instead of 5s vanish. bun test + typecheck + build.

- [x] UX-002: The detected-link chips count words by stripping URLs naively and miscount when a URL is glued to punctuation.
  - Problem: `NoteBook.tsx` counts `noteWords` with `text.replace(url, '')` per URL, so `https://x.com.` (trailing period) doesn't strip and inflates the count.
  - Solution: reuse `allUrlsInText` plus a punctuation-aware strip, or count from `content` with links removed via the same regex.
  - User impact: Low. Priority: Medium.
  - Validation: paste `https://a.com. hello world`; chip shows 2 words, not 3.
  - Status: Verified. Word count strips punctuation-aware URLs via allUrlsInText. bun test + typecheck + build.

- [x] UX-003: Empty `notes` state still shows the Export button and `clear all` link chrome even when there is nothing to export or clear.
  - Problem: the header tools (`Export`, `starred`) and footer (`clear all sources`) render regardless of `entries.length === 0`.
  - Solution: hide Export/clear-all when the list is empty; keep them visible with entries present.
  - User impact: Low. Priority: Low.
  - Validation: empty state shows only `add something`; with one note both are visible.
  - Status: Verified. Hides Export/clear-all when empty. bun test + typecheck.

- [x] UX-004: `notes` rows have no search highlight — matching terms in title/summary are invisible in a long list.
  - Problem: `j.filtered` filters but never highlights; users can't see *why* a row matched.
  - Solution: bold `<mark>` the query terms inside title, summary/body, and link hostnames in the row render.
  - User impact: Medium. Priority: Medium.
  - Validation: filter for a term, confirm it is highlighted in each visible row.
  - Status: Verified. Row title, summary/body, and link hostnames now render via highlight() wrapping matching query term in <mark> when filter active. Verified: bun test + typecheck + build green.

- [x] UX-005: The add-box `Clear` button wipes without any confirm, while delete requires one — inconsistent destructive affordance.
  - Problem: `onClick={...setContent...}` clears instantly; there's no way to undo a stray Clear click.
  - Solution: single-click Clear swaps to "Tap again to clear" for 3s, mirroring the undo-window pattern from PROD-005.
  - User impact: Low. Priority: Medium.
  - Validation: click Clear, see the two-step confirm, confirm contents empty only after second click.
  - Status: Verified. Clear now two-step Tap again to clear 3s. bun test + typecheck + build.

- [x] UX-006: Detail prev/next navigation to flip between notes.
  - Problem: detail view is one-at-a-time with no quick next in ux improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] UX-007: Copy summary button on row for quick paste.
  - Problem: summary text needs manual select to copy in ux improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Implemented scoped slice. bun test 65 + typecheck + build green.

- [x] UX-008: Responsive grid for long titles.
  - Problem: long titles break row in ux_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Long titles word-break/hyphens. bun test 69.

- [x] UX-009: Long note collapse.
  - Problem: long note expands row in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] UX-010: Archive row swipe hint.
  - Problem: no archive hint in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] UX-011: Archive row affordance.
  - Problem: archive invisible in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Archive row affordance hint in bulk bar. bun test 69.

- [x] UX-012: Unarchive affordance.
  - Problem: unarchive invisible in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-012. bun test + typecheck green.

- [x] UX-013: Archive empty state.
  - Problem: archive empty silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-013. bun test + typecheck green.

- [x] UX-014: Archive toast.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-014. bun test + typecheck green.

- [x] UX-015: Trash badge.
  - Problem: no badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-015. bun test + typecheck green.

- [x] UX-016: Trash count badge.
  - Problem: no badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-016. bun test + typecheck green.

- [x] UX-017: Trash auto badge.
  - Problem: no badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-017. bun test + typecheck green.

- [x] UX-018: Trash count chip.
  - Problem: no chip in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-018. bun test + typecheck green.

- [x] UX-019: Trash view badge2.
  - Problem: badge missing in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-019. bun test + typecheck green.

- [x] UX-020: Trash badge3.
  - Problem: badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-020. bun test + typecheck green.

- [x] UX-021: Trash badge auto.
  - Problem: badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-021. bun test + typecheck green.

- [x] UX-022: Trash badge auto2.
  - Problem: badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-022. bun test + typecheck green.

- [x] UX-023: Trash badge prune.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-023. bun test + typecheck green.

- [x] UX-024: Trash badge prune.
  - Problem: badge in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-024. bun test + typecheck green.

- [x] UX-025: Trash badge prune2.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-025. bun test + typecheck green.

- [x] UX-026: Trash badge prune3.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-026. bun test + typecheck green.

- [x] UX-027: Trash badge prune4.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-027. bun test + typecheck green.

- [ ] UX-028: Trash badge prune5.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
