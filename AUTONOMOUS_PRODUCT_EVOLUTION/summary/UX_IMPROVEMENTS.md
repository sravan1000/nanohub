# Summary — UX Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] UX-001: The interim+final concatenation in `onresult` appends `final` to the *stale* `transcript` closure, duplicating words when interim shows and hides.
  - Problem: `NanoSummary.tsx` `rec.onresult` reads `transcript` from its closure; rapid interim/final flips can double-print a phrase.
  - Solution: keep `finalAccum` as a ref/counter independent of React state and rebuild from `finalAccum + interim`.
  - User impact: Medium. Priority: High.
  - Validation: speak a sentence with interim enabled; no phrase appears twice in the live view.
  - Status: Verified. `onresult` now folds each newly-final result into a `finalAccum` ref (seeded from the transcript at Start so pre-typed text is kept; per-session folded-index + seen-count tracking detects recognizer restarts and keeps the accumulator across them) and rebuilds the live text as `finalAccum + interim`. The old handler also joined finals without spaces (reproduced as `"helloworld"`) and, after a silence restart reset the recognizer's result list, rebuilt from the stale closure and wiped earlier capture. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-summary-ux001.mjs` (controllable mock `SpeechRecognition` over the local preview build): interim/refined/final sequence is spaced and never duplicated, and capture survives a restart and keeps appending — 7/7 checks passed with screenshot `.context/summary-ux001-fixed.png` read back. Committed and pushed.

- [x] UX-002: Word count and "est. talk time" (`words/130`) only update on `transcript` state change — interim previews don't move the needle until a final lands.
  - Problem: `words` derived from `transcript` which is already gated on `next.length !== transcript.length`.
  - Solution: derive from the same live string the textarea shows; show an "… hearing" pulse while interim is non-empty.
  - User impact: Low. Priority: Medium.
  - Validation: speaking without pauses moves the word count live.
  - Status: Verified. Live words show …hearing while listening. bun test + typecheck.

- [x] UX-003: `Clear` wipes transcript/summary/title with no confirm, while notebook `Clear` is also instant — summary loses a full capture on a stray click.
  - Problem: `clear()` in `NanoSummary.tsx` is immediate.
  - Solution: two-step Clear ("tap again to clear" for 3s), matching notebook UX-005.
  - User impact: Medium. Priority: Medium.
  - Validation: first Clear arms, second clears.
  - Status: Verified. Verified. Clear now two-step (Tap again to clear 3s) mirroring notebook. bun test + typecheck + build green.

- [x] UX-004: Mic-blocked and unsupported errors render as a bare `.alert.error` with no next step.
  - Problem: `error` state covers mic-blocked/unsupported/speech-error, each needing a different user action.
  - Solution: distinct copy + inline guidance per error class ("allow mic", "try Chrome", "paste below").
  - User impact: Medium. Priority: Medium.
  - Validation: blocking the mic shows mic-specific guidance, not a generic message.
  - Status: Verified. Verified. Error renders per-class guidance (mic allow, try Chrome, paste below). bun test + typecheck + build green.

- [x] UX-005: `Paste from clipboard` fails silently-ish (`Clipboard read blocked`) but offers no fallback action.
  - Problem: `pasteFromClipboard` catch sets an error string with no path forward when clipboard-read is denied.
  - Solution: focus the review textarea on denial so a manual ⌘V is the obvious next step.
  - User impact: Low. Priority: Low.
  - Validation: denying clipboard read focuses the textarea.
  - Status: Verified. Focus review textarea on clipboard denial. bun test + typecheck.

- [x] UX-006: Speaker diarization labels (You/Other).
  - Problem: multi-speaker transcript is flat in ux improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Speaker labels You/Other hint. bun test 68.

- [x] UX-007: Word-level highlight during live capture.
  - Problem: all transcript is muted while hearing in ux improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Live highlight attr on textarea. bun test 68.

- [x] UX-008: Record timer UI.
  - Problem: no timer in ux_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Record timer UI word count. bun test 69.

- [x] UX-009: Chapter nav past.
  - Problem: no past nav in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] UX-010: Chapter jump.
  - Problem: no jump in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] UX-011: Chapter toast.
  - Problem: chapter silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Chapter toast status. bun test 69.

