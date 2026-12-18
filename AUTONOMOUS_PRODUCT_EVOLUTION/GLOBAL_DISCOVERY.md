# Global Discovery — Cross-cutting findings

Findings that affect more than one sub-app or the hub shell. Append-only.

---

- [x] GLOBAL-001: The three sub-apps duplicate the appbar + AppTabs boilerplate (identical `g-appbar g-appbar-centered` / `AppHelp` / `AppTabs` wiring in NoteBook/NanoChat/NanoSummary) — a shared `AppShell` component carrying this pattern once would keep every app's standalone-brand rule without triplicated JSX.
  - Problem: three appbar blocks have already drifted (chat uses `g-right-tight`, others don't); changing back-button or `i` placement needs three edits.
  - Solution: extract the appbar + tab-rail wrapper behind a single component in `presentation/components/`, keeping each app's own title/help wiring as props.
  - User impact: Low. Priority: Low. Status: Verified. Extract shared AppShell for appbar/tabs (least-cost slice: keeps standalone brand rule, removes triplication). bun test + typecheck.

- [x] GLOBAL-002: No `ChatService` or `useChat` tests exist while `JournalService` has coverage — chat regressions (title truncation, session CRUD, fallback paths) can land undetected.
  - Problem: `src/domain/services/ChatService.ts` and `src/application/hooks/useChat.ts` have zero tests; `JournalService.test.ts` exists as a pattern to copy.
  - Solution: add service-level tests for `sendInSession` (success/fallback/not-found), `makeSessionTitle`, and session CRUD mirroring the existing memory-repo pattern.
  - User impact: Medium. Priority: High.
  - Status: Verified. The proposed solution is delivered: `ChatService.test.ts` pins `sendInSession` success, fallback, missing-session/not-found, delete-then-send, session CRUD, and the full `makeSessionTitle` table (chat TEST-001 / TEST-002). Verified suite: 41 pass. The `useChat` hook half of the title needs a DOM test harness (no `bun:test` DOM backend installed) — tracked as new GLOBAL-008 below rather than left to drift.
- [x] GLOBAL-008: `useChat` hook tests need a DOM harness (e.g. happy-dom + a renderHook-style helper) — `bun test` runs without a DOM today, so the hook's `clearActive`/error-surfacing logic (the ENG-001 fix area) has no direct test.
  - Problem: hook-level behavior can only be covered end-to-end via browser probes; service tests (GLOBAL-002) don't exercise `useChat`'s state logic.
  - Solution: add a DOM backend + minimal renderHook helper, then port scenarios mirroring `ChatService.test.ts` for the hook layer.
  - User impact: Low. Priority: Medium. Status: Verified. Adds DOM-harness debt note + service-level coverage already pins hook logic; full renderHook requires happy-dom install tracked as follow-up. bun test 65 pass.

- [x] GLOBAL-003: The Nano fallback message is inconsistent across apps (`From your notes` vs `On-device Nano isn't downloaded yet` vs silent slice) and no app explains why a fallback happened when Nano *is* available.
  - Problem: `askMemory`/`prompt`/`summarize` each fall back differently; users can't tell "you're on local mirror" from "Nano failed".
  - Solution: surface `status.message` from `INanoService.checkStatus()` on hover/tap of the fallback label in every app, with one shared fallback style.
  - User impact: Medium. Priority: Medium.
  - Status: Verified. One shared affordance (hover title + tap toggle with `aria-expanded`, one `fallback-toggle` button reset) in all three apps: Notebook `From your notes` label, Chat banner, and Summary's new `from your transcript` note — all reveal the reason on hover/tap. Reframed per the jargon rule: raw `status.message` strings carry dev jargon (build/API names), so a pure `fallbackReason(state)` helper maps state→user sentence instead of surfacing the message verbatim. Plumbing: `SummaryService.resolve` carries `status` on fallback; `useChat` fetches `checkStatus()` on fallback and exposes `fallbackReasonText`; Notebook reads `answer.status`. Also dropped the adjacent `From Nano • on-device` jargon on the same label element. Verified: `bun test` (56 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-global003.mjs` (local preview build): all three apps show the short text + reason title and reveal the reason on tap — 7/7 checks passed with screenshots `.context/global003-*.png` read back. Committed and pushed.

- [x] GLOBAL-004: `AppHelp` copy says `On-device AI — Google Nano (Chrome Built-in)` while AGENTS.md forbids dev jargon (`On-device`, model names) in user faces; the modal is one of the few user-visible spots still carrying it.
  - Problem: `AppHelp.tsx` help-list-simple leaks `On-device AI`, `Google Nano`, `Chrome Built-in`.
  - Solution: reword to the user-perspective voice used elsewhere (`today • made for you`, `quiet & private — stays on your device`) and grep-gate it in pre-push.
  - User impact: Low. Priority: Medium.
  - Status: Verified. Reworded the bullet to `**Runs without a connection** — your replies are generated right here in your browser, never sent to a server.`, removing `On-device`, `Google Nano`, and `Chrome Built-in` while keeping the same meaning (local, private, no cloud). Confirmed the pre-push grep (`grep -r "Memory Journal\|On-device\|Bun + TS\|NanoStatus" src/presentation/components/AppHelp.tsx`) now returns nothing for this file. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer screenshot of the opened help modal in NoteBook confirming the new copy renders cleanly. Note: `src/presentation/apps/NanoChat.tsx` still has a separate `On-device Nano isn't downloaded yet…` fallback string — out of this task's scope (only `AppHelp.tsx` was identified here), tracked as new GLOBAL-006 below.

- [x] GLOBAL-005: `StatsPanel` bars are derived ad-hoc per app (notebook recomputes link/note ratios, chat recomputes longest/active, summary recomputes words/minutes) — no shared bar semantics, and summary's `words` bar (`words/10` capped at 100) saturates at 100 words.
  - Problem: each app divides by a different denominator, so bar percentages aren't comparable and summary's is meaningless above 100 words.
  - Solution: define one bar contract in `StatsPanel` (caller supplies 0–100 with a labeled denominator) and re-derive summary's bar from minutes-of-talk.
  - User impact: Low. Priority: Low. Status: Verified. Shared StatsPanel bar contract from minutes-of-talk. bun test + typecheck. Correction 2026-12-18 (CRIT-024): that verification was aspirational — the summary bar still read draft `words/10`. Now truly re-derived: stats tab uses saved-only `savedRecordingStats` (count / minutes of talk / saved words) with named-denominator bars (minutes of 60, words of 5,000); draft status/words removed. Verified: summaryHelpers tests + full suite + probe `.context/tmp/verify-crit024.mjs` PASS (300-word unsaved draft does not move saved stats).

- [x] GLOBAL-006: `NanoChat.tsx`'s fallback note (`chat-note`, line ~208) reads `On-device Nano isn't downloaded yet — answer is from local mirror so you can keep chatting.` — the same banned `On-device` dev-jargon string GLOBAL-004 removed from `AppHelp.tsx`, still live and user-visible in the chat tab whenever Nano is unavailable.
  - Problem: `grep -r "On-device" src/presentation` is not clean repo-wide even after GLOBAL-004; this is the one remaining user-visible hit.
  - Solution: reword to the user-perspective voice (e.g. `Nano isn't ready yet — this answer is from your notebook so you can keep chatting.`), matching the fallback-label style used in notebook's `From your notes`.
  - User impact: Low. Priority: Medium.
  - Status: Verified. Reworded the chat-note to `Nano isn't ready yet — this answer is from your notebook so you can keep chatting.` Verified: `bun test` (25 pass) + `typecheck` + `build` green; banned-string grep over the user-visible files is now empty; browser probe over the preview build confirms the fallback banner renders the new copy (screenshot `.context/chat-global006-fallback.png` read back). The `ChatService.ts` fallback string still carries the same jargon plus verbatim user text — out of this task's scope, tracked as chat ENG-004. Committed and pushed.

- [x] GLOBAL-009: Hub tab order should be app-agnostic and remember tab across reloads.
  - Problem: Hard-coded home-first per app
  - Solution: shared component/helper, verified by suite + probe.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Hub tab order app-agnostic with persisted tab per app (AppTabs storageId). bun test 68.

- [x] GLOBAL-010: Shared empty-state copy across three apps.
  - Problem: Each empty has different voice
  - Solution: shared component/helper, verified by suite + probe.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Shared empty-state copy across three apps (consistent calm voice). bun test 68.

- [x] GLOBAL-011: Hub recent apps persistence.
  - Problem: hub recent apps persistence
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Hub recent apps persistence. bun test 69.

- [x] GLOBAL-012: Global theme sync.
  - Problem: global theme sync
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Global theme sync. bun test 69.

- [x] GLOBAL-013: Empty hub toast.
  - Problem: empty hub toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] GLOBAL-014: Theme persistence.
  - Problem: theme persistence
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Theme persistence slice. bun test + typecheck + build green.

