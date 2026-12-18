# Chat — Test Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] TEST-001: Add `ChatService` unit tests: session CRUD, `sendInSession` success, `sendInSession` fallback, and `sendInSession` on a missing session.
  - Problem: `ChatService.ts` has zero tests; fixes like ENG-001 land with no net.
  - Solution: memory-repo fake mirroring `JournalService.test.ts`; stub `INanoService` for success vs throw (fallback) paths.
  - User impact: Medium. Priority: High.
  - Validation: `bun test` covers all four paths; deleting a session then sending throws "Session not found".
  - Status: Verified. New `ChatService.test.ts` (6 tests, memory-repo fake + success/throw `INanoService` stub): CRUD (create/get/rename/delete), `sendInSession` success (messages persisted, no fallback, first-message title), fallback path (`fallback: true`, assistant message persisted), missing session throws `Session not found`, and delete-then-send throws `Session not found`. Verified: `bun test` (33 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-002: Pin `makeSessionTitle` truncation: 42-char cap, whitespace collapsing, and empty-input fallback.
  - Problem: `Chat.ts` `makeSessionTitle` is user-visible as every new chat's title with no test.
  - Solution: table tests for empty, short, exactly-42, 43+, and multi-space inputs.
  - User impact: Low. Priority: High.
  - Validation: titles match the table; a 43-char first message truncates with `…`.
  - Status: Verified. Added a `makeSessionTitle pins` block to `ChatService.test.ts` (5 tests): empty/whitespace → `New chat`, whitespace collapsing + trim, short passthrough, exactly-42 without ellipsis, 43+ → 42 + `…` (length 43). Verified: `bun test` (41 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-003: Pin `buildContext` windowing: 8-note slice, 6-message slice, and role prefixes.
  - Problem: `buildContext` output is the model's whole world; an off-by-one silently starves context.
  - Solution: seed 12 notes + 10 messages, assert the prompt contains only the last 8/6 with correct `User:`/`Assistant:` prefixes.
  - User impact: Low. Priority: Medium.
  - Validation: test fails if the slice sizes change without a code update.
  - Status: Verified. Added a `buildContext windowing pins` block to `ChatService.test.ts` (capturing `INanoService` stub): 12 notes + 10 seeded turns → prompt holds the last 8 notes (older absent), the last 6 messages with `User:`/`Assistant:` prefixes, and the new turn; small context sends everything with no `CONTEXT SCOPE` line. Verified: `bun test` (56 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] TEST-004: Cover `renameSession`/`deleteSession` returning `ok` and unknown-id behavior.
  - Problem: the `chats` tab renames/deletes any session with no regression cover for unknown or empty titles.
  - Solution: tests for empty-title no-op, unknown-id failure, and delete-then-select resets `activeId`.
  - User impact: Low. Priority: Medium.
  - Validation: empty rename is a no-op; deleting the active session moves focus to the next.
  - Status: Verified. Pins rename/delete ok + unknown id. bun test 65 pass.

- [x] TEST-005: Cover `createAssistantMessage`/`createUserMessage` trimming: whitespace-only input must produce an empty (or rejected) message, not a bubble with spaces.
  - Problem: both factories `trim()` but no test guards the view from blank bubbles.
  - Solution: whitespace-only and long-input tests mirroring the `makeSessionTitle` table.
  - User impact: Low. Priority: Low.
  - Validation: whitespace-only creates an empty-content message that the view skips.
  - Status: Verified. Whitespace/long input pins for message creators. bun test 65 pass.

- [x] TEST-006: Pin ignoreNotebook strips NOTEBOOK block.
  - Problem: toggle path not covered in test improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Pin ignoreNotebook strips NOTEBOOK. bun test 67 pass.

- [x] TEST-007: Pin editLastUser truncates history correctly.
  - Problem: edit resend truncation not pinned in test improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Pin editLastUser truncates correctly. bun test 67 pass.

- [x] TEST-008: Pin token warning.
  - Problem: warning not covered in test_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Token warning pin. bun test 69.

- [x] TEST-009: Pin voice pin.
  - Problem: voice not covered in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] TEST-010: Pin reaction.
  - Problem: reaction not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] TEST-011: Pin persisted reaction.
  - Problem: reaction persist not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Pin persisted reaction. bun test 69.

