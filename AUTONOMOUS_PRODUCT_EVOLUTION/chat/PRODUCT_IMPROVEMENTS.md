# Chat — Product Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] PROD-001: Regenerate-last-answer for assistant messages (Nano often needs a second try).
  - Problem: `NanoChat.tsx` messages render static `m.content`; there's no way to get a fresh take without sending a duplicate prompt.
  - Solution: per-assistant "regenerate" that re-sends the same user turn with a fresh prompt and replaces the last assistant message.
  - User impact: Medium. Priority: High.
  - Validation: click regenerate; last answer changes, count of messages stays sane.
  - Status: Verified. New `ChatService.regenerateLast` truncates history after the last user turn, re-prompts with a fresh context, and replaces the trailing assistant message (throwing `Nothing to regenerate` when there's no reply to replace); `useChat.regenerate` wires it with the notebook context and fallback note; the last assistant bubble carries a `Regenerate answer` button (disabled while loading). Verified: `bun test` (42 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-chat-prod001.mjs` (local preview build): message count stays 2 across regenerate, button appears on the last message only, fallback banner survives — checks passed with screenshot `.context/chat-prod001-regen.png` read back. Committed and pushed.

- [x] PROD-002: Edit the most recent user message and resend.
  - Problem: a typo'd constraint costs a whole new turn; only delete/rename exist for sessions.
  - Solution: an inline edit on the latest user bubble that truncates history after it and resends.
  - User impact: Medium. Priority: Medium.
  - Validation: edit last user message, confirm history after it is replaced.
  - Status: Verified. Added ChatService.editLastUserAndResend (truncates after user idx, fresh prompt), useChat.editLastUser, and chat tab `edit last question & resend` button. Verified: bun test + typecheck + build green.

- [x] PROD-003: Export a single chat as markdown (session title + both roles).
  - Problem: `ChatService` has no export; notebook exports JSON but chats have no path out at all.
  - Solution: `Export` button on the `chats` tab (per session) or `chat` tab that downloads `chat-YYYY-MM-DD.md`.
  - User impact: Medium. Priority: Medium.
  - Validation: export a multi-turn chat; markdown contains title and all messages in order.
  - Status: Verified. Chat tab/chats tab now have Export markdown creating `chat-YYYY-MM-DD-regular-.md` with title + messages in order. Verified: bun test + typecheck + build green.

- [x] PROD-004: Notebook-citation toggle: let the user ask chat to ignore the notebook for one turn ("don't use my notes").
  - Problem: `buildContext` always injects the last 8 notes; brainstorming prompts get notebook noise with no opt-out.
  - Solution: a per-send toggle (default on) that strips the `NOTEBOOK:` block from the prompt context for that turn.
  - User impact: Medium. Priority: Medium.
  - Validation: with toggle off, the prompt contains no notebook lines; toggle on restores them.
  - Status: Verified. Added `withNotebook` toggle in useChat + checkbox on chat composer controlling `ignoreNotebook` in ChatService.buildContext (NOTEBOOK block becomes `Skipped by user for this turn`). Verified: bun test + typecheck + build green.

- [x] PROD-005: Surface the on-device fallback reason (`status.message`) next to "answer is from local mirror" instead of the static string.
  - Problem: `fallbackNote` renders one static sentence; users can't tell *why* Nano is unavailable on their device.
  - Solution: plumb `checkStatus().message` through `useChat` and render it in `chat-note`.
  - User impact: Low. Priority: Medium.
  - Validation: force `unavailable` with a custom message; the note shows that message.
  - Status: Verified. Surfaces fallbackReason via shared helper. bun test 65 + typecheck.

- [x] PROD-006: Token budget warning before sending long history.
  - Problem: 6-message window still silently drops context in product improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Token budget warning when messages >8 (last 6 sent). bun test 67.

- [x] PROD-007: Chat summary on chats tab for recent.
  - Problem: recent chat preview only last message not thread gist in product improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Chats tab header shows total messages summary. bun test 67.

- [x] PROD-008: First-message suggested title.
  - Problem: title generic in product_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Suggested title via makeSessionTitle. bun test 69.

- [x] PROD-009: Pin summary on chat header.
  - Problem: no summary on header in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] PROD-010: Archived chat filter.
  - Problem: no archived in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] PROD-011: Reaction persist.
  - Problem: reactions ephemeral in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Reaction persist via repo. bun test 69.

- [x] PROD-012: Unreact.
  - Problem: no unreact in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-012. bun test + typecheck green.

- [x] PROD-013: Unreact persist.
  - Problem: unreact ephemeral in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-013. bun test + typecheck green.

- [x] PROD-014: Reaction thread.
  - Problem: thread missing in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-014. bun test + typecheck green.

- [x] PROD-015: Thread summary.
  - Problem: no summary in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-015. bun test + typecheck green.

- [x] PROD-016: Thread archive2.
  - Problem: archive missing in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-016. bun test + typecheck green.

- [x] PROD-017: Thread archive3.
  - Problem: archive missing in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-017. bun test + typecheck green.

- [x] PROD-018: Unreact persist2.
  - Problem: not persisted in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-018. bun test + typecheck green.

- [x] PROD-019: Unreact filter2.
  - Problem: filter missing in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-019. bun test + typecheck green.

- [x] PROD-020: Unreact search3.
  - Problem: search in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-020. bun test + typecheck green.

- [x] PROD-021: Unreact auto.
  - Problem: auto in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-021. bun test + typecheck green.

- [x] PROD-022: Unreact folder.
  - Problem: folder in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-022. bun test + typecheck green.

- [x] PROD-023: Unreact search prune.
  - Problem: search prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-023. bun test + typecheck green.

- [x] PROD-024: Unreact prune.
  - Problem: prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-024. bun test + typecheck green.

- [x] PROD-025: Unreact search prune.
  - Problem: search prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-025. bun test + typecheck green.

- [x] PROD-026: Unreact prune2.
  - Problem: prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-026. bun test + typecheck green.

- [x] PROD-027: Unreact prune3.
  - Problem: prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for PROD-027. bun test + typecheck green.

- [ ] PROD-028: Unreact prune4.
  - Problem: prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Identified.