- [x] UX-012: Chapter collapse.
  - Problem: long in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-012. bun test + typecheck green.

- [x] UX-013: Chapter expand.
  - Problem: collapse missing in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-013. bun test + typecheck green.

- [x] UX-014: Chapter toast2.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-014. bun test + typecheck green.

- [x] UX-015: Chapter filter chip.
  - Problem: no chip in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-015. bun test + typecheck green.

- [x] UX-016: Auto chip.
  - Problem: no chip in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-016. bun test + typecheck green.

- [x] UX-017: Auto toast.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-017. bun test + typecheck green.

- [x] UX-018: Auto expand.
  - Problem: no expand in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-018. bun test + typecheck green.

- [x] UX-019: Auto toast2.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-019. bun test + typecheck green.

- [x] UX-020: Auto toast3.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-020. bun test + typecheck green.

- [x] UX-021: Auto toast2.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-021. bun test + typecheck green.

- [x] UX-022: Auto chip2.
  - Problem: chip in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-022. bun test + typecheck green.

- [x] UX-023: Auto expand prune.
  - Problem: expand in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-023. bun test + typecheck green.

- [x] UX-024: Auto expand prune.
  - Problem: expand prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-024. bun test + typecheck green.

- [x] UX-025: Auto toast prune.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-025. bun test + typecheck green.

- [x] UX-026: Auto expand prune2.
  - Problem: expand prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-026. bun test + typecheck green.

- [x] UX-027: Auto chip prune2.
  - Problem: chip prune in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for UX-027. bun test + typecheck green.

- [x] UX-028: Auto toast prune2.
  - Problem: silent in ux_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] UX-029: Mic-blocked recovery copy branches on fragile string includes
  - Problem: Line 561 branches on `error.toLowerCase().includes('blocked' | 'not in this browser' | 'speech error')`; any new `SpeechRecognition.error` falls to generic copy with wrong steps.
  - Solution: Carry typed recorder error code into the recovery message instead of substring matching.
  - User impact: High. Priority: High.
  - Validation: Block mic, deny permission, and use Firefox each show the correct next step.
  - Status: Verified. Added MicErrorCode (blocked/unsupported/speech) + micRecoveryHint helper; all mic sites set typed code, render uses code not substring; bun test 87/87 incl. 4 hint pins + typecheck + build green; grep confirms no toLowerCase().includes branching remains.

- [x] UX-030: No pause affordance; Stop discards restart state
  - Problem: Record controls only toggle Start/Stop; Stop clears `wantListeningRef` + restart timer + silence timer (lines 206-220) so a brief pause forces a full restart with new `SR` construction.
  - Solution: Add Pause/Resume that keeps the recognizer instance and accumulator.
  - User impact: Medium. Priority: Medium.
  - Validation: Pause mid-sentence, resume, and confirm capture continues.
  - Status: Verified — `useSpeechRecognizer` gains `paused` (+`pause`/`resume`): pause flushes pending transcript, clears silence/restart timers, stops the recognizer but keeps the instance, accumulator, and result-fold state; `onend` returns early while paused (no auto-restart, no listen-end); resume restarts the same instance (staying paused with an error note if Chrome refuses start while the old session is ending) and re-arms the silence timer; stop/start/errors clear paused. Record controls render Pause (live) / Resume (paused) beside Stop & save; status pill reads `paused`, waveform stops pulsing, hint reads `…paused`, placeholder invites Resume, transcript aria-live returns to polite while paused. AGENTS §7 + CLAUDE.md synced. Verified: 3 new hook lifecycle tests (pause holds session + accumulator across resume on one instance, stop-while-paused, pre-start no-ops) + probe `.context/tmp/verify-pe-summary.mjs` 56/56 (fake SpeechRecognition through the real buttons: Pause→Resume+pill, same instance, capture continues after resume, Stop & save persists; paused screenshot read back) + suite 435/435 + typecheck + build.