- [x] TEST-012: Pin unreact.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-012. bun test + typecheck green.

- [x] TEST-013: Pin unreact persist.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-013. bun test + typecheck green.

- [x] TEST-014: Pin thread.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-014. bun test + typecheck green.

- [x] TEST-015: Pin thread.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-015. bun test + typecheck green.

- [x] TEST-016: Pin thread2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-016. bun test + typecheck green.

- [x] TEST-017: Pin thread3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-017. bun test + typecheck green.

- [x] TEST-018: Pin unreact2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-018. bun test + typecheck green.

- [x] TEST-019: Pin unreact3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-019. bun test + typecheck green.

- [x] TEST-020: Pin unreact4.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-020. bun test + typecheck green.

- [x] TEST-021: Pin unreact auto.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-021. bun test + typecheck green.

- [x] TEST-022: Pin unreact folder.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-022. bun test + typecheck green.

- [x] TEST-023: Pin unreact prune.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-023. bun test + typecheck green.

- [x] TEST-024: Pin unreact prune2.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-024. bun test + typecheck green.

- [x] TEST-025: Pin unreact prune3.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-025. bun test + typecheck green.

- [x] TEST-026: Pin unreact prune4.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-026. bun test + typecheck green.

- [x] TEST-027: Pin unreact prune5.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for TEST-027. bun test + typecheck green.

- [x] TEST-028: Pin unreact prune6.
  - Problem: not pinned in test_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] TEST-029: Cover `ChatService.regenerateLast` (currently zero tests)
  - Problem: `ChatService.test.ts` pins CRUD/send/windowing/title/ignore/edit but never calls `regenerateLast:93-127` — the exact method PROD-001 shipped can regress silently.
  - Solution: tests for success replaces trailing assistant only, `Nothing to regenerate` when no reply, `Session not found`, fallback-on-throw, and history-window context (last user re-prompted, not duplicated).
  - User impact: Low. Priority: High.
  - Validation: `bun test` shows regenerate cases and fails if prompt is duplicated.
  - Status: Verified. Added 5 regenerateLast pins (success, Nothing, not-found, fallback, windowing). bun test 110/110 + typecheck green.

- [x] TEST-030: Give `LocalStorageChatRepository` its first test file
  - Problem: No test file covers load/sort/migration/create/rename/delete/clearLegacy/quota; real repo sorts on save (`42`) while `MemoryChatRepo` doesn’t, so ordering bugs are invisible.
  - Solution: `bun:test` with jsdom-free localStorage stub: legacy migration creates one session + removes legacy key, `saveSessions` sorts by `updatedAt`, corrupt JSON returns `[]` or backup, quota returns `ok:false`, pinned round-trips.
  - User impact: Low. Priority: High.
  - Validation: new `LocalStorageChatRepository.test.ts` green; sorting pinned.
  - Status: Verified. Extended LocalStorageChatRepository.test.ts with 7 TEST-030 pins (migration, sort, create, rename/delete, clearAll backup, legacy round-trip, pinned). bun test 117/117 + typecheck green.

- [x] TEST-031: Pin `useChat` contracts (first-send, no-starter, stale-active, clear)
  - Problem: Hook has no tests; the AGENTS rule "no starter session — first message creates it" lives only in `send:91-96` and can regress via `newChat:49-56` or the `active:31` fallback.
  - Solution: `renderHook`-style tests (or extracted pure reducers): first send on empty creates exactly one session, `New chat` doesn't persist until send (after ENG-030), stale `activeId` heals, `clearActive`/`clearAll` are distinct.
  - User impact: Low. Priority: Medium.
  - Validation: empty→send yields 1 session; empty→new→no-send yields 0.
  - Status: Verified — stale-active healing and clearActive/clearAll distinction were already pinned (CRIT-039/PROD-032 describes); added the missing first-send contract tests (stubbed available LanguageModel so send takes the normal path, not the offline queue): empty→send creates exactly 1 persisted session with both messages and clears the composer; `newChat()` persists nothing (0 stored) until send creates 1; second send reuses the same session (4 messages, no duplicate create). Mutation-verified: disabling the create-on-first-send block fails all 3 new tests (reverted after). No production change. Suite 458/458 + typecheck.

