# Chat — Engineering Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] ENG-001: `clearActive` calls `chatService.clearAll()` then `chatRepo.saveSessions(next)` — it wipes *all* sessions then writes one back, losing every other chat if the second write fails.
  - Problem: `useChat.ts` `clearActive` does a destructive-then-reconstruct that raises data-loss risk on partial failure.
  - Solution: update the repo's single session in place via a proper `saveActive`-style method; never `clearAll` to clear one.
  - User impact: High. Priority: High.
  - Validation: clearing one session leaves all other sessions intact, even when the write is forced to fail.
  - Status: Verified.

- [ ] ENG-002: `buildContext` hardcodes `notebook.slice(-8)` and `history.slice(-6)` — an arbitrary window that silently drops both notes and turns on long chats.
  - Problem: `ChatService.ts` `buildContext` never documents the windowing, so a 50-message session loses its own early context without a trace.
  - Solution: move the window sizes to named constants, comment the lossy behavior, and include a truncated-note count in the prompt.
  - User impact: Low. Priority: Medium.
  - Validation: a 20-message session's prompt still references its opening turn (or honestly reports truncation).
  - Status: Identified.

- [x] ENG-003: The handoff `useEffect` in `NanoChat.tsx` reads and deletes `nano-hub:handoff:v1` on *mount* only, so a handoff arriving while chat is already open never applies.
  - Problem: `NanoSummary.tsx` writes the key and sets `location.hash = '#/chat'`; if the user is already on `#/chat`, the hash doesn't change and the listener never re-fires.
  - Solution: also listen to `storage` events for the key, or surface "handoff received, open chat?" instead of relying on mount.
  - User impact: Medium. Priority: High.
  - Validation: with chat already open, sending a summary note lands in the composer without a reload.
  - Status: Verified. The mount read now shares one `consumeHandoff` helper with a `storage`-event listener scoped to the handoff key, so a handoff written by another tab while chat is already open lands in the composer (and switches to the chat tab) without a reload; mount consumption and listener cleanup are unchanged. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-chat-eng003.mjs` (two same-origin pages over the local preview build — a second tab writes `nano-hub:handoff:v1` while chat stays open): composer fills with the handoff text without reload and the key is consumed — 3/3 checks passed with screenshot `.context/chat-eng003-handoff.png` read back. Committed and pushed.

- [ ] ENG-004: `sendInSession` builds the assistant message from a fallback string that echoes the user text verbatim — a privacy smell in logs and a confusing UX when the mirror answer quotes the prompt back.
  - Problem: `ChatService.ts` fallback contains `"${userText.slice(0, 140)}"`.
  - Solution: a static "on-device model isn't ready" string with the status message, never the user's text.
  - User impact: Low. Priority: Medium.
  - Validation: fallback answers never contain the user's input.
  - Status: Identified.

- [ ] ENG-005: `useChat` initial `activeId` and `sessions` each call `loadSessions()` independently — two full localStorage parses on mount that can disagree if storage changes between them.
  - Problem: `useChat.ts` lines 6/10 both read the repo in separate initializers.
  - Solution: load once into a single initializer and derive `activeId` from it.
  - User impact: Low. Priority: Medium.
  - Validation: single parse per mount (instrumented); active session always matches the list.
  - Status: Identified.
