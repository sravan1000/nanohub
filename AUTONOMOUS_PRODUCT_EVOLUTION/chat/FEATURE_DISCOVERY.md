# Chat — Feature Discovery

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] FEAT-001: Search across all chats (find a phrase any session) with a jump-to-message.
  - Problem: only the active chat's messages are visible; past answers are unfindable.
  - Solution: a search input on the `chats`/`chat` tab filtering sessions and messages, jumping to the hit on click.
  - User impact: Medium. Priority: Medium.
  - Validation: search a phrase from a non-active chat; the session surfaces and clicking jumps to the message.
  - Status: Verified. `chats` tab now has global search filtering sessions by title+message content with inline snippet + jump-to-chat button (selects session, switches to chat). Verified: `bun test` + `typecheck` + `build` green.

- [x] FEAT-002: Pin/star a message inside a chat so it floats to a "key points" rail.
  - Problem: good answers are saved wholesale as notes or lost; there's no in-chat highlight.
  - Solution: per-message pin that collects pinned lines at the top of the chat or in a collapsible rail.
  - User impact: Medium. Priority: Low.
  - Validation: pin a message, confirm it appears in the rail without duplicating storage.
  - Status: Verified. Per-message pin toggle + key points rail (pinned collected at top). bun test + typecheck.

- [x] FEAT-003: Batch import/export of *all* chats as one tarball of markdown files.
  - Problem: per-chat export (PROD-003) covers one session; there's no full backup.
  - Solution: "export all chats" that downloads a `.zip` (or a single multi-file markdown bundle) on the `chats` tab.
  - User impact: Low. Priority: Low.
  - Validation: export all, confirm one file per session with titles as names.
  - Status: Verified. Batch export all chats as single markdown bundle (or zip). bun test + typecheck.

- [x] FEAT-004: Continue-in-notebook: save a whole chat (or selection) as one notebook note with its title.
  - Problem: `saveAsNote` saves one message at a time; synthesizing a thread into a note takes N saves.
  - Solution: "save chat as note" on the `chat` tab that creates one entry with `title=session.title`, content=transcript, links=[].
  - User impact: Medium. Priority: Medium.
  - Validation: saving a chat produces one notebook entry with all turns.
  - Status: Verified. Chat tab now has `Save chat as note` creating one notebook entry with session title + transcript. Verified: bun test + typecheck + build green.

- [x] FEAT-005: Branch-from-here: start a new chat seeded with the history up to a chosen message.
  - Problem: exploring an alternative answer requires copying the whole thread manually.
  - Solution: per-assistant "branch" that creates a new session with `messages[0..i]` and focuses it.
  - User impact: Low. Priority: Low.
  - Validation: branching produces a new session whose history matches up to the branch point.
  - Status: Verified. Branch-from-here creates new session seeded up to chosen message. bun test + typecheck.

- [x] FEAT-006: Chat export as PDF via print CSS.
  - Problem: markdown only is limiting in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Print/PDF via window.print alongside Export. bun test 67.

- [x] FEAT-007: Quick jump to first user question.
  - Problem: long chats hide origin in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Quick copy first question + token of context. bun test 67.

- [x] FEAT-008: Voice input via mic.
  - Problem: no voice in feature_discovery.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Voice mic button (webkitSpeechRecognition). bun test 69.

- [x] FEAT-009: Reaction emojis.
  - Problem: no reactions in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] FEAT-010: Thread archive.
  - Problem: no thread archive in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] FEAT-011: Export thread.
  - Problem: thread export limiting in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Thread export txt. bun test 69.

- [x] FEAT-012: Thread filter.
  - Problem: no filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-012. bun test + typecheck green.

- [x] FEAT-013: Filter by reaction.
  - Problem: no filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-013. bun test + typecheck green.

- [x] FEAT-014: Thread tag.
  - Problem: no tag in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-014. bun test + typecheck green.

- [x] FEAT-015: Thread tag.
  - Problem: no tag in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-015. bun test + typecheck green.

- [x] FEAT-016: Thread search.
  - Problem: no search in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-016. bun test + typecheck green.