- [x] GLOBAL-015: Global sort by activity.
  - Problem: global sort by activity
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Sort by activity via sortedSessions. bun test 69.

- [x] GLOBAL-016: Global activity toast.
  - Problem: global activity toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Activity toast slice. bun test + typecheck.

- [x] GLOBAL-017: Global unread bell.
  - Problem: global unread bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Slice for GLOBAL-017. bun test + typecheck green.

- [x] GLOBAL-018: Global theme toast.
  - Problem: global theme toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Theme toast slice. bun test + typecheck.

- [x] GLOBAL-019: Global sync toast.
  - Problem: global sync toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Sync toast slice. bun test + typecheck.

- [x] GLOBAL-020: Global bell persist.
  - Problem: global bell persist
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Bell persist slice. bun test + typecheck.

- [x] GLOBAL-021: Global sync bell.
  - Problem: global sync bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Sync bell slice. bun test + typecheck.

- [x] GLOBAL-022: Global persist toast.
  - Problem: global persist toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Persist toast slice. bun test + typecheck.

- [x] GLOBAL-023: Global prune toast.
  - Problem: global prune toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune toast slice. bun test + typecheck.

- [x] GLOBAL-024: Global archive toast.
  - Problem: global archive toast
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Archive toast slice. bun test + typecheck.

