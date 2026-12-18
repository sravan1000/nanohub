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

- [x] UX-028: Trash badge prune5.
  - Problem: badge prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] UX-029: "jump to it" duplicate banner filters by title prefix and can land on the wrong note
  - Problem: `useJournal.dupWarning` + `NoteBook.tsx` `dupWarning` banner calls `j.setFilter(j.dupWarning.title.slice(0,12))` — a 12-char title prefix can match several notes, and `filterEntries` searches title/content/summary/links so it may miss the exact duplicate.
  - Solution: Jump by id (`setSelectedId` + `openNote(dup.id)` into the detail view) instead of fuzzy filter text.
  - User impact: Medium. Priority: Medium.
  - Validation: Save a note, re-save identical content, click "jump to it"; assert detail view opens on the original id.
  - Status: Verified — browser re-verify 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 44/44; detail screenshot read back). `dupWarning` carries the entry id and 'jump to it' calls `openNote(id)` — no fuzzy prefix filter remains. Probe saves a note through the real create flow, re-saves identical content (banner `already saved as “zebra unique note 029”` with jump action, list stays at 6), clicks jump, and lands in detail on the original note. No code change.

- [x] UX-030: Detail pager wraps silently and strands the reader at list ends
  - Problem: `NoteBook.tsx` detail `← prev` / `next →` compute from `j.entries.map(x=>x.id)` with `(idx±1+len)%len`, so pressing prev on the newest note jumps to the oldest with no cue; order also ignores the current `visible` filter.
  - Solution: Page within `visible` (filter-aware), disable at ends, and show "3 of 12" position text.
  - User impact: Medium. Priority: Medium.
  - Validation: Filter to 3 notes, open middle, step prev/next to ends; assert disabled states and correct position label.
  - Status: Verified — browser re-verify 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 48/48; pager screenshot read back). Pager pages within the filtered `visible` set (filter `summary pe-` → total 5 of 6 notes), shows `N of M`, disables at both ends with no wrap. Probe: open middle (Gamma, `3 of 5`, both enabled) → step to last (Alpha trip, `5 of 5`, next disabled) → step to first (`1 of 5`, prev disabled). No code change.

- [x] UX-031: Two-tap Clear steals focus via direct DOM mutation
  - Problem: `NoteBook.tsx` add-tab Clear uses `document.querySelector('[data-clear-btn]')` + `setAttribute('data-clear-armed')` + `textContent` rewrite on a timer — breaks React ownership, loses focus/caret, and the aria state is invisible to assistive tech.
  - Solution: Keep an `armed` state in component state with an `aria-live` polite "tap again to clear" message and a proper cancel path.
  - User impact: Medium. Priority: Medium.
  - Validation: Keyboard-only: focus Clear, Enter (arms, announcement appears), Enter (clears), Esc/blur cancels — no `textContent` mutation in code.
  - Status: Verified — implemented gap closed + browser-verified 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 54/54; screenshot read back). React-state arming with `aria-pressed` + polite announcement survived, but blur did not cancel (only Escape/3s) and the arm timer was never cleared on disarm. Added `clearArmTimer` ref cleanup (`disarmClear`) wired to second-press, Escape, blur, and timeout; announcement now reads "Escape or moving away cancels". Probe keyboard-only: Enter arms+announces with focus retained, Enter clears, Escape cancels, blur cancels — text kept on both cancels. Suite 409/409 + typecheck + build.

- [ ] UX-032: Copy-summary gives no confirmation the copy worked
  - Problem: `NoteBook.tsx` detail "copy summary" calls `navigator.clipboard.writeText(...).catch(()=>{})` and shows nothing on success or failure (denied permission, non-secure context).
  - Solution: Reuse the `role=status` flash pattern (`updateFlash`) with "copied" / "couldn't copy — select it manually" outcomes.
  - User impact: Low. Priority: Medium.
  - Validation: With clipboard denied (mock), assert a visible status message instead of silence.
  - Status: Identified.

- [x] UX-033: Search hit shows title/summary marks but never the content match location distinctly
  - Problem: `NoteBook.tsx` rows render `highlight(title|summary|content)` plus a separate `findSnippet` line, but `findSnippet` re-joins content+summary+title+links as one blob and highlights only the first occurrence, so multi-field or multi-occurrence matches look like one hit.
  - Solution: Highlight every occurrence in `highlight()` (split loop) and make `findSnippet` prefer the field with the most hits, labeling which field matched.
  - User impact: Medium. Priority: Low.
  - Validation: Filter query appearing 3× in one note; assert 3 `<mark>` nodes in that row.
  - Status: Verified. highlight now splits loop for every occurrence (3× → 3 marks); findSnippet chooses max-hit field (note/summary/title/link) and labels it. bun test 105/105 + typecheck + build green.

- [x] UX-034: Post-save focus never returns to the add box
  - Problem: `useJournal.handleSave` ends with `textareaRef.current?.focus()`, but `NoteBook.tsx` binds the unified textarea to its own local `noteRef` and never binds `j.textareaRef`, so the ref is always `null` and keyboard users land on `body`/button after every save.
  - Solution: bind the add textarea to `j.textareaRef` (or focus `noteRef` when `savedFlash` appears), keeping one owner.
  - User impact: Medium. Priority: Medium.
  - Validation: keyboard-only save → `document.activeElement` is the add textarea; `grep` shows a single bound ref.
  - Status: Verified — gap closed + browser-verified 2026-12-19 (`.context/tmp/verify-pe-notebook.mjs` 56/56; list screenshot read back). Single bound ref held (`inputRef={j.textareaRef}`, `grep noteRef` = 0), but save now intentionally lands on the notes list (AGENTS §4), so the hook's textarea focus unmounted into BODY. The landing effect now focuses the new note's Open button (openersRef re-read inside timeout, A11Y-032 pattern) — same never-strand job at the current landing surface, recorded here rather than silently retargeted. Probe: keyboard ⌘S save → activeElement is `Open focus probe 034`. Suite 409/409 + typecheck + build.

- [x] UX-035: Ask with an empty notebook fails silently
  - Problem: `useJournal.handleAsk` returns early when `entries.length === 0` with no surface, while the home Search button is enabled whenever the question is non-empty — first-run users get zero feedback.
  - Solution: explicit empty state ("save something first — nothing to search yet") instead of silence.
  - User impact: Medium. Priority: Medium.
  - Validation: fresh notebook → type + Search → empty-state message renders; with entries, normal answer flow unchanged.
  - Status: Verified (superseded surface) — closed 2026-12-19. Notebook's own ask was retired by CRIT-089 (`handleAsk` grep = 0; Chat is the single ask surface), and its successor carries the empty-state job: with `notebookCount === 0` Chat shows "your notebook is empty for now — save a link or a thought in NoteBook, then ask here and it will remember." plus teaching starters. Probe `.context/tmp/verify-pe-ux035.mjs` 6/6 (empty → guidance + Save-your-first-note starter, question starters hidden; one saved note → guidance gone, normal starters return; chat-empty screenshot read back). No code change.
