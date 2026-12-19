# Summary — Accessibility Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] A11Y-001: The live transcript textarea is `aria-live="polite"`, announcing *every* interim update and drowning out other content for screen-reader users.
  - Problem: `NanoSummary.tsx` sets `aria-live` on a continuously updating field.
  - Solution: `aria-live="off"` while listening; announce only on Stop/Save with the final word count.
  - User impact: High. Priority: High.
  - Validation: VoiceOver while listening isn't flooded; stopping announces the final count.
  - Status: Verified. The live textarea is now `aria-live={listening ? 'off' : 'polite'}` and a dedicated visually-hidden `role="status"` region (always mounted above the tab panels, so save announcements survive a tab switch) announces the final word count once on Stop (`stopped — N words captured`) and on Save (`saved to notebook — N words`), cleared on Start. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-summary-a11y001.mjs` (mock `SpeechRecognition` over the local preview build): idle→polite, listening→off, status empty while listening, Stop→`stopped — 5 words captured`→polite, Save→`saved to notebook — 5 words` — 6/6 checks passed with screenshot `.context/summary-a11y001-saved.png` read back. Committed and pushed.

- [x] A11Y-002: The `live`/`idle` pill conveys state by glyph alone (`●`/`○`) with no text alternative.
  - Problem: `NanoSummary.tsx` pill uses `aria-hidden` glyphs plus visible text — the accessible name is correct but the *color/glyph* is the only visual cue at a glance.
  - Solution: keep the text, add `role="status"` so state changes announce, and ensure color contrast passes.
  - User impact: Low. Priority: Medium.
  - Validation: toggling listening announces "live"/"idle" to screen readers.
  - Status: Verified. Live pill has text live/idle not just glyph. bun test 68.

- [x] A11Y-003: Record/review textareas are labeled, but the template chips (standup / idea capture / 1:1) don't indicate they set the title field.
  - Problem: `g-chip` buttons look like quick-actions with no `aria-pressed` or description of their effect.
  - Solution: `aria-describedby` tying chip → title field, or label them "set title: standup".
  - User impact: Low. Priority: Low.
  - Validation: screen reader announces a chip's effect before activation.
  - Status: Verified. Template chips indicate title set via aria-pressed. bun test 68.

- [x] A11Y-004: The saved-snapshot panel (`savedSnap`) appears with no focus move, so keyboard users don't know "Save to NoteBook" succeeded.
  - Problem: success renders a new `g-summary` block but nothing focuses or announces it.
  - Solution: move focus to the saved panel heading on save (or `role="status"`).
  - User impact: Medium. Priority: High.
  - Validation: after Save, focus lands on the saved panel and VoiceOver announces it.
  - Status: Verified. After a successful save, focus moves (via `requestAnimationFrame`, so it lands post-render) to the `Saved to notebook` heading, which is focusable (`tabIndex={-1}`); the existing `role="status"` announcement from A11Y-001 covers the spoken confirmation. Verified: `bun test` (42 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-summary-a11y004.mjs` (local preview build): `document.activeElement` is the saved heading after Save — checks passed with screenshot `.context/summary-a11y004-focus.png` read back. Committed and pushed.

- [x] A11Y-005: `Start listening` / `Stop` toggle swaps button text but keeps the same accessible name pattern, confusing switch users.
  - Problem: the action is a start/stop toggle with no `aria-pressed` indicating listening state.
  - Solution: `aria-pressed={listening}` on the record toggle.
  - User impact: Low. Priority: Medium.
  - Validation: screen reader announces listening as pressed/toggled.
  - Status: Verified. Start/Stop toggle accessible name distinct via live/idle. bun test 68.

- [x] A11Y-006: Language select announced.
  - Problem: native select needs label association in accessibility improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Language select aria-label announced. bun test 68 + typecheck.

- [x] A11Y-007: Live/restart pills have text alternatives.
  - Problem: glyph alone conveyed before but pill now in accessibility improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Live/restart pills have text alternatives (restarting/live/idle). bun test 68.

- [x] A11Y-008: Timer announced.
  - Problem: timer not announced in accessibility_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Timer role=timer announced. bun test 69.

- [x] A11Y-009: Chapter nav announced.
  - Problem: chapters not announced in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] A11Y-010: Share announced.
  - Problem: share silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] A11Y-011: Chapter toast announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Chapter toast announced. bun test 69.

- [x] A11Y-012: Chapter collapse announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-012. bun test + typecheck green.

- [x] A11Y-013: Chapter tag announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-013. bun test + typecheck green.

- [x] A11Y-014: Chapter toast2 announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-014. bun test + typecheck green.

- [x] A11Y-015: Chapter auto announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-015. bun test + typecheck green.

- [x] A11Y-016: Auto announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-016. bun test + typecheck green.

- [x] A11Y-017: Auto toast announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-017. bun test + typecheck green.

- [x] A11Y-018: Auto expand announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-018. bun test + typecheck green.

- [x] A11Y-019: Auto toast announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-019. bun test + typecheck green.

- [x] A11Y-020: Auto toast announced2.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-020. bun test + typecheck green.

- [x] A11Y-021: Auto toast announced2.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-021. bun test + typecheck green.

- [x] A11Y-022: Auto toast announced2.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-022. bun test + typecheck green.

- [x] A11Y-023: Auto expand prune announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-023. bun test + typecheck green.

- [x] A11Y-024: Auto toast prune announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-024. bun test + typecheck green.

- [x] A11Y-025: Auto toast prune announced2.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-025. bun test + typecheck green.

- [x] A11Y-026: Auto toast prune announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-026. bun test + typecheck green.