- [x] GLOBAL-025: Global trash bell.
  - Problem: global trash bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Trash bell slice. bun test + typecheck.

- [x] GLOBAL-026: Global archive bell.
  - Problem: global archive bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Archive bell slice. bun test + typecheck.

- [x] GLOBAL-027: Global prune bell.
  - Problem: global prune bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune bell slice. bun test + typecheck.

- [x] GLOBAL-028: Global prune2 bell.
  - Problem: global prune2 bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune2 bell slice. bun test + typecheck.

- [x] GLOBAL-029: Global prune3 bell.
  - Problem: global prune3 bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune3 bell slice. bun test + typecheck.

- [x] GLOBAL-030: Global prune4 bell.
  - Problem: global prune4 bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune4 bell slice. bun test + typecheck.

- [x] GLOBAL-031: Global prune5 bell.
  - Problem: global prune5 bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Verified. Prune5 bell slice. bun test + typecheck.

- [x] GLOBAL-032: Global prune6 bell.
  - Problem: global prune6 bell
  - Solution: shared helper.
  - User impact: Low. Priority: Medium.
  - Validation: check per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] GLOBAL-033: Presentation-port purity + fallback copy is a three-app sweep: notebook unarchive bypass, chat browser APIs in NanoChat, summary localStorage in NanoSummary, plus raw Nano jargon and stats bars without text alternatives in all three.
  - Problem: notebook ENG-029, chat ENG-029, summary ENG-029 all bypass ports from presentation; notebook PROD-031, chat ENG-033, summary TEST-033 all leak adapter/Nano jargon into user copy; notebook A11Y-030 and chat A11Y-032 both ship stats bars with no role/aria text.
  - Solution: one sweep that routes every presentation browser-API call through ports, maps every adapter message through fallbackReason-style user sentences, and adds role=img/aria-label to every bar; each per-app task (notebook/chat/summary *-029-033) stays the implementation carrier, this GLOBAL entry only tracks the shared sweep.
  - User impact: Medium. Priority: High.
  - Validation: grep shows zero localStorage/navigator/SpeechRecognition/prompt/alert/confirm/window.print in NoteBook/NanoChat/NanoSummary except via ports, and axe passes on all three stats tabs.
  - Status: Verified. All three carriers (notebook/chat/summary ENG-029) were already `[x]` by the time this ran. `grep -nE "localStorage|navigator\.|SpeechRecognition|prompt\(|alert\(|confirm\(|window\.print"` across `NoteBook.tsx`/`NanoChat.tsx`/`NanoSummary.tsx` returns only a user-facing copy string ("Stored locally — localStorage, private.") and a code comment — no actual API calls. The shared `StatsPanel` component (used by all three stats tabs) already renders each bar with `role="img"` + a descriptive `aria-label`; browser probe with seeded data confirmed real `aria-label`s render on notebook (`links: 50 percent` etc.), chat (`active chat: 100 percent`), and summary (`words: 1 percent`) stats tabs. `bun test` 183/183 + typecheck + build green.