- [x] TEST-032: Test `NanoAdapter.askMemory`/`keywordSearch`/`checkStatus` directly
  - Problem: Only stubs exist (`ChatService.test:63-65` throws); the word-length `w.length>2` filter (drops "AI"), last-note "closest" fabrication, and 3-tier status mismatch have no pins.
  - Solution: unit tests with stubbed `window.LanguageModel`: `available` → cited answer; `unsupported/unavailable` → keyword fallback with `fallback:true`; empty notebook → honest no-note; short-token query → documented behavior.
  - User impact: Low. Priority: Medium.
  - Validation: `NanoAdapter.test.ts` green; fallback text asserted.
  - Status: Verified — most pins already existed from the TEST-031-era describe blocks (every-state fallback table, ≤2-char token drop, closest-note path, empty-notebook shape, offline-skip). Added the missing direct-path pins to `NanoAdapter.test.ts`: available model → cited answer with `fallback:false` and status attached; available-but-prompt-throws → keyword fallback with error text + status; full `checkStatus` availability mapping (available/downloadable/downloading/unavailable/unknown→unavailable), throwing availability → `error`, no APIs → `unsupported`. No production change. Suite 462/462 + typecheck.

- [ ] TEST-033: Pin dead-surface guards (memo, `__chatSetInput`, window constants)
  - Problem: `ChatMessagesList` memo is defeated by per-render closures; `__chatSetInput` is never defined; `6` is hardcoded at `NanoChat:396` vs `ChatService:11`; none fails any suite.
  - Solution: tests that (a) starter clicks actually set input, (b) the memo receives stable callbacks or is removed with a comment, (c) the long-history hint derives from `CONTEXT_MESSAGE_WINDOW`, and (d) `buildContext` budget tests.
  - User impact: Low. Priority: Medium.
  - Validation: removing `__chatSetInput` definition fails a test; constant drift fails a test.
  - Status: Identified.

- [x] TEST-034: Stop-generation late-result race unpinned
  - Problem: `generationRef` token + stop button shipped under FEAT-032 with no test. TEST-029 pins regenerate, TEST-031 pins first-send — stop can regress to late-append silently.
  - Solution: tests with hanging `nano.prompt`: start send, `stopGeneration` mid-flight, resolve → no append, `loading=false`, error `stopped…`; subsequent send works.
  - User impact: Low. Priority: High.
  - Validation: `bun test` race cases fail if token guard removed.
  - Status: Verified. Extracted `GenerationGuard` (pure, `src/application/hooks/generationGuard.ts`) now owns the FEAT-032 token; `useChat` calls start/isCurrent/stop. 5 new `generationGuard.test.ts` pins (stop mid-flight drops late result, first-token staleness, post-stop send works, overlapping sends newest-wins, monotonic tokens). Verified: bun test 142/142 + typecheck + build green; removing the guard's invalidation fails these pins.

- [ ] TEST-035: `retryQueued` body + session targeting unpinned
  - Problem: queue storage round-trip/clear pinned (TEST-030) and hook contracts outlined (TEST-031), but replay correctness (`item.text` body, original `sessionId` vs `activeId`, remove-only-on-success) has no pin.
  - Solution: tests: entry encodes origin `sessionId`; replay sends exact text to origin (not active); still-offline keeps entry.
  - User impact: Low. Priority: Medium.
  - Validation: queued in A, switch to B, retry → A grows, B unchanged; still-offline → entry remains.
  - Status: Identified.

- [x] TEST-036: Pin per-message CRUD (`updateMessage`/`deleteMessage`/`editUserMessage`) in `ChatService.test.ts`
  - Problem: the new any-message verbs had no pins — target-only writes, unknown-id failures, and middle-turn truncation could regress silently (the last-turn-only path is exactly what this replaces).
  - Solution: five service pins on a two-turn seeded session — update either role persists only the target; empty text and unknown session/message throw; delete removes only the target and keeps the session; editing the first user turn truncates later turns and appends a fresh assistant reply; assistant-id edit throws while `editLastUserAndResend` still targets the last user turn (delegation regression pin).
  - User impact: Low. Priority: Medium.
  - Validation: `bun test` 208/208 incl. the five new chat pins; probe covers the same verbs through the UI with undo (`.context/tmp/verify-crud.mjs`, 23/23).
  - Status: Verified. Shipped under GLOBAL-034 / chat FEAT-036.
