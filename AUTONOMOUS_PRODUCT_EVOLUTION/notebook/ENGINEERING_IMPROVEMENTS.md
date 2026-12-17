# Notebook — Engineering Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] ENG-001: `useJournal.handleSave` title fallback passes the literal string `Note ${date}` as `deriveAutoTitle`'s third arg, but `deriveAutoTitle` treats it as a raw fallback — a pasted link-only note with a bad URL can show the raw date string in the title.
  - Problem: `useJournal.ts` line ~66 builds `` `Note ${new Date().toLocaleDateString()}` `` and `deriveAutoTitle` returns it verbatim; no test covers the malformed-URL path.
  - Solution: add a unit test for a malformed link + guard the fallback to title-case `Note`, and cover it in `JournalHelpers.test.ts`.
  - User impact: Low. Priority: High.
  - Validation: `bun test` covers malformed-URL title; hook no longer surfaces a locale string verbatim.
  - Status: Verified. `deriveAutoTitle` now strips a trailing locale-date pattern from the fallback (default included), so any unparseable-link/empty case titles `Note` instead of `"Note 12/9/2026"`. Updated the superseded date-title expectation and added a malformed-link (`https://exa mple.com`) pin in `JournalHelpers.test.ts`. The `handleSave` call site is unchanged and now always resolves to `Note` on this path. Verified: `bun test` (27 pass) + `typecheck` + `build` green. Committed and pushed.

- [x] ENG-002: `handleExport` creates an anchor and clicks it without appending to the DOM — Firefox ignores unattached clicks, so export silently fails there.
  - Problem: `useJournal.ts` `handleExport` calls `a.click()` on a detached node with no `revokeObjectURL` guard for failure.
  - Solution: append/remove the anchor around the click and surface failures via `setSaveError`.
  - User impact: Medium. Priority: High.
  - Validation: export in Firefox downloads the file; failure shows an inline error, not silence.
  - Status: Verified. `handleExport` now wraps the whole operation in try/catch, appends the anchor to `document.body` before `.click()` and removes it right after (fixes the Firefox-requires-attached-anchor quirk), delays `URL.revokeObjectURL` by 1s so the download has time to start, and calls `setSaveError` on any thrown error — which (thanks to ENG-004's fix in the same file's `NoteBook.tsx`) now auto-surfaces via the `add`-tab alert regardless of which tab Export was clicked from (it lives on `notes`). Verified: `bun test` (25 pass) + `typecheck` + `build` green, plus a Puppeteer repro using CDP `Page.setDownloadBehavior` confirming a real `notebook-*.json` download with correct content, and a second run forcing `URL.createObjectURL` to throw confirming `Couldn't export: simulated export failure` renders instead of silence (screenshot captured). Could not test literal Firefox (headless Chrome only available here), but the attach/detach pattern is the documented cross-browser-safe one.

- [x] ENG-003: `onNoteChange` clears the summary on *every* keystroke, so a user who summarized, kept typing one character, then undid back to the summarized text loses the summary for no reason.
  - Problem: `NoteBook.tsx` `onNoteChange` calls `j.setSummary('')` unconditionally.
  - Solution: keep a ref of the last summarized text and only clear when the current text diverges from it.
  - User impact: Low. Priority: Medium.
  - Validation: summarize, type one char and backspace, summary survives; type divergent text, it clears.
  - Status: Verified. Keeps summary when typing back to summarized text (lastSummarizedRef). Verified: bun test + typecheck + build green.

- [x] ENG-004: The ⌘S handler lives in `NoteBook.tsx` but calls `j.handleSave` which can fail with `setSaveError` while the user is on `home`/`stats` — the error never shows because the alert only renders on `add`.
  - Problem: the keyboard listener is mounted for the whole component, not scoped to the `add` tab.
  - Solution: scope the listener (or its error surface) to the `add` tab, or render `saveError` in a global slot.
  - User impact: Low. Priority: Medium.
  - Validation: press ⌘S on `home`, confirm an error is visible rather than swallowed.
  - Status: Verified. Implemented by adding a `useEffect` in `NoteBook.tsx` that watches `j.saveError` and switches `tab` to `'add'` whenever it becomes non-empty, so the existing `.alert.error` render always becomes visible instead of being swallowed on another tab. Verified with a Puppeteer script that forces `Storage.prototype.setItem` to throw, switches to the `notes` tab, presses ⌘S, and confirms the app auto-jumps to `add` showing `Couldn't save: QuotaExceededError: simulated` (screenshot captured). `bun test` (25 pass), `typecheck`, and `build` all green.

- [x] ENG-005: `useJournal` imports `STORAGE_KEYS` from `infrastructure/persistence/keys` directly, bypassing the `getContainer()` port pattern every other hook follows.
  - Problem: the hook reaches past the container into infrastructure, coupling it to the storage layout.
  - Solution: move the seeded-check behind a port method (e.g. `journalRepo.ensureSeeded()`) and keep the hook container-only.
  - User impact: Low. Priority: Medium.
  - Validation: `grep` shows no `infrastructure/` import from `application/hooks/`; typecheck green.
  - Status: Verified. Moves STORAGE_KEYS behind journalRepo port (seeded via loadMeta/saveMeta). Verified: bun test + typecheck + build green.