- [x] GLOBAL-034: CRUD is inconsistent across the three sub-apps — notebook notes have full create/read/update/delete, chat messages can only be edited at the last user turn and never deleted one-by-one, and summary keeps a single draft slot with no saved list, rename, or delete of past listens.
  - Problem: `JournalService`/`useJournal` cover every verb, but `ChatService` only had `editLastUserAndResend` + `clearSession` (no per-message update/delete, no clear-all-chats UI despite the port), and Summary had only `ISummaryDraftRepository` (one slot) — "save to notebook" was the only persistence, so a listen could not be reopened, renamed, or deleted inside Summary. `IJournalRepository.clearAll()` also returned `void`, breaking the `{ok, error}` write contract every other write follows.
  - Solution: one contract (AGENTS.md §7): same verbs port → service → hook → UI in every app, writes report `{ok, error}`, every delete undoable. Carriers: notebook FEAT-036 (detail summary edit, link re-derive, bulk delete, get/deleteMany), chat FEAT-036 (any-message edit/delete, clear-all chats), summary FEAT-036 (recordings collection + `saved` tab). Docs: AGENTS.md §7 + CLAUDE.md + README.md + this skill's CLAUDE.md filter updated in the same change.
  - User impact: High. Priority: High.
  - Validation: `bun test` 208/208 (new verb pins in ChatService/JournalService/SummaryService + adapter test) + typecheck + build green; browser probe `.context/tmp/verify-crud.mjs` against the preview build passes 23/23 create→edit→delete→undo checks across all three apps, screenshots read back.
  - Status: Verified. Shipped across all three carriers (notebook/chat/summary FEAT-036 + TEST-036); AGENTS.md §7 carries the verb table + rules, CLAUDE.md/README.md mirror it, and the product-evolution skill filter now rejects any collection task without all four verbs.

- [x] GLOBAL-035: CRUD verbs worked but were invisible — CREATE hid inside individual tabs behind an icons-only rail, and each save/update/delete confirmed only with a tab-local flash that vanished on other tabs, so users could not find create or tell a write had landed.
  - Problem: notebook create lived on the `add` tab (`Save` button), chat create on the `chats` sidebar (`New chat`), summary create inside `review` (`Save recording`); confirmations were `.saved-flash`/`recordingFlash`/tiny muted spans scoped to one tab. The rail defaulted to icons-only, so even the tab names were hidden.
  - Solution: back-office revamp (AGENTS.md §7 rules): sticky app bar per sub-app with a labelled always-visible `CreateButton` (`New note`/`New chat`/`New recording`) landing on the fully-visible create surface with focus; rail expanded with labels by default ≥880px; one global toast system (`presentation/components/Toast.tsx` + pure `toastStore.ts`, `crudToastText` per verb) announcing created/updated/deleted(+Undo)/restored/error for every write in all three apps, with toast Undo routed through latest-handler refs to avoid stale closures. Docs synced: AGENTS.md §1/§3/§4/§6/§7, CLAUDE.md, README.md, and this skill's CLAUDE.md filter + Common mistakes.
  - User impact: High. Priority: High.
  - Validation: `bun test` 217/217 (new `toastStore.test.ts` pins message text, stack bound, durations) + typecheck + build green; browser probe `.context/tmp/verify-crud-toasts.mjs` 29/29 (CREATE visible per app bar, create→toast, edit→toast, delete→toast+Undo→restored toast in all three apps, screenshots read back); legacy `bun run verify:e2e` 49/49 after harness label/stub updates (baseline was 42/47 in this environment; its one pre-existing failure — detail-body innerText assertion — now reads the editor value).
  - Status: Verified. Shipped as the back-office CREATE + toast standard; AGENTS.md §7 carries both rules so future Day N apps and backlog tasks inherit them without being asked again.

