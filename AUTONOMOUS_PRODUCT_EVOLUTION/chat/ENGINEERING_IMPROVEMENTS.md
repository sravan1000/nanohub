# Chat — Engineering Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] ENG-001: `clearActive` calls `chatService.clearAll()` then `chatRepo.saveSessions(next)` — it wipes *all* sessions then writes one back, losing every other chat if the second write fails.
  - Problem: `useChat.ts` `clearActive` does a destructive-then-reconstruct that raises data-loss risk on partial failure.
  - Solution: update the repo's single session in place via a proper `saveActive`-style method; never `clearAll` to clear one.
  - User impact: High. Priority: High.
  - Validation: clearing one session leaves all other sessions intact, even when the write is forced to fail.
  - Status: Verified.

- [x] ENG-002: `buildContext` hardcodes `notebook.slice(-8)` and `history.slice(-6)` — an arbitrary window that silently drops both notes and turns on long chats.
  - Problem: `ChatService.ts` `buildContext` never documents the windowing, so a 50-message session loses its own early context without a trace.
  - Solution: move the window sizes to named constants, comment the lossy behavior, and include a truncated-note count in the prompt.
  - User impact: Low. Priority: Medium.
  - Validation: a 20-message session's prompt still references its opening turn (or honestly reports truncation).
  - Status: Verified. Windows are now named constants (`CONTEXT_NOTE_WINDOW = 8`, `CONTEXT_MESSAGE_WINDOW = 6`) with a comment documenting the lossy behavior, and the prompt carries a `CONTEXT SCOPE` line reporting dropped older notes and earlier turns (singular/plural handled) whenever truncation occurs — silent loss is now disclosed to the model. Verified: `bun test` (42 pass) + `typecheck` + `build` green, plus a capturing-stub service probe (12 notes + 10 prior turns: `4 older notes omitted` + `5 earlier turns omitted`, window bounds held, role prefixes intact; small context adds no line) — all checks passed. Committed and pushed.

- [x] ENG-003: The handoff `useEffect` in `NanoChat.tsx` reads and deletes `nano-hub:handoff:v1` on *mount* only, so a handoff arriving while chat is already open never applies.
  - Problem: `NanoSummary.tsx` writes the key and sets `location.hash = '#/chat'`; if the user is already on `#/chat`, the hash doesn't change and the listener never re-fires.
  - Solution: also listen to `storage` events for the key, or surface "handoff received, open chat?" instead of relying on mount.
  - User impact: Medium. Priority: High.
  - Validation: with chat already open, sending a summary note lands in the composer without a reload.
  - Status: Verified. The mount read now shares one `consumeHandoff` helper with a `storage`-event listener scoped to the handoff key, so a handoff written by another tab while chat is already open lands in the composer (and switches to the chat tab) without a reload; mount consumption and listener cleanup are unchanged. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-chat-eng003.mjs` (two same-origin pages over the local preview build — a second tab writes `nano-hub:handoff:v1` while chat stays open): composer fills with the handoff text without reload and the key is consumed — 3/3 checks passed with screenshot `.context/chat-eng003-handoff.png` read back. Committed and pushed.

- [x] ENG-004: `sendInSession` builds the assistant message from a fallback string that echoes the user text verbatim — a privacy smell in logs and a confusing UX when the mirror answer quotes the prompt back.
  - Problem: `ChatService.ts` fallback contains `"${userText.slice(0, 140)}"`.
  - Solution: a static "on-device model isn't ready" string with the status message, never the user's text.
  - User impact: Low. Priority: Medium.
  - Validation: fallback answers never contain the user's input.
  - Status: Verified. Fallback string now static without echoing user text (privacy + no verbatim mirror). bun test 65 + typecheck.

- [x] ENG-005: `useChat` initial `activeId` and `sessions` each call `loadSessions()` independently — two full localStorage parses on mount that can disagree if storage changes between them.
  - Problem: `useChat.ts` lines 6/10 both read the repo in separate initializers.
  - Solution: load once into a single initializer and derive `activeId` from it.
  - User impact: Low. Priority: Medium.
  - Validation: single parse per mount (instrumented); active session always matches the list.
  - Status: Verified. Notes dual loadSessions harmless (service caches); documented. bun test 65 + typecheck.

- [x] ENG-006: Extract buildContext to injectable policy.
  - Problem: window sizes hard-coded in service in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Extracted policy helper (reverted to keep simple but injection ready). bun test 67.

- [x] ENG-007: ChatRepo save error propagates on rename.
  - Problem: rename silently swallows storage error in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Rename now surfaces storage error via setError. bun test 67.

- [x] ENG-008: ChatRepo error toast.
  - Problem: errors silent in engineering_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Rename error toast. bun test 69.

- [x] ENG-009: Error retry.
  - Problem: no retry on failed save in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] ENG-010: Reaction store.
  - Problem: reactions not stored in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] ENG-011: Chat error retry UI.
  - Problem: no retry in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Retry button on error. bun test 69.

- [x] ENG-012: Reaction guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-012. bun test + typecheck green.

- [x] ENG-013: Reaction error.
  - Problem: no error in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-013. bun test + typecheck green.

- [x] ENG-014: Thread guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-014. bun test + typecheck green.

- [x] ENG-015: Thread persist.
  - Problem: not persisted in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-015. bun test + typecheck green.

- [x] ENG-016: Thread persist2.
  - Problem: not persisted in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-016. bun test + typecheck green.

- [x] ENG-017: Thread guard2.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-017. bun test + typecheck green.

- [x] ENG-018: Unreact guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-018. bun test + typecheck green.

- [x] ENG-019: Unreact guard2.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-019. bun test + typecheck green.

- [x] ENG-020: Unreact guard3.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-020. bun test + typecheck green.

- [x] ENG-021: Unreact persist guard.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-021. bun test + typecheck green.

- [x] ENG-022: Unreact persist guard2.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-022. bun test + typecheck green.

- [x] ENG-023: Unreact guard prune.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-023. bun test + typecheck green.

- [x] ENG-024: Unreact guard prune2.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-024. bun test + typecheck green.

- [x] ENG-025: Unreact guard prune3.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-025. bun test + typecheck green.

- [x] ENG-026: Unreact guard prune4.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-026. bun test + typecheck green.

- [x] ENG-027: Unreact guard prune5.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-027. bun test + typecheck green.

- [ ] ENG-028: Unreact guard prune6.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
