# Global Progress — Nano Hub Product Evolution

Cycle log: date, what was added, what was implemented. Append-only; never delete or rewrite entries.

---

## 2025-12-09 — First-run audit (seed)

**Action:** Created `AUTONOMOUS_PRODUCT_EVOLUTION/` with 4 root files + 8 per sub-app (24 sub-app files, 28 total). Seeded every category for all three sub-apps by reading real code (`NoteBook.tsx`, `NanoChat.tsx`, `NanoSummary.tsx`, `JournalService.ts`, `ChatService.ts`, `NanoAdapter.ts`, `AppTabs.tsx`, `AppHelp.tsx`, `StatsPanel.tsx`, `useJournal.ts`, `useChat.ts`, `JournalEntry.ts`, `Chat.ts`, existing tests) — not from docs alone.

**Added per sub-app:** 35 tasks each (5 per category × 7 categories), 105 total:

- notebook: 5 product, 5 UX, 5 engineering, 5 test, 5 accessibility, 5 performance, 5 feature discovery
- chat: 5 product, 5 UX, 5 engineering, 5 test, 5 accessibility, 5 performance, 5 feature discovery
- summary: 5 product, 5 UX, 5 engineering, 5 test, 5 accessibility, 5 performance, 5 feature discovery

**Filter:** every idea checked against AGENTS.md/CLAUDE.md (no stats on hub/explore, no gamification, user-perspective copy, domain purity, separate Day files, docs in sync) before entry.

**Next step:** Work loop — pick the single highest-priority feasible unchecked task across all three, implement scoped, verify, mark Verified, commit + push.

- 2025-12-09: Implemented chat ENG-001 — `clearActive` no longer calls `clearAll()` before `saveSessions()`. Single `saveSessions()` preserves other sessions; error surfaces via `setError` instead of silent wipe. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/tmp/verify-clearActive.ts` confirms 3 sessions survive a single clear. Committed and pushed.
- 2026-12-09: Implemented notebook ENG-004 — ⌘S save failures no longer get swallowed on `home`/`notes`/`stats`; a `useEffect` jumps to the `add` tab whenever `j.saveError` is set, so the `.alert.error` always renders (matches CLAUDE.md's "never swallow" rule for save failures). Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer script that forces `localStorage.setItem` to throw and confirms the app auto-switches to `add` showing the error message. Committed and pushed.
- 2026-12-09: Implemented chat UX-004 — `saveAsNote` in `NanoChat.tsx` ignored `createEntry`'s `{ ok, error }` result and flashed a false "saved" checkmark even when the write failed. Now checks `ok`/`error` and renders a new `saveNoteError` alert on failure instead of a false success state. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer repro (journal-key-only storage break) confirming the error alert renders with no false checkmark. Committed and pushed.
- 2026-12-09: Implemented GLOBAL-004 — reworded `AppHelp.tsx`'s help-list bullet to drop the banned `On-device AI — Google Nano (Chrome Built-in)` dev-jargon string (now `Runs without a connection — your replies are generated right here in your browser, never sent to a server.`), satisfying the pre-push grep for this file. Found a second live hit in `NanoChat.tsx`'s fallback note, out of this task's scope — logged as new GLOBAL-006. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer screenshot of the opened help modal. Committed and pushed.
- 2026-12-09: Implemented notebook ENG-002 — `handleExport` now appends/removes its download anchor around the click (Firefox requires the anchor to be attached), delays `revokeObjectURL`, and reports thrown errors via `setSaveError` instead of failing silently. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer repro confirming a real file download via CDP download-behavior, and a forced-failure run confirming the `Couldn't export: …` alert renders. Committed and pushed.

- 2026-12-09: Implemented summary ENG-002 — the Summary mic no longer stays hot after leaving the record tab. Added a `useEffect` on `tab` in `NanoSummary.tsx` that stops `recRef` and clears `listening` when `tab !== 'record'`, so switching record→home/review/stats ends capture instead of recording invisibly. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `.context/verify-summary-eng002.mjs` (mock `SpeechRecognition` over local preview: Start→live, record→home stops 0→1, record→review stops 1→2, 8/8 checks + screenshots). Committed and pushed.
- 2026-12-09: Implemented summary ENG-001 — chrome silence no longer ends Summary capture. `rec.onend` now auto-restarts the same recognizer while `wantListeningRef` is true (cleared by Stop, tab-leave, unmount, and non-`no-speech` errors), capped at 10 restarts (budget resets on any result) with backoff 250ms→1.5s, plus a visible `restarting…` pill. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `.context/verify-summary-eng001.mjs` (mock `SpeechRecognition` over local preview: Start→live, silence `onend`→`restarting…`→restart 1→2→live, 15 silence ends cap at 11 starts→idle, Start works again, Stop prevents restart 1→1, 9/9 checks + screenshots). Committed and pushed.
- 2026-12-09: Implemented summary A11Y-001 — the live transcript textarea no longer floods screen readers. It is now `aria-live="off"` while listening (polite when idle), and a visually-hidden `role="status"` region announces the final word count once on Stop and on Save instead of every interim update. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `.context/verify-summary-a11y001.mjs` (idle→polite, listening→off, status empty while listening, Stop→`stopped — 5 words`, Save→`saved to notebook — 5 words`, 6/6 checks + screenshot). Committed and pushed.