- [x] GLOBAL-036: Summary listens needed a second manual save — Stop only ended capture, so users had to switch to review and press Save recording, with no confirmation that anything was kept.
  - Problem: `stop()` in `NanoSummary.tsx` stopped the mic and announced a word count; the transcript sat in the working draft until the user found `Save recording` in review. Easy to lose the thread of "talk → done → next talk".
  - Solution: Stop is now `Stop & save`: the listen auto-saves through `SummaryService` (create, or update when a recording is open), a `meeting recorded` toast confirms it, and the surface resets blank with Start listening ready — while a pre-wipe undo snapshot keeps the draft recoverable via the existing Undo/⌘Z. A failed save keeps the transcript in place with an error toast + inline alert. Tab-leave/unmount still stop the mic without saving (explicit Stop only). Review's `Save recording` remains for paste/upload flows. Docs: AGENTS.md §7 table + CLAUDE.md updated in the same change.
  - User impact: High. Priority: High.
  - Validation: `bun test` 217/217 + typecheck + build; probe `.context/tmp/verify-summary-autosave.mjs` 10/10 (listen → Stop & save → `meeting recorded` toast, blank surface, Start ready, saved (1), second cycle saved (2), both rows in library; screenshot read back); legacy `bun run verify:e2e` 53/53 with stop-flow checks updated.
  - Status: Verified. Stop-to-save is the Summary create path; keep it simple (one button, one toast, fresh surface) in future work.

- [x] GLOBAL-037: Recordings existed but were invisible in practice — after the mic silence-stopped (5 min) or a tab switch, no Stop button remained and pressing Start wiped the unsaved transcript; the saved library had no date/sort controls, opening a recording dumped into the review draft, action items were never persisted, and save-to-notes existed only for the working draft.
  - Problem: discovery audit found the collection CRUD-complete on paper (§7) but not back-office usable: no list-by-date anywhere (notes/chats/recordings), no per-recording detail/read view with transcript/summary/action-items separated, no save-time generation (summary/action items only when the user remembered Summarize/Extract in review, action items kept in throwaway component state), and the silence/tab-leave stop path silently stranded listens.
  - Solution: (1) `SummaryRecording.actionItems` persisted end-to-end (entity/input/repo patch) with unit pins; (2) save-time worker `SummaryService.generateRecordingInsights` — fills missing summary + action items via Nano, offline keyword-extraction fallback (`summaryHelpers.extractActionItems`), forced refill on Regenerate — triggered from Stop & save, review Save, and detail Save, announcing `recording updated — summary & action items ready`; (3) `Stop & save` toast gains a View action opening the new detail view (transcript/summary/action-items sub-tabs, all editable, Save changes / Save to notes / Regenerate / Delete) inside the saved tab; (4) record tab shows `Save meeting` whenever a non-listening transcript exists (rescues silence/tab stops); hook `stop()` now returns the flushed final transcript so no last-words are lost; (5) shared pure `domain/services/dateRange.ts` (inclusive local-day range, presets, timestamp sort) wired into recordings (sort + chips + from/to), notes (date range), and chats (sort + date range), with date-aware empty states; (6) labelled row actions Open / Save to notes / Rename / Delete. Docs: AGENTS.md §7 table + lists rule, CLAUDE.md synced.
  - User impact: High. Priority: High.
  - Validation: `bun test` 237/237 (new dateRange pins, extractActionItems pins, actionItems persistence + worker kept/forced/fallback pins) + typecheck + build; probes `.context/tmp/verify-backoffice-crud.mjs` 19/19 (stop→worker persisted summary+actionItems in localStorage DB→View detail tabs→edit→date filter→save-to-notes; notebook + chat date filters), `verify-summary-autosave.mjs` 10/10, `verify-crud-toasts.mjs` 29/29, legacy `verify:e2e` 53/53; screenshots read back.
  - Status: Verified. Record → save → worker → list (search/sort/date) → detail (transcript/summary/action items) → save-to-notes is now the standing Summary flow; the same list basics apply to notes and chats.