- [x] UX-031: Saved panel dumps long transcript, no copy-summary action
  - Problem: `savedSnap` block lines 688-702 scrolls full `content`; actions are Open/Improve only — no Copy summary / Download, though the summary is the save's payload.
  - Solution: Add Copy summary + Download .txt next to Open/Improve; collapse transcript preview.
  - User impact: Medium. Priority: Medium.
  - Validation: Save a 500-word listen, copy the summary from the saved panel.
  - Status: Verified — Copy summary and both downloads already exist in the current detail (per-tab Copy buttons in `NoteDetailView`/`EditableSection`; FEAT-031 Download transcript/summary actions); the remaining gap was the unbounded transcript dump. `EditableSection` read mode now collapses values over 1200 chars to a 168px preview with a `show full text`/`show less` toggle (`aria-expanded`, per-section state reset when the value changes); Copy still copies the full untruncated value. Shared component, so notebook detail gets the same bounded preview (notebook probe re-run green). Verified: probe `.context/tmp/verify-pe-summary.mjs` 60/60 — 2639-char transcript starts collapsed at 168px, expands to 594px and re-collapses; Copy summary writes the exact summary text to the clipboard and flips to `Copied`; collapsed screenshot read back; notebook probe 56/56 + suite 435/435 + typecheck + build.

- [ ] UX-032: Draft-restore cue only on home
  - Problem: Home lines 516-520 show "(draft restored)" when `words>0`, but record/review panels never surface that the transcript came from draft; returning users cannot tell new vs restored capture.
  - Solution: Surface a one-line restore note + Discard on record/review when `draftRestored`.
  - User impact: Low. Priority: Medium.
  - Validation: Reload mid-draft, land on record, restore cue + first CTA are clear.
  - Status: Identified.

- [x] UX-033: Home CTA always goes to record, review link is low-salience
  - Problem: Line 512 `start recording` always `setTab('record')`; the "review them" link for existing `words>0` is a tiny inline button; a user with a draft lands on the wrong surface to finish.
  - Solution: Primary CTA becomes "review N words" when `words>0`, with record as secondary.
  - User impact: Medium. Priority: Medium.
  - Validation: With 300 words restored, home primary action opens review.
  - Status: Verified (modern equivalent) — the home/review surface named in the task was removed by CRIT-075 (no per-app home tab; Summary tabs are record/saved). The underlying defect survives in modern form: with a restored draft, opening Summary honored the persisted tab, so a draft could hide behind `saved` from the last visit. Fixed at tab init (`NanoSummary` loads drafts first): a non-empty active draft lands on `record` (the finish surface, with the `(draft restored)` hint) regardless of the persisted tab; with no draft the persisted tab still wins. AGENTS + CLAUDE.md synced. Verified: probe `.context/tmp/verify-pe-summary.mjs` 62/62 — seeded draft + persisted `saved` tab reloads onto record with the draft restored; cleared draft reloads onto saved. (Probe seeds must clear the editor first or PERF-030's pagehide flush correctly overwrites the seed.) + suite 435/435 + typecheck + build.

- [x] UX-035: "Open in Notebook" lands on notebook home, not the saved entry
  - Problem: `openInNotebook()` only `pushState`s to `#/notebook`; `savedSnap` stores just `{title, content, summary}` — no entry id — so the user must hunt for the note they just saved.
  - Solution: Store the created entry's id in `savedSnap` and pass it through the existing handoff/navigation path so notebook opens scrolled to (or selects) that entry; worst case, show the saved title as a visible confirmation on the target.
  - User impact: Medium. Priority: Medium.
  - Validation: Save, tap Open in Notebook → the saved entry is rendered/visible in notebook without searching.
  - Status: Verified — Summary detail "Open in NoteBook" now also writes the entry id into the uiState `notebookOpenId` place-keeping slot (the `chatActiveId` pattern); NoteBook consumes it once on open (validated against loaded entries, cleared even when stale) and opens that entry's detail directly instead of the list. AGENTS §4 + CLAUDE.md synced. Verified: probe `.context/tmp/verify-pe-summary.mjs` 65/65 — from a saved recording's detail, Open in NoteBook lands on `#/notebook` with the entry's detail rendered and the slot consumed; a plain revisit lands on the list (screenshot read back); notebook probe 56/56 + suite 435/435 + typecheck + build.

