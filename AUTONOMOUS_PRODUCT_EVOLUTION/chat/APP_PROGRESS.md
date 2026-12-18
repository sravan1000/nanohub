# Chat — Progress

Log for the chat sub-app. Append-only.

---

- 2025-12-09: First-run audit seeded. 35 tasks across 7 categories (5 each). No tasks implemented yet.
- 2025-12-09: ENG-001 Verified — fixed `useChat.clearActive` data-loss (removed `clearAll()` pre-wipe, single `saveSessions`). `bun test`/`typecheck`/`build` green; `/tmp/verify-clearActive.ts` confirms other sessions survive.
- 2026-12-18: FEAT-036 + TEST-036 Verified (GLOBAL-034) — per-message edit (any turn) + delete with undo, `clear all chats` with confirm + undo. `bun test` 208/208 + probe 23/23.