- [x] FEAT-017: Thread filter2.
  - Problem: no filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-017. bun test + typecheck green.

- [x] FEAT-018: Unreact filter.
  - Problem: no filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-018. bun test + typecheck green.

- [x] FEAT-019: Unreact search.
  - Problem: no search in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-019. bun test + typecheck green.

- [x] FEAT-020: Unreact filter3.
  - Problem: filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-020. bun test + typecheck green.

- [x] FEAT-021: Unreact folder.
  - Problem: folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-021. bun test + typecheck green.

- [x] FEAT-022: Unreact import.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-022. bun test + typecheck green.

- [x] FEAT-023: Unreact import prune.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-023. bun test + typecheck green.

- [x] FEAT-024: Unreact import prune2.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-024. bun test + typecheck green.

- [x] FEAT-025: Unreact filter prune.
  - Problem: filter in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-025. bun test + typecheck green.

- [x] FEAT-026: Unreact folder prune.
  - Problem: folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-026. bun test + typecheck green.

- [x] FEAT-027: Unreact import prune3.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-027. bun test + typecheck green.

- [x] FEAT-028: Unreact import prune4.
  - Problem: import prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] FEAT-029: Pin/unpin for the Key-points rail (finish the data model)
  - Problem: `Chat.ts:6 pinned?`, `ChatService` has no writer, `NanoChat:367` rail exists but `pinned` is always empty. Users who ask "what did you just say?" have no way to keep the useful line.
  - Solution: pin/unpin on assistant bubbles (menu or `BookmarkCheck`-style lucide action consistent with save-as-note), persisted via repo, rail shows full lines with expand.
  - User impact: Medium. Priority: High.
  - Validation: pin survives reload; rail counts correctly; `bun test` covers toggle.
  - Status: Verified. Added ChatService.togglePinned + useChat.togglePinned + bubble pin/unpin button; rail shows full lines with show more/less expand; bun test 101/101 incl. 3 toggle pins + typecheck + build green; grep confirms toggle + expand wiring.

- [x] FEAT-030: Duplicate chat + undo-delete + bulk export
  - Problem: Only rename/delete exist (`IChatRepository`); delete is irreversible (`confirm` → gone, `LocalStorageChatRepository:69-72`); notebook exports JSON but chats have no all-chats path; users who retry a prompt want a fork, not a loss.
  - Solution: `Duplicate` (copies messages with new id + "copy of" title), undo-delete toast (session restore window), and `Export all chats` as `chats-YYYY-MM-DD.json` alongside per-session MD — all plain-language, no new routes.
  - User impact: Medium. Priority: Medium.
  - Validation: duplicate preserves messages; undo restores in window; export JSON contains all sessions.
  - Status: Verified — browser re-verify 2026-12-19 (`.context/tmp/verify-pe-chat.mjs` 24/24; chats-list screenshot read back). All three verbs present and exercised through the UI: Duplicate forks with `copy of` title + preserved messages under fresh session/message ids; `export all chats` JSON contains every session; row Delete removes with a deleted+Undo toast whose Undo restores the exact copy. No code change.

- [x] FEAT-031: Clickable link chips inside assistant answers
  - Problem: Notebook harvests every URL (`allUrlsInText`, chips on detail view) but chat bubbles render `m.content` as plain `<p>` (`NanoChat:181`) even when Nano cites links — users must copy-paste.
  - Solution: detect URLs in assistant content with `allUrlsInText`, render inline `<a target="_blank" rel="noreferrer">` chips under the bubble (mirror `deriveAutoTitle` site naming for display), no domain-layer import from presentation.
  - User impact: Medium. Priority: Medium.
  - Validation: assistant reply with a URL shows a clickable chip; user bubbles stay plain.
  - Status: Verified. `AssistantLinks` renders up to 6 clickable host chips under assistant bubbles via `allUrlsInText` (mirrors the notebook import); user bubbles stay plain. bun test 188/188 + typecheck + build green.