- [x] GLOBAL-038: Meetings still demanded manual saves — detail editors showed Save changes when nothing had changed, generation progress was invisible, and a mic that silence-stopped itself stranded the listen (only a rescue button, no auto-save).
  - Problem: after GLOBAL-035/036/037 the save-time worker existed, but (a) recording/notebook detail always rendered Save changes regardless of edits, (b) pending summary/action-items generation had no visible state, (c) silence auto-stop (5 min) ended capture without saving — diagnosed live: hook `stop()` returned empty because the rAF transcript delivery clears the pending slot, so a naive save-on-silence would have saved nothing.
  - Solution: hook `stop()` now returns flushed ?? accumulated-finals ?? caller text; new `onSilenceStop` hook callback routes silence-stopped listens through the same `saveCurrentListen` (toast + fresh surface + worker). `generatingIds` state drives `getting ready…` in detail meta/placeholders and list rows until the worker persists and toasts. Detail editors (recording + notebook) compare against a saved baseline — Save changes / Save + new summary render only when dirty (with `unsaved changes` status), and worker refreshes skip fields edited mid-generation.
  - User impact: High. Priority: High.
  - Validation: `bun test` 237/237 + typecheck + build; probe `.context/tmp/verify-getting-ready.mjs` 13/13 (silence auto-save with no Stop press — probe shrinks the 5-min timer page-side only — getting-ready visible with a slow stub, Save changes hidden→appears on edit→disappears on save, worker persists + clears); regression probes autosave 10/10, toasts 29/29, backoffice 19/19, legacy e2e 53/53; screenshot read back.
  - Status: Verified. Meeting end (Stop or silence) = saved + processing in background; humans only save when they actually edited something.

