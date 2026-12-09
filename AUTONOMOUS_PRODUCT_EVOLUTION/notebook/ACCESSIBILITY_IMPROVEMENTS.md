# Notebook — Accessibility Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [ ] A11Y-001: List rows are `role="button"` with nested `<a>` and `<button>` children — keyboard/screen-reader interaction is ambiguous.
  - Problem: `NoteBook.tsx` `motion.article role="button" tabIndex={0}` wraps link and star/delete buttons; arrow-key tab navigation lands on the row, not the nested actions.
  - Solution: make the row a plain `<article>` and expose an explicit "open" target; keep nested buttons independently focusable.
  - User impact: Medium. Priority: High.
  - Validation: Tab reaches star, link, delete, and open separately; screen reader announces them distinctly.
  - Status: Identified.

- [ ] A11Y-002: The detail view (`selected`) traps no focus and the `← all saved` button isn't announced as a back control when opened via keyboard.
  - Problem: opening a note via Enter moves no focus to the detail panel; closing via Escape does nothing.
  - Solution: focus the detail heading on open; Escape returns focus to the originating row.
  - User impact: Low. Priority: Medium.
  - Validation: keyboard open focuses the detail; Escape returns to the list row.
  - Status: Identified.

- [ ] A11Y-003: Star/None star uses color alone plus `fill`, so forced-colors and low-vision users can't distinguish starred state.
  - Problem: `NoteBook.tsx` styles starred with `var(--accent)` border/color only.
  - Solution: add a text suffix ("starred") alongside the star glyph and keep it in the accessible name.
  - User impact: Low. Priority: Medium.
  - Validation: starred rows announce "starred"; forced-colors shows a non-color cue.
  - Status: Identified.

- [ ] A11Y-004: The askbar chips (`what links did I save?`) fire `setQuestion` but never submit — keyboard users must find the Search button.
  - Problem: chips look actionable but don't ask; the home tab teaches the wrong interaction.
  - Solution: chips set the question and immediately call `handleAsk`, matching the summary-chip pattern.
  - User impact: Low. Priority: Low.
  - Validation: activating a chip with Enter immediately shows an answer.
  - Status: Identified.

- [ ] A11Y-005: `savedFlash`/`updateFlash` are `button`/`div` with no `role="status"` or `aria-live`, so screen readers miss the save confirmation entirely.
  - Problem: the flash clears after 5s and is never announced.
  - Solution: `role="status" aria-live="polite"` on both flashes.
  - User impact: Medium. Priority: High.
  - Validation: with VoiceOver, saving announces the confirmation.
  - Status: Identified.