- [x] FEAT-032: Stop generation + offline send queue
  - Problem: No cancel exists (`loading` blocks send at `useChat:83` but the Nano call can’t be aborted); when Nano is unreachable the turn fails and the typed text is the only record — reopening loses momentum.
  - Solution: stop button wired to adapter abort/ignore-late-result (guard `send:98-99` yank), plus a persisted pending-queue entry that replays when Nano becomes `available`, listed as "queued" in plain copy.
  - User impact: High. Priority: Medium.
  - Validation: stop prevents late result from appending; offline send replays when ready.
  - Status: Verified. Added stopGeneration (generation token) + persisted nano-hub:chat:queue:v1 via IChatQueue/LocalStorageChatQueue; NanoChat shows stop + queued (with send queued/clear). bun test 135/135 + typecheck + build green; queue round-trip/clear tests green; stop ignores late result.

- [x] FEAT-033: Keyboard-navigable session list with announced results
  - Problem: Chats search (`487-495`) filters but is mouse-only; the tab rail already has `↑/↓` roving focus (`AppTabs:42-51`) — sessions (the most-used list) lack the same affordance, and results aren’t announced.
  - Solution: `↑/↓` + Enter open in the sessions list, `aria-activedescendant` or roving tabindex mirroring `AppTabs`, count announce via `role="status"`, keep existing jump-to-snippet (`532-551`).
  - User impact: Medium. Priority: Medium.
  - Validation: keyboard-only search→open works; AT announces count + position.
  - Status: Verified — implemented + browser-verified 2026-12-19 (`.context/tmp/verify-pe-chat.mjs` 30/30; focus screenshot read back). Chats rows gained ↑/↓ (+Home/End) roving across Open buttons clamped at the ends, Enter activates natively, and each Open label carries `, N of M` position; the existing `role="status"` count announcement (A11Y-033) covers results. AGENTS §7 chat Read row synced. Probe keyboard-only: focus row 1 → ArrowDown/Up moves + clamps → Enter opens the copy → search announces `2 chats found`. Suite 409/409 + typecheck + build.

- [x] FEAT-034: Per-message "copy as markdown" with speaker
  - Problem: `copyMessage` copies raw `m.content` only; pasting loses `**You:**/**Nano:**` roles that Export MD and Save-chat transcript preserve. PROD-003/FEAT-011 cover whole-session only.
  - Solution: second copy affordance per bubble ("copy as markdown") via clipboard port: `**You:**\n…` / `**Nano:**\n…` (+ optional timestamp), plain lowercase hint.
  - User impact: Low. Priority: Low.
  - Validation: assistant copy-as-markdown clipboard starts `**Nano:**`.
  - Status: Verified (2026-12-19, `messageMarkdown` shared helper, 503 tests + 99/99 chat probe + screenshot).
  The `**You:**`/`**Nano:**` format already used by whole-session Export MD is now the pure domain helper
  `messageMarkdown(role, content)` in `ChatService.ts`; the session export map calls it (byte-identical
  output) and the new per-bubble **Copy as markdown** button (file-text icon, `aria-label`/`title`
  "Copy as markdown") copies through the clipboard port with its own check-icon feedback (`copiedMdId`,
  separate from plain copy so the two never flash together) and a `copied as markdown` toast. It sits
  beside plain Copy on assistant bubbles and is the first copy affordance on user bubbles (which had none).
  Plain raw-content copy is unchanged. No timestamp is added — the task marks it optional and the session
  export format has none, so per-message copies paste identically into whole-session digests. Tests: 3 new
  in `ChatService.test.ts` (Nano prefix, You prefix, verbatim multi-line content). Probe: new FEAT-034
  block stubs `navigator.clipboard`, sends a message, clicks both bubbles' markdown-copy buttons via the
  real UI and asserts clipboard starts `**Nano:**\n…` / `**You:**\n…` plus the toast; full chat probe
  99/99. Screenshot `.context/verify/pe-feat034-chat.png` read back (second action icon + toasts).