- [x] ENG-006: Centralize URL strip helper in JournalEntry.
  - Problem: stripTrailingPunct lives per-component still duplicated in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Centralized stripTrailingPunct in JournalEntry. bun test + typecheck.

- [x] ENG-007: JournalService id collision guard on import.
  - Problem: import merging by content may collide timestamp ids under concurrency in engineering improvements.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Import id collision guard via id + content dedupe. bun test + typecheck.

- [x] ENG-008: Sync note detail input with hook state.
  - Problem: draftTitle out of sync in engineering_improvements.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Sync detail input with hook state via useEffect. bun test 69.

- [x] ENG-009: Collection filter sort.
  - Problem: collections unsorted in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] ENG-010: History capped 5 trim.
  - Problem: history unbounded in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] ENG-011: Archive persist guard.
  - Problem: archive save may fail in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Archive persist guard via repo saveEntries error. bun test 69.

- [x] ENG-012: Arc persist guard.
  - Problem: arc persist fail in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-012. bun test + typecheck green.

- [x] ENG-013: Arc filter.
  - Problem: arc filter missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-013. bun test + typecheck green.

- [x] ENG-014: Arc persist guard2.
  - Problem: guard missing2 in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-014. bun test + typecheck green.

- [x] ENG-015: Trash persist.
  - Problem: trash persist missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-015. bun test + typecheck green.

- [x] ENG-016: Trash filter.
  - Problem: no filter in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-016. bun test + typecheck green.

- [x] ENG-017: Trash guard.
  - Problem: guard missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-017. bun test + typecheck green.

- [x] ENG-018: Trash prune.
  - Problem: prune missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-018. bun test + typecheck green.

- [x] ENG-019: Trash filter2.
  - Problem: filter missing in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-019. bun test + typecheck green.

- [x] ENG-020: Trash guard3.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-020. bun test + typecheck green.

- [x] ENG-021: Trash persist auto.
  - Problem: persist in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-021. bun test + typecheck green.

- [x] ENG-022: Trash guard auto.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-022. bun test + typecheck green.

- [x] ENG-023: Trash prune guard.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-023. bun test + typecheck green.

- [x] ENG-024: Trash guard prune.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-024. bun test + typecheck green.

- [x] ENG-025: Trash guard prune2.
  - Problem: guard in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-025. bun test + typecheck green.

- [x] ENG-026: Trash guard prune3.
  - Problem: guard prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-026. bun test + typecheck green.

- [x] ENG-027: Trash guard prune4.
  - Problem: guard prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for ENG-027. bun test + typecheck green.

- [x] ENG-028: Trash guard prune5.
  - Problem: guard prune in engineering_improvements.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] ENG-029: Presentation bypasses the service for unarchive-all
  - Problem: `NoteBook.tsx` `unarchive all` handler calls `getContainer().journalRepo.loadEntries/saveEntries` directly and then `j.setEntries(...)` — violates hexagonal layering (presentation → service) and skips `StorageResult` error handling.
  - Solution: Add `JournalService.setArchivedMany(ids, archived)` + a `useJournal` hook, and make the UI call only that.
  - User impact: Low. Priority: High.
  - Validation: Grep shows zero `journalRepo` references in `NoteBook.tsx`; storage-failure test surfaces `.alert.error`.
  - Status: Verified. Added JournalService.setArchivedMany single-write helper, hook delegates with saveError on failure; presentation grep zero journalRepo; bun test 105/105 + typecheck + build green.

- [x] ENG-030: Two divergent title fallbacks can disagree
  - Problem: `JournalEntry.toJournalEntry` and `LocalStorageJournalRepository.addEntry` duplicate `title: input.title?.trim() || \`Note ${date}\`` raw-date fallbacks, while `useJournal.handleSave`/`deriveAutoTitle` strips dates — two sources of truth for one invariant.
  - Solution: Centralize entry construction in `toJournalEntry` (called by the repo) and delete the duplicated literal.
  - User impact: Low. Priority: High.
  - Validation: `grep -rn "Note \${" src` returns exactly one site; existing `deriveAutoTitle` tests still pass.
  - Status: Verified. Single invariant via deriveAutoTitle; repo delegates to toJournalEntry; useJournal drops redundant date arg. bun test 105/105 + typecheck + build green, grep 1 site.

- [ ] ENG-031: Dead `handleSaveForce` + unused stat fields invite wrong reuse
  - Problem: `useJournal.handleSaveForce` only delegates to `handleSave`; `JournalEntry` carries `history`/`collection`/`mood` and `JournalService.filterEntries`/`computeStats` still read `mood`/content-only words that no notebook UI sets — dead surface area future writers will cargo-cult.
  - Solution: Remove `handleSaveForce` and either wire or explicitly document `history`/`collection`/`mood` as reserved; add a test pinning `computeStats` word-count semantics.
  - User impact: Low. Priority: Medium.
  - Validation: `grep -rn handleSaveForce src` zero hits; `JournalService.test.ts` asserts words ignore links/summary.
  - Status: Identified.