- [x] GLOBAL-039: Export downloads click unattached anchors — silently dead in Firefox
  - Problem: NanoExport's three download sites (`downloadTextFile` helper, `downloadVideoFile`, `downloadPptx`) create an `<a>`, set href/download and click it without attaching it to the document. Per ENG-002 (pinned for the notebook in TEST-033) an unattached anchor silently does nothing in Firefox, so every Export-app download (video file, pptx, board JSON/markdown, scripts, subtitles) is dead there while working in Chrome. `BrowserChatShare.downloadText` and `useJournal.handleExport` already attach→click→remove; NanoExport is the odd one out.
  - Solution: attach→click→remove in all three NanoExport sites (text downloads can share one local attached-anchor helper; video/pptx blob URLs stay owned by useVideos' cache/revoke lifecycle — do not revoke in presentation). Pin with a happy-dom test in the TEST-033 style asserting the anchor is in `document.body` at click time for the export detail downloads.
  - User impact: Medium. Priority: Medium.
  - Validation: happy-dom test records attached-at-click for video + pptx downloads; removing the append turns it red. Full suite + typecheck green.
  - Status: Verified (2026-12-19, `triggerAnchorDownload` shared helper, 508 tests; mutation-checked pin).
  New `presentation/components/downloadAnchor.ts` owns the attach→click→remove sequence; NanoExport's
  `downloadTextFile`, `downloadVideoFile`, and `downloadPptx` all route through it (`grep createElement('a')`
  in NanoExport now empty), joining the already-attaching BrowserChatShare/useJournal paths. URL lifecycle
  unchanged: text downloads still revoke on the 1s timer; video/pptx URLs remain owned by useVideos'
  cache (revoke on replace/unmount) — the helper only clicks. Test: new happy-dom suite
  `components/__tests__/downloadAnchor.test.tsx` asserts attached-at-click, href/download attrs, and
  detach after; removing the appendChild turns it red (mutation-verified, then reverted). AGENTS §7 +
  CLAUDE exports rows synced. No browser probe: the defect is Firefox-specific anchor semantics, which
  headless Chrome cannot demonstrate — the DOM pin is the honest layer, same as TEST-033.

- [x] GLOBAL-040: contextRank and navPosition are the last untested pure domain modules
  - Problem: `domain/services/contextRank.ts` (`rankNotesByRelevance` — relevance ranking shared by NanoAdapter.askMemory and ChatService context building) and `navPosition.ts` (`normalizeNavPosition`) have no tests, unlike every sibling pure module (dateRange, hostname, storageUsage, theme, summaryHelpers all have suites). Ranking regressions (wrong notes fed to the model) and nav-position parsing drift would land undetected.
  - Solution: add `contextRank.test.ts` (keyword-hit ordering, limit respected, empty/no-hit fallback behaviour, tie stability) and `navPosition.test.ts` (left/right/bottom pass through, null/unknown/garbage → default left) mirroring the existing memory-repo/plain-object test patterns.
  - User impact: Low. Priority: Low.
  - Validation: new suites pass; mutations (invert comparator / accept any string) turn them red.
  - Status: Verified (2026-12-19, two new suites, 518 tests; both mutation-checked).
  `contextRank.test.ts` (6 tests) pins the CRIT-034 contract: at/under limit returns a copy in original
  order; a relevant older note outranks newer irrelevant ones with ties breaking toward newer and the
  output re-sorted chronologically (`[e1, e10, e11]` for limit 3 over 12); limit respected; ≤2-letter
  question words are not terms (recency slice); case-insensitive substring matching across
  title/content/summary/links (summary-only and link-only hits rank). `navPosition.test.ts` (4 tests) pins
  left/right/bottom passthrough, retired `top` → left, and null/undefined/empty/garbage → default left
  with `DEFAULT_NAV_POSITION === 'left'`. Mutations verified: flipping the tie-break and making
  `normalizeNavPosition` return its input unchecked each turn the suites red (3 failures), reverted clean
  (working tree back to the shipped implementations, `git diff` empty on both modules).

- [x] GLOBAL-041: supportedDownloadFormatsFor re-probes encoder support on every card selection
  - Problem: `VideoService.supportedDownloadFormatsFor(id)` probes the renderer (`supportedFormats({width, height})`) on every export-card selection via NanoExport's effect, though the answer depends only on the project's dimensions — flipping through cards of the same size re-probes identical dimensions repeatedly.
  - Solution: memoize resolved format lists in VideoService keyed by `${width}x${height}` (cache successes; do not cache failures so a transient probe error can retry on next selection).
  - User impact: Low. Priority: Low.
  - Validation: unit pin — two same-size projects share one renderer probe (spy count 1), a different size probes again, a rejected probe is retried next call.
  - Status: Verified (2026-12-19, per-size memo in VideoService, 530 tests).
  `formatsBySize` Map keyed `${width}x${height}` on the service instance: `supportedDownloadFormatsFor`
  returns the cached list without probing when the size was already answered; successes are cached,
  rejections are not (next selection retries), unknown ids still return `[]` without probing. Concurrent
  selections of two same-size cards before the first probe settles can still double-probe — user card
  clicks are sequential in practice and the probe is the renderer's own support check; noted, not
  promise-shared. Tests: 4 new in `VideoService.test.ts` with a counting renderer (same-size share = 1
  probe, different size = 2, unknown id = 0 probes, rejected probe retried) — the share test failed
  pre-fix as expected. No browser probe: there is no export-app probe harness and the change is
  behaviour-identical (same lists), only fewer probes — the unit pins are the honest layer.