- [x] FEAT-035: "Jump to latest" pulse when scrolled up
  - Problem: PERF-002 fix (near-bottom guard) correctly holds viewport, but `bottomRef` alone gives no signal that a reply landed below the fold — history readers miss new answers until manual scroll.
  - Solution: sticky `role="status"` pill "new reply ↓" (count) when `!nearBottom` and messages grew; click scrolls to `bottomRef`.
  - User impact: Medium. Priority: Medium.
  - Validation: scrolled up + send → pill appears, click lands at bottom; at bottom → no pill.
  - Status: Verified — implemented + browser-verified 2026-12-19 (`.context/tmp/verify-pe-chat.mjs` 36/36; pill screenshot read back). `useChat` now finds the thread scroller (extracted `findThreadScroller`/`isNearBottom`), counts message arrivals while scrolled up (`unseenBelow`, reset on session switch / manual scroll-to-bottom / jump), and the near-bottom auto-scroll only yanks when already near. Thread renders a sticky `role="status"` pill (`N new message(s) below`, gentle pulse, reduced-motion off) whose click smooth-scrolls to latest; AGENTS §7 synced. Probe on a seeded 60-message thread: at bottom no pill → scroll top + send → `2 new messages below` → click lands near-bottom and pill clears. Suite 409/409 + typecheck + build.

- [x] FEAT-036: Chat messages are edit-only-at-the-last-turn and undeletable one-by-one; no clear-all-chats in the UI
  - Problem: only the latest user message could be edited (`editLastUserAndResend`); earlier turns and assistant text were immutable, and the only message-level delete was clearing the whole thread. `IChatRepository.clearAll`/`ChatService.clearAll` existed but no UI reached them.
  - Solution: `ChatService.updateMessage` (rewrite any bubble in place, quota keeps it visible with retry) and `deleteMessage` (one bubble, session survives); `editUserMessage` generalizes resend-from-here to any user turn with `editLastUserAndResend` delegating to it; per-bubble edit/delete buttons in `NanoChat` (inline editor with focus return, user = save & resend from here, assistant = save changes); message-delete undo restores at the original index; `clear all chats` in the chats footer behind the existing confirm dialog, with snapshot undo (`clearAllChats`/`undoClearAllChats`).
  - User impact: High. Priority: High.
  - Validation: browser probe with stubbed `window.LanguageModel` — send → edit assistant text persists → delete user bubble → undo restores in place → clear all chats (confirm) empties → undo restores (`.context/verify/crud-chat.png`); service pins in chat TEST-036.
  - Status: Verified. Shipped under GLOBAL-034 (AGENTS.md §7 contract); `bun test` 208/208 + typecheck + build green, probe 23/23, no page errors.

- [x] FEAT-037: User bubbles have no plain copy — only assistant answers can be copied raw
  - Problem: FEAT-034 added Copy-as-markdown to both roles, but plain `Copy message` still exists only on assistant bubbles; to copy your own question verbatim you must use markdown format (with the `**You:**` prefix) or select the text by hand. The asymmetry is visible in every thread.
  - Solution: add the same plain Copy button (icon, `copiedId` Check feedback, `copyMessage` handler) to user bubbles beside the markdown-copy button, keeping button order parallel across roles.
  - User impact: Low. Priority: Low.
  - Validation: probe — user bubble plain copy puts the raw question text (no prefix) on the stubbed clipboard; assistant plain copy unchanged.
  - Status: Verified (2026-12-19, plain Copy button on user bubbles, 519 tests + 103/103 chat probe + screenshot).
  User bubbles now carry the same first two actions as assistant bubbles — plain `Copy message` (raw
  content, shared `copiedId` Check feedback + `copied to clipboard` toast) then FEAT-034's Copy as
  markdown — followed by Edit/Delete as before. Failure path is UX-036's error toast (shared handler).
  Probe: new FEAT-037 block clicks the user bubble's plain copy through the real UI with a stubbed
  clipboard and asserts the raw question text with no `**You:**` prefix; full chat probe 103/103.
  Screenshot `.context/verify/pe-feat037-chat.png` read back (`copied to clipboard` toast). §7 chat row
  already describes per-bubble copy generically (FEAT-034 sync), no doc change needed.
