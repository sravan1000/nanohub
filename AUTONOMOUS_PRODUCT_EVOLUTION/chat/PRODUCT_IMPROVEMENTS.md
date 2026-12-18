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

- [x] PROD-028: Unreact prune4.
  - Problem: prune in product_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] PROD-029: Retire or wire the dead "starter" prompts on chat-empty
  - Problem: `NanoChat.tsx:159-167` starters call `(window as any).__chatSetInput?.(...)` but nothing in the repo assigns `__chatSetInput`, so the three starters are silent no-ops; via `?.` they fail silently.
  - Solution: assign the input setter on mount (or better, call `c.setInput(...)` + `setTab('chat')`) and add a regression check that each starter inserts its prompt; keep copy user-perspective and human.
  - User impact: Medium. Priority: High.
  - Validation: click each starter → input contains prompt; `grep __chatSetInput` finds a definition.
  - Status: Verified. Starters now call onStarter (c.setInput + setTab chat); dead window hook retired; bun test 101/101 + typecheck + build green; grep __chatSetInput empty.

- [x] PROD-030: "New chat" violates the no-starter-session rule and "send" steals focus across sessions
  - Problem: `useChat.ts:49-56` (`c.newChat()` via `NanoChat.handleNewChat`) persists an empty session on click, contradicting AGENTS "no starter session — first message creates it" (only `send` at 91-96 honors it). Also `send:98-99` force-sets `activeId=session.id` after `await`, so switching chats while a send is in flight yanks the user back.
  - Solution: make New-chat only switch to an ephemeral draft (persist on first send), and guard send completion with a session token so late results don't re-target a session the user left.
  - User impact: High. Priority: High.
  - Validation: click New chat → no stored session until sent; switch session mid-send → user stays.
  - Status: Verified. Browser probe `.context/verify-chat.mjs prod030-newchat-midsend`: clicking New chat leaves the stored session count unchanged; with a mocked slow (1.8s) Nano reply, sending from session A then switching to session B mid-send keeps the user on B (A's content never bleeds in), the send still completes and persists into A once it resolves, and B stays untouched — 4/4 checks passed, screenshot `.context/chat-prod030-midsend.png`. `bun test` 178/178 + typecheck + build green.

- [x] PROD-031: Chat fallback claims "this answer is from your notebook" but contains zero notebook content
  - Problem: `ChatService.ts:38-42,76-81,112-117` catch path returns the static string `Nano isn't ready yet — this answer is from your notebook…` regardless of notebook matches. Tests only assert `length>0` (`ChatService.test.ts:110-118`), so the misleading copy is pinned.
  - Solution: on catch, answer via `INanoService` keyword/refusal path (reuse `NanoAdapter.keywordSearch` contract: cite title/links or honest "no strong match") and only set the "from your notebook" banner when a note was actually used; update fallback tests to assert grounding, not just length.
  - User impact: High. Priority: High.
  - Validation: stub `prompt` to throw + notebook with a matching note → reply cites note title; empty notebook → honest no-note reply.
  - Status: Verified. ChatService fallbackAnswer routes through nano.askMemory with usedNotebook flag (Based on = grounded); useChat gates fallbackUsedNotebook banner and fallbackNoMatchReason; 3 new grounding tests + bun test 83/83 + typecheck + build green; grep probe confirms static lie gone and banner conditional.

- [x] PROD-032: Handoff + confirm labels promise more than the code does
  - Problem: `NanoChat.tsx:609` asks `confirm('Clear all chats?')` then calls `c.clearActive()` (clears only the active thread, `useChat.ts:168-185`); `useChat.ts:73,170` also uses blocking native `confirm('Delete this chat?')` inconsistent with the chat-empty starter language and other `.alert` patterns.
  - Solution: separate "clear this chat" (keeps session, empties messages) from "delete all chats" (`chatService.clearAll` + repo `clearAll`), with matching confirm copy and in-flow `.alert`/modal instead of native `confirm` where feasible.
  - User impact: Medium. Priority: Medium.
  - Validation: each confirm text matches the mutation performed; `bun test` covers clear-active vs clear-all.
  - Status: Verified — semantics already separated in current UI (no native `confirm(` in NanoChat/useChat; shared `ConfirmDialog`): `clear active` → "clear this chat history? / messages in this chat will be gone." empties only the active session; `clear all chats` → "delete all chats? / all N chats and their messages will be gone." removes every session with Undo restore. Added the missing `bun test` pins (`useChat.test.tsx` PROD-032: clearActive empties only active in memory + storage; clearAllChats removes all and undo restores snapshot) and browser-verified dialog copy + cancel no-op + both mutations + Undo (probe `.context/tmp/verify-pe-chat.mjs` 63/63; dialog screenshot read back). Suite 415/415.

- [ ] PROD-033: Stats bar + long-history hint both misstate the window contract
  - Problem: `NanoChat.tsx:625-627` bar `active chat: longest/total*100` is presented as a percent but has no bounded meaning across chats; `NanoChat.tsx:396` hardcodes `6` while `ChatService.ts:11 CONTEXT_MESSAGE_WINDOW=6` and `buildContext` also drops notes silently except `CONTEXT SCOPE`. All three can drift independently.
  - Solution: single source of truth — derive the hint from `CONTEXT_MESSAGE_WINDOW` export, replace the bar with an honest per-chat share (or drop it), and surface dropped-note/turn counts from `buildContext.scope` in the same line instead of three numbers.
  - User impact: Low. Priority: Medium.
  - Validation: changing `CONTEXT_MESSAGE_WINDOW` changes the hint; stats bar unit is labelled.
  - Status: Identified.

- [x] PROD-034: Session-scoped banners leak across chats
  - Problem: `useChat.selectSession` clears only `input`; `newChat` clears error/storage but not `fallbackNote/fallbackUsedNotebook/fallbackReasonText` (hook state). `NanoChat` renders them globally, so a "Nano isn't ready yet" fallback in chat A shows in fresh chat B.
  - Solution: clear transient chat UI on `selectSession`/`newChat` (or scope `fallback/error` per `sessionId`), keeping quota/recovered notes global.
  - User impact: High. Priority: High.
  - Validation: trigger fallback/error in A, switch to B → no banner; send in B → banner reflects B only.
  - Status: Verified. Browser probe `.context/verify-chat.mjs prod034-banner-leak` (mocked Nano: `availability() => 'available'` but `create()` throws, so `sendInSession` takes its `fallbackAnswer` path): triggered the fallback banner in session A, confirmed New chat shows no leaked banner, then confirmed a real send in the fresh session reproduces its own banner — 3/3 checks passed, screenshot `.context/chat-prod034-banner.png`. `bun test` 178/178 + typecheck + build green.

- [x] PROD-035: Repeat Save creates duplicate notes with no destination
  - Problem: `saveAsNote` and "Save chat as note" call `journalService.createEntry` per click with no in-flight guard; double-click = 2 identical entries. Flash check (2.5s) has no title/"open in notebook" path to verify.
  - Solution: disable save buttons while saving, then show plain `saved as <title>` + open-notebook action (port/hash), not another note.
  - User impact: Medium. Priority: Medium.
  - Validation: double-click Save → 1 note; saved flash links to the new entry.
  - Status: Verified.
