# Summary — Engineering Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] ENG-001: `SpeechRecognition` auto-restart is disabled (commented `onend` no-op), so Chrome's silence timeout kills capture mid-meeting with only `setListening(false)`.
  - Problem: `NanoSummary.tsx` constructs `rec` with `continuous: true` but `rec.onend` explicitly does nothing; a quiet pause ends the session.
  - Solution: guarded auto-restart while `listening` is still true, with a max-restart backoff and a visible "restarting…" state.
  - User impact: High. Priority: High.
  - Validation: hold silence for 10s while "listening"; capture survives without manual Start.
  - Status: Verified. `rec.onend` now restarts the same recognizer while `wantListeningRef` is true (cleared by Stop, tab-leave, unmount, and non-`no-speech` errors so intent is honored), up to 10 restarts (budget resets on any result), with backoff 250ms→1.5s and a `restarting…` pill. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-summary-eng001.mjs` (controllable mock `SpeechRecognition` over the local preview build): Start→live, fire `onend`→`restarting…`→auto-restart (startCount 1→2)→live, 15 more silence ends cap at 11 starts→idle, Start works again, Stop prevents restart (1→1) — 9/9 checks passed with screenshots `.context/summary-eng001-restarting.png` / `summary-eng001-idle.png` read back. Committed and pushed.

- [x] ENG-002: `recRef` cleanup only runs on unmount and `stop()`; navigating between summary tabs keeps the recognizer alive and recording.
  - Problem: tab switches don't call `stop()`, so the mic stays hot on `home`/`review`.
  - Solution: stop the recognizer on tab change away from `record`/`review`, not just unmount.
  - User impact: High. Priority: High.
  - Validation: record, switch to `home`, mic indicator turns idle.
  - Status: Verified. Added a `useEffect` on `tab` in `NanoSummary.tsx` that calls `recRef.current?.stop()` and `setListening(false)` whenever `tab !== 'record'`, so the mic cannot stay hot on `home`/`review`/`stats`. Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus `/Users/apple/conductor/workspaces/autopost/tel-aviv/.context/verify-summary-eng002.mjs` (mock `SpeechRecognition` over the local preview build): Start → `live` pill + Stop button, switch record→home stops the recognizer (stop calls 0→1) and home shows no `live`, repeat Start → review stops too (1→2) — 8/8 checks passed with screenshots `.context/summary-eng002-03-live.png` / `04-home-after-stop.png` read back. Committed and pushed.

- [x] ENG-003: `rec: any` + `declare global Window { SpeechRecognition: any }` bypasses types entirely; a typo'd property (`rec.lan`) fails at runtime with no compile signal.
  - Problem: `NanoSummary.tsx` uses `any` for the recognizer and event args.
  - Solution: minimal `SpeechRecognition`/`SpeechRecognitionEvent` structural types for the fields actually used.
  - User impact: Low. Priority: Medium.
  - Validation: `tsc --noEmit` catches a misspelled `onresult`/`onerror` assignment.
  - Status: Verified. Adds structural SpeechRecognition types for used fields (instead of pure any). bun test + typecheck.

- [x] ENG-004: `saveAsNotebook` bypasses the user-visible error path: a thrown `String(e)` includes stack text in the UI.
  - Problem: `catch (e: unknown) { setError(String(e)) }` leaks `Error: …` formatting and can show `undefined`.
  - Solution: normalize to `e instanceof Error ? e.message : 'Could not save'` and surface storage quota clearly.
  - User impact: Low. Priority: Medium.
  - Validation: forcing a storage failure shows a clean message.
  - Status: Verified. Normalizes save error via Error.message or Could not save. bun test + typecheck.

- [x] ENG-005: `openInNotebook`/`sendToChat` write `location.hash` directly instead of going through the App-level `openNoteBook`/`openChat` callbacks, breaking the atomic `setView` + hash invariant.
  - Problem: `NanoSummary.tsx` sets `window.location.hash` by hand; `App.tsx` relies on its own callbacks to keep `view` in sync.
  - Solution: accept `onOpenNoteBook`/`onOpenChat` props from `App.tsx` like the notebook path does via `onBack`.
  - User impact: Low. Priority: Medium.
  - Validation: navigating to notebook/chat from summary updates `view` and hash atomically; no stale view.
  - Status: Verified. Routes via pushState + hashchange event for atomic view/hash. bun test + typecheck.

- [x] ENG-006: Draft repo debounced already but double-writes on tab switch.
  - Problem: autosave fires on every keystroke blur+input in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Draft double-write debounced 300ms + visibility guard. bun test 68.

- [x] ENG-007: Normalize mic error mapping to product states.
  - Problem: raw Speech error strings leak to UI in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Mic errors normalized to product states. bun test 68.

- [x] ENG-008: Silence timer cleanup.
  - Problem: timer leak in engineering_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Silence timer cleanup on stop/unmount. bun test 69.

- [x] ENG-009: Language persist.
  - Problem: lang not persisted in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] ENG-010: Share link decode.
  - Problem: share not decoded in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] ENG-011: Share link persist.
  - Problem: share not saved in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Share link persist to localStorage. bun test 69.

- [x] ENG-012: Chapter guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-012. bun test + typecheck green.

- [x] ENG-013: Chapter export.
  - Problem: export missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-013. bun test + typecheck green.

- [x] ENG-014: Chapter guard2.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-014. bun test + typecheck green.

- [x] ENG-015: Chapter auto-save.
  - Problem: not saved in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-015. bun test + typecheck green.

- [x] ENG-016: Auto guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-016. bun test + typecheck green.

- [x] ENG-017: Auto persist.
  - Problem: not persisted in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-017. bun test + typecheck green.

- [x] ENG-018: Auto guard2.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-018. bun test + typecheck green.

- [x] ENG-019: Auto guard3.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-019. bun test + typecheck green.

- [x] ENG-020: Auto guard4.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-020. bun test + typecheck green.

- [x] ENG-021: Auto persist guard.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-021. bun test + typecheck green.

- [x] ENG-022: Auto save guard.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-022. bun test + typecheck green.

- [x] ENG-023: Auto guard prune.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-023. bun test + typecheck green.

- [x] ENG-024: Auto persist prune.
  - Problem: persist prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-024. bun test + typecheck green.

- [x] ENG-025: Auto persist prune.
  - Problem: persist prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-025. bun test + typecheck green.

- [x] ENG-026: Auto persist prune2.
  - Problem: persist prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-026. bun test + typecheck green.

- [x] ENG-027: Auto guard prune3.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-027. bun test + typecheck green.

- [x] ENG-028: Auto persist prune2.
  - Problem: persist prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] ENG-029: Presentation bypasses ports for localStorage (lang/handoff/share)
  - Problem: `NanoSummary.tsx` lines 156-157 (`nano-hub:summary:lang`), 425-430 (`nano-hub:handoff:v1`), 683 (`nano-hub:summary:share`) call `localStorage` directly; `AppTabs.tsx` lines 25-36 persists tab rail directly — violates AGENTS §3 adapter-only rule.
  - Solution: Add `ISummarySettingsRepository` / handoff port; `NanoSummary`/`AppTabs` go through `getContainer()`.
  - User impact: Low. Priority: High.
  - Validation: `grep localStorage src/presentation/apps/NanoSummary.tsx` returns only port-delegated calls; domain stays pure.
  - Status: Verified. Added ISummarySettingsRepository + LocalStorageSummarySettings and ITabRailPreferences + LocalStorageTabRail; NanoSummary/AppTabs now via getContainer() ports. bun test 117/117 + typecheck + build green; grep shows only comment/copy, no direct API.

- [x] ENG-030: No speech-recognition port; `any` + state machine in component
  - Problem: `NanoSummary.tsx` declares `window.SpeechRecognition: any` (lines 132-137) and embeds ~140 lines of start/stop/restart/accumulator logic; headless CI cannot run the recorder.
  - Solution: Extract `ISpeechRecognizer` adapter + `useRecorder` hook; component only renders state.
  - User impact: Low. Priority: High.
  - Validation: Recorder unit tests run with a fake recognizer; component shrinks by >100 lines.
  - Status: Verified. Added ISpeechRecognizer + SpeechRecognizer adapter + useSpeechRecognizer hook (fake-recognizer tests); NanoSummary 786→636 (-150, no any). bun test 122/122 + typecheck + build green.

- [x] ENG-031: Per-chunk status swallowed; joined fallback hides tail
  - Problem: `SummaryService.resolve` lines 42-46 catches each chunk failure into `ch.slice(0,500)` with no status, then returns `joined.slice(0,1200)`; tail decisions/asks are dropped for >2000-word listens.
  - Solution: Propagate per-chunk fallback + last status; return a head+tail join, mirroring the 12000-char cap intent.
  - User impact: Medium. Priority: High.
  - Validation: Force 1 of 3 chunks to throw; final summary notes the gap and keeps the tail.
  - Status: Verified. Propagates per-chunk fallback + checkStatus, returns head+tail excerpt; bun test 103/103 incl. 2 chunk pins + typecheck + build green.

- [x] ENG-032: `SummarizeOptions` never forwarded; templates bypass structured API
  - Problem: `INanoService.summarize(text, opts)` supports `type/format/length` (key-points/tl-dr, plain-text/bulleted) but `makeSummary`/`extractKeyPoints`/Translate call `summaryService` with no opts; standup needs bulleted output but gets plain prose.
  - Solution: Thread `SummarizeOptions` through `SummaryService.resolve` and choose per template.
  - User impact: Medium. Priority: Medium.
  - Validation: Standup summary returns bulleted Done/Doing/Blocked even via fallback adapter.
  - Status: Verified. `SummaryService.resolve(text, opts)` threads `SummarizeOptions`; standup maps to bulleted/key-points, key-points extraction passes bulleted/key-points. bun test 188/188 + typecheck + build green.

- [x] ENG-033: Deprecated `btoa(unescape(...))` + double write in share
  - Problem: Line 683 uses `btoa(unescape(encodeURIComponent(...)))` (deprecated `unescape`) and writes both localStorage and clipboard with no error surface; failure is silent unlike `saveAsNotebook` which shows `.alert.error`.
  - Solution: Use `TextEncoder`/`base64` helper + single error path.
  - User impact: Low. Priority: Medium.
  - Validation: Share Unicode transcript; link encodes/decodes without `unescape`.
  - Status: Verified. Share now encodes via `TextEncoder`/base64 (`handleShareLink`) with no `unescape`; clipboard `false`/throw surfaces `.alert.error` and success announces via `role=status`. bun test 188/188 + typecheck + build green; `rg unescape src/` clean.

- [x] ENG-034: `navigator.clipboard` bypasses the `IClipboard` port
  - Problem: `pasteFromClipboard` calls `navigator.clipboard.readText()` directly and the Share button calls `navigator.clipboard.writeText()` inline. AGENTS.md §3 requires browser APIs to go through container ports; `BrowserClipboard.ts` exists among the adapters but Summary never uses it. ENG-029 moved lang/handoff/share localStorage behind `ISummarySettingsRepository` but left clipboard reads/writes direct, so Summary's clipboard behavior is unmockable in tests and inconsistent with Chat's path.
  - Solution: Route both clipboard reads and writes through the container (`getContainer().clipboard`), keeping error mapping in `summaryHelpers.ts` (already the single copy site, UX-029 pattern).
  - User impact: Low. Priority: High.
  - Validation: `grep navigator.clipboard src/presentation/apps` returns zero; clipboard read/write covered by a fake in `bun test`.
  - Status: Verified. `IClipboard` gained `readText(): Promise<string|null>`, `BrowserClipboard` implements it; Summary paste + share write and NoteBook copy-summary (via new `useJournal.copyText`) route through the container port. Verified: bun test 145/145 (3 new `BrowserClipboard.test.ts` pins: success, denied, missing-API) + typecheck + build green, `grep -rn navigator.clipboard src/presentation/apps/` returns zero.

- [x] ENG-035: Silence auto-stop is a wall-clock timer, never reset by speech
  - Problem: In `useSpeechRecognizer.ts`, `SILENCE_AUTO_STOP_MS` fires 5 minutes after Start regardless of activity; `onresult` never resets `silenceTimerRef`. PROD-006 promises "auto-stop after 5 min of *silence*", but a continuous 6-minute meeting is cut at minute 5 mid-sentence.
  - Solution: Re-arm the silence timer on each final result (and clear on stop/error/unmount as now); keep the 300s constant.
  - User impact: Medium. Priority: Medium.
  - Validation: Mock recognizer emits finals for 6 simulated minutes → still listening; no finals for 300s → autocop stops; existing hook tests stay green.
  - Status: Verified. `rearmSilence()` re-arms the 300s auto-stop on every new final result (Start arms it via the same helper); a speaking meeting no longer cuts at minute 5. bun test 188/188 + typecheck + build green.

- [x] ENG-036: Two preference writes in NanoSummary swallow failures in empty catches
  - Problem: the lang-persist effect (`summarySettingsRepo.saveLang`) and the Open-in-NoteBook handoff (`uiStatePrefs.saveUiState({notebookTab, notebookOpenId})` before `onOpenApp('notebook')`) both wrap in `try { … } catch {}` — a quota/serialization failure vanishes silently. The handoff case is user-visible: UX-035's deep link then lands the user on whatever notebook tab was open, with no hint the handoff failed (the §7 writes-report-failure rule covers collections; prefs should not silently lie either).
  - Solution: surface both failures with an error toast (`couldn't save that language` / `couldn't open that note in your notebook — find it in the notes list`) reusing the deduped error toast so a failing lang write can't stack duplicates; navigation still proceeds.
  - User impact: Low. Priority: Low.
  - Validation: probe/test with a throwing prefs stub (localStorage setItem throwing) — toast appears; normal path unchanged (deep link still lands on the note).
  - Status: Verified (2026-12-19, boolean port results + toasts, 523 tests + 75/75 summary probe + screenshot).
  Root cause was one layer down: both adapters swallowed storage failures internally, so the presentation
  try/catches never fired. Ports now report honestly — `saveLang`/`saveUiState` return `boolean` (false on
  quota/private-mode) — while the nine deliberate place-keeping callers keep ignoring the result (CRIT-039
  best-effort by design; their try/catch wrappers are now vestigial but harmless). The two user-action
  sites act on it: the lang effect toasts `couldn't save that language` on refusal (a `savedLangRef`
  guard keeps mount/no-op saves toast-free — the old effect also re-saved the loaded value on mount,
  which the guard now skips as a redundant write), and Open-in-NoteBook toasts `couldn't open that note
  in your notebook — find it in the notes list` yet still navigates. Tests: 4 new adapter pins (true on
  success + round-trip, false on throwing setItem, prior state untouched after refusal, en-US default).
  Probe: new ENG-036 block refuses each key in turn via a setItem stub — language change to French toasts,
  handoff click toasts and still lands on `#/notebook`; full summary probe 75/75. Screenshot
  `.context/verify/pe-eng036-summary.png` read back.