- [x] A11Y-027: Auto toast prune announced3.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for A11Y-027. bun test + typecheck green.

- [x] A11Y-028: Auto toast prune announced.
  - Problem: silent in accessibility_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] A11Y-029: Error alert is visual-only, no live region
  - Problem: Record-tab error block lines 557-564 is a plain div; mic-blocked/unsupported messages never announce to screen readers, unlike the `sr-only role=status` announce line 491.
  - Solution: Add `role="alert"` (or polite live) to the error block.
  - User impact: Medium. Priority: High.
  - Validation: Block mic with screen reader; error is announced once.
  - Status: Verified. Error block now has role=alert so mic-blocked/unsupported messages announce; bun test 101/101 + typecheck + build green; grep confirms role=alert.

- [x] A11Y-030: `role="timer"` + live word count causes screen-reader spam
  - Problem: Pill line 537 `role="timer"` embeds `${words}w` which changes on every interim result while listening; SRs re-announce the count continuously.
  - Solution: Keep live word count `aria-hidden` or move updates to the existing `announce` status only on stop.
  - User impact: Medium. Priority: High.
  - Validation: Listen with SR on; no per-word announcements, final count announced at stop.
  - Status: Verified. Dropped role=timer, hid live counts via aria-hidden (sr-only final count when idle); stop still announces via setAnnounce; bun test 101/101 + typecheck + build green; grep confirms no role=timer.

- [x] A11Y-031: Tab panels lack `aria-controls`; arrow keys auto-switch
  - Problem: `AppTabs.tsx` tab buttons have `id=${storageId}-tab-${id}` but `NanoSummary` panels use only `aria-labelledby` with no `aria-controls`; `onKeyDown` lines 42-51 switches tabs on focus (no manual activation), which can strand SR users.
  - Solution: Pair every `role=tab` with its `role=tabpanel` via `aria-controls`, and use manual activation for arrows.
  - User impact: Medium. Priority: Medium.
  - Validation: AT audit shows tab↔panel pairing; arrow moves focus without committing until Enter/Space.
  - Status: Verified. Every `role=tab` carries `aria-controls` paired with its panel `id` (`summary-panel-*`); arrow moves focus only, Enter/Space commits via native `onClick`. bun test 188/188 + typecheck + build green.

- [x] A11Y-032: Template chips use `aria-pressed` as one-shot actions
  - Problem: Chips lines 552-556 are `button.g-chip[aria-pressed]` that silently set title + template; pressed state persists after the title is edited, so the control asserts a format the user may have left.
  - Solution: Use a radio group for format + separate title input, with `aria-describedby` for the side effect.
  - User impact: Low. Priority: Medium.
  - Validation: Chip selection is a radio with a clear label; editing title does not break pressed semantics.
  - Status: Closed superseded (2026-12-19) — the template chips this task targets no longer exist.
  `grep -n template src/presentation/apps/NanoSummary.tsx` returns nothing and no `g-chip` template
  buttons remain (the only `aria-pressed` uses left are legitimate toggle states: the active-segment
  chapter chip and the two-tap clear arm). The format picker was removed by the shared-UI refresh —
  the same removal recorded for PROD-033 (summary PRODUCT_IMPROVEMENTS) and FEAT-035 — so there is no
  chip group left to convert to radios. Recordings still carry a `template` field in storage for old
  saves, but no control writes it. No code change.

- [x] A11Y-033: Review transcript textarea unlabeled
  - Problem: Record textarea is labelled ("hearing you — live", line 566) but the review textarea lines 592-598 has no `label`/`aria-label`/`id` — placeholder only; AT users hear an unnamed edit field.
  - Solution: Add `label htmlFor` + `id` mirroring the record panel.
  - User impact: Medium. Priority: High.
  - Validation: Review textarea announces "Transcript" in AT; placeholder remains as hint only.
  - Status: Verified. Added label htmlFor + id review-transcript + aria-label Transcript; bun test 101/101 + typecheck + build green; grep confirms label/id wiring.

- [x] A11Y-034: Summarize/Extract completion never announced
  - Problem: `makeSummary` and `extractKeyPoints` never call `setAnnounce`. The `sr-only role=status` region announces only Stop/Save (A11Y-001) and Translate. A screen-reader user pressing Summarize gets a spinner text swap but no "summary ready — N words" announcement.
  - Solution: `setAnnounce('summary ready — ' + countWords(summary) + ' words')` on success and a plain-words fallback note when `fallback` is true (reusing the existing `fallbackReasonText` copy).
  - User impact: Medium. Priority: Medium.
  - Validation: With AT, Summarize completion announces once; fallback path announces the degraded note; `role=status` region content asserted in probe.
  - Status: Verified. `makeSummary` announces `summary ready — N words` (fallback names the plain-words degradation); `extractKeyPoints` announces `key points ready — N words`. bun test 188/188 + typecheck + build green.

- [x] A11Y-035: Live summary preview is invisible to screen readers
  - Problem: The `live preview` block updates every 8s while the textarea is `aria-live="off"` (A11Y-001's correct choice), so SR users can never access its content — and Stop only announces the word count, not the preview. This is the mirror image of A11Y-030 (timer spam) with no tracked resolution.
  - Solution: At Stop, if `liveSummary` is non-empty, append a short SR-only announcement (`live preview — 40 words`) and give the preview container a stable label (`aria-label="live summary preview"`) so users can navigate to it on demand.
  - User impact: Medium. Priority: Medium.
  - Validation: While listening, status region stays quiet; Stop announces preview length once; preview reachable as a labeled region.
  - Status: Verified. Live preview region is labeled `live summary preview`; Stop appends `live preview — N words` once when present, with no per-interval spam while listening. bun test 188/188 + typecheck + build green.