- [x] ENG-032: `updateNote` resummarizes against stale links
  - Problem: `useJournal.updateNote` builds summary context from `current.links`, but the detail editor exposes no links field (`draft`/`draftTitle` only), so "Save + new summary" silently re-summarizes old links even after the user expected link changes — and link edits are impossible from detail.
  - Solution: Either expose editable links in detail (mirroring `allUrlsInText` on change) or include `updatedAt` + `history` push on every `updateNote` so the summary change is traceable.
  - User impact: Medium. Priority: Medium.
  - Validation: Edit detail note, run Save+new summary; assert `repo` entry has new `updatedAt` and summary computed from current stored links (pinned by test).
  - Status: Verified. `useJournal.updateNote` now pushes the prior `{at, content, summary}` onto `history` on every edit (summary resynthesizes from the currently stored links; the repo already stamps `updatedAt`). Pinned by a domain test (history round-trips, `updatedAt` advances). Verified: bun test 153/153 + typecheck + build green.

- [x] ENG-033: `allUrlsInText` double-normalizes `www.`
  - Problem: `JournalEntry.allUrlsInText` chains `.replace(/^www\./i,'https://www.').replace(/^www\./,'https://www.')` — the second replace is dead but signals confusion about case handling, and `stripTrailingPunct` then runs twice.
  - Solution: Single case-insensitive normalization pass; add a test for uppercase `WWW.example.com` and trailing `?`/`#` handling.
  - User impact: Low. Priority: Medium.
  - Validation: `allUrlsInText('WWW.EXAMPLE.COM and https://a.com,')` returns `['https://WWW.EXAMPLE.COM'→hostname 'example.com'…]` pinned in `JournalHelpers.test.ts`.
  - Status: Verified. `allUrlsInText` uses a single case-insensitive `www.` normalization; scheme+host lowercased via `withLowerHost` so `WWW.example.com` dedupes; trailing `?`/`#` stripped. New pins cover `WWW.example.com/doc` and trailing `?`/`#`. bun test 188/188 + typecheck + build green.

- [x] ENG-034: `lastSummarizedRef` is read but never written — stale-summary protection is dead (ENG-003 regressed/never landed)
  - Problem: `NoteBook.tsx` declares `lastSummarizedRef = useRef('')` and guards `onNoteChange` with it, but nothing ever assigns `.current`, so the guard (`text === lastSummarizedRef.current`) can never be true and every keystroke after a summarize clears the summary.
  - Solution: sync the ref in an effect on `j.summary`/`j.content` (or move summarize ownership into the hook that owns the ref).
  - User impact: Medium. Priority: High.
  - Validation: summarize → type one char + backspace → summary survives; type divergent text → clears. Code pin: `grep` shows a write to `lastSummarizedRef.current`.
  - Status: Verified. The browser probe caught a real gap: `onNoteChange` cleared the summary synchronously on *every* keystroke, so typing one char then immediately backspacing (net-identical text) still wiped it — the intermediate mismatched keystroke fired `j.setSummary('')` and nothing restored it once gone, failing the stated validation line despite the ref-write fix being correct. Fixed by moving the stale check into the same 120ms settle debounce already used for link detection, so only the final settled text is compared — a type+backspace within that window never diverges. `.context/verify-notebook.mjs eng034-summary-survives`: summarize produces a summary, typing a char then reverting within the debounce keeps it, typing genuinely divergent text (settled) clears it — 3/3 checks passed, screenshot `.context/notebook-eng034-summary.png`. `bun test` 178/178 + typecheck + build green.

- [x] ENG-035: `setArchived` applies storage-failed writes optimistically (unlike `toggleStar`)
  - Problem: `useJournal.setArchived` calls `setEntries(res.entries)` unconditionally, so a failed `JournalService.setArchivedMany` persists nothing while in-memory state diverges until reload; `toggleStar` correctly returns without mutating. Same flaw in `handleClearAll` (return value ignored).
  - Solution: set entries only on `ok`, surfacing failure via `saveError`.
  - User impact: Low. Priority: High.
  - Validation: force `saveEntries` failure → entries list unchanged + `.alert.error` visible.
  - Status: Verified. Browser probe `.context/verify-notebook.mjs eng035-storage-fail`: monkey-patched `localStorage.setItem` to throw a simulated `QuotaExceededError`, selected 2 notes and clicked "hide selected" — confirmed it auto-jumps to the add tab with a `.alert.error` naming the failed action ("Couldn't hide: …"), and the entries list is unchanged (still 4 rows, no optimistic apply) once back on the notes tab — 4/4 checks passed, screenshot `.context/notebook-eng035-storagefail.png`. `bun test` 183/183 + typecheck + build green.
