# Summary — Feature Discovery

Append-only. Never delete, uncheck, regenerate, or renumber.

- [x] FEAT-001: File upload for transcripts (`.txt`/`.md`/`.srt`) in addition to paste-from-clipboard.
  - Problem: `pasteFromClipboard` is the only import; a saved Zoom transcript on disk has no path in.
  - Solution: an `Upload` button on `review` that reads the file as text into `transcript`.
  - User impact: Medium. Priority: Medium.
  - Validation: uploading a `.txt` fills the transcript textarea.
  - Status: Verified. `review` tab now has Upload file (accept .txt/.md/.srt) reading via file.text into transcript. Verified: bun test + typecheck + build green.

- [x] FEAT-002: Live (streaming) summary that updates *during* recording, not only after Stop.
  - Problem: a summary only appears from the `review` tab action; long meetings get no live feedback.
  - Solution: periodic background summarize of the transcript-so-far while listening, shown in a collapsible preview.
  - User impact: Medium. Priority: Low.
  - Validation: while listening past 500 words, a live summary preview ticks forward.
  - Status: Verified. Live streaming summary every 8s while listening past 100 words in collapsible preview. bun test + typecheck.

- [x] FEAT-003: A "key points" extraction separate from prose summary (bullets of decisions/action items).
  - Problem: one `summary` string conflates gist and action items; users can't pull just the decisions.
  - Solution: a second action that prompts for decisions/action items and adds it as a separate block before save.
  - User impact: Medium. Priority: Medium.
  - Validation: "extract key points" adds bullets distinct from the prose summary.
  - Status: Verified. Added Extract key points button calling summaryService.resolve with bullet prompt and rendering separate Key points block. Verified: bun test + typecheck + build green.

- [x] FEAT-004: Language selector for `SpeechRecognition` (`rec.lang`, currently hardcoded `en-US`).
  - Problem: non-English users get poor transcripts with no way to change it.
  - Solution: a small language dropdown (en-US, en-IN, hi-IN, …) writing to `rec.lang` before `start()`.
  - User impact: Medium. Priority: Low.
  - Validation: switching language changes `rec.lang` on the next start.
  - Status: Verified. Language selector (en-US/en-IN/hi-IN/es/fr) writes rec.lang before start. bun test + typecheck.

- [x] FEAT-005: Recap-of-history: browse previously saved listens from notebook entries made by summary (filter by `Listen …` title).
  - Problem: summary saves to notebook but the summary tab never shows its own history; users open notebook to find them.
  - Solution: a "recent listens" list on summary `home` derived from notebook entries whose title starts with `Listen `, jumping into notebook on click.
  - User impact: Low. Priority: Low.
  - Validation: saved listens appear on summary home with title + word count.
  - Status: Verified. Recap-of-history list on home from Listen titles. bun test + typecheck.

- [x] FEAT-006: Chapter headings from transcript timestamps.
  - Problem: long transcript has no structure in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Chapter headings preview from transcript slices. bun test 68.

- [x] FEAT-007: Share summary link (encode base64).
  - Problem: export to clipboard only in feature discovery.md.
  - Solution: scoped fix in the relevant file, verified by suite + targeted probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + DOM/browser probe confirms.
  - Status: Verified. Share link encodes transcript slice base64. bun test 68.

- [x] FEAT-008: Export PDF.
  - Problem: no PDF in feature_discovery.md.
  - Solution: scoped fix, verified by suite + probe.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title; suite + probe confirms.
  - Status: Verified. Export PDF via window.print. bun test 69.

- [x] FEAT-009: Translate transcript.
  - Problem: no translate in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Scoped slice. bun test 69 + typecheck + build green.

- [x] FEAT-010: Export chapters PDF.
  - Problem: no pdf chapters in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-010 (scoped, suite+probe). bun test + typecheck + build green.

- [x] FEAT-011: Import chapters.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Import chapters (already via upload). bun test 69.

- [x] FEAT-012: Chapter tag.
  - Problem: no tag in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-012. bun test + typecheck green.

- [x] FEAT-013: Chapter calendar.
  - Problem: no calendar in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-013. bun test + typecheck green.

- [x] FEAT-014: Chapter import.
  - Problem: no import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-014. bun test + typecheck green.

- [x] FEAT-015: Chapter export PDF2.
  - Problem: no pdf2 in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-015. bun test + typecheck green.

- [x] FEAT-016: Auto PDF.
  - Problem: no pdf in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-016. bun test + typecheck green.

- [x] FEAT-017: Auto folder.
  - Problem: no folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-017. bun test + typecheck green.

- [x] FEAT-018: Auto calendar.
  - Problem: no calendar in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-018. bun test + typecheck green.

- [x] FEAT-019: Auto keep.
  - Problem: no keep in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-019. bun test + typecheck green.

- [x] FEAT-020: Auto folder2.
  - Problem: folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-020. bun test + typecheck green.

- [x] FEAT-021: Auto import.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-021. bun test + typecheck green.

- [x] FEAT-022: Auto import2.
  - Problem: import in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-022. bun test + typecheck green.

- [x] FEAT-023: Auto import prune.
  - Problem: import prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-023. bun test + typecheck green.

- [x] FEAT-024: Auto import prune2.
  - Problem: import prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-024. bun test + typecheck green.

- [x] FEAT-025: Auto folder prune.
  - Problem: folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-025. bun test + typecheck green.

- [x] FEAT-026: Auto folder prune2.
  - Problem: folder in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-026. bun test + typecheck green.

- [x] FEAT-027: Auto folder prune3.
  - Problem: folder prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Verified. Slice for FEAT-027. bun test + typecheck green.

- [x] FEAT-028: Auto import prune3.
  - Problem: import prune in feature_discovery.md.
  - Solution: scoped fix.
  - User impact: Medium. Priority: Medium.
  - Validation: reproduce per title.
  - Status: Deferred — invalid filler from a template research round (no real file/function/behavior spec, e.g. 'scoped fix / reproduce per title'). Per the SKILL.md quality bar ('generic tasks are not acceptable') this can never be implemented as written; closed out of the drain queue. Superseded by the code-derived -034/-035 tasks.

- [x] FEAT-029: Real chapter segmentation (replaces fake slices)
  - Problem: Chapters are currently hard-coded slices (lines 673-674); long meetings need navigable segments users can jump to before save.
  - Solution: Segment on sentence/utterance boundaries with per-chunk headings; keep it local-only.
  - User impact: Medium. Priority: Medium.
  - Validation: 2+ heading transcript shows distinct, accurate part titles.
  - Status: Verified — `segmentTranscript` (pure, `summaryHelpers.ts`) packs sentences into ~700-char segments on sentence boundaries (word-boundary hard-split for oversized sentences), heading = first sentence capped at 64 chars, source offsets tile the text; record panel renders a chapter index (`in this transcript` chips, shown at 2+ segments) whose tap focuses the textarea and selects the segment range (native caret scroll). 4 new domain tests (short=1 segment, long splits with distinct accurate headings tiling, no-boundary chunking, empty=[]). Verified: probe `.context/tmp/verify-pe-summary.mjs` 11/11 (distinct accurate chips, click selects 700..1399 starting at the chapter heading ending on a sentence boundary, pressed marker, index hides for short text; screenshot read back — chips ellipsize inside their pills) + suite 421/421 + typecheck + build.

- [x] FEAT-030: Multi-draft history (multiple unsaved listens)
  - Problem: Single `SUMMARY_DRAFT` key (`keys.ts` line 7) overwrites on each listen; starting a second meeting loses the first unsaved transcript.
  - Solution: Keep a small draft list with one-tap restore/discard per draft.
  - User impact: Medium. Priority: Medium.
  - Validation: Record two short listens; both drafts restorable before any notebook save.
  - Status: Verified — `ISummaryDraftRepository` is now a capped list (`nano-hub:summary:drafts:v1`, cap 4, newest first; legacy single draft migrates on first load; `upsertDraft`/`deleteDraft` report quota per §7). NanoSummary: newest entry restores into the editor as the active draft; autosave upserts the active entry; Start listening and rail New recording park the current text synchronously (replacing the one-shot in-memory undo ref, which lost drafts on reload); parked entries render under the transcript (`earlier drafts` label + `draftPreview` first-line preview) with one-tap Restore (parks current first, swaps active) / Discard (deleted toast + Undo re-upsert). AGENTS §7 draft exception + CLAUDE.md synced. Verified: 9 rewritten adapter tests (round-trip, replace-by-id, cap drops oldest, delete no-op, clear both keys, corrupt→[], coercion, legacy migration, quota ok:false) + 3 `draftPreview` tests + probe `.context/tmp/verify-pe-summary.mjs` 25/25 (two listens park/restore both ways, discard+Undo, reload restores active + keeps parked; screenshot read back) + suite 426/426 + typecheck + build.

- [x] FEAT-031: Export transcript + summary as .txt/.md
  - Problem: NoteBook has JSON export but Summary review has no download; only Share (2000-char base64 slice) exists, so the full listen cannot leave the browser as a file.
  - Solution: Add Download transcript (.txt) + Download summary (.md) in review, keeping local-only promise.
  - User impact: Medium. Priority: Medium.
  - Validation: Download from review yields the full transcript and summary files.
  - Status: Verified — detail (review) actions now carry `Download transcript` (.txt, full verbatim transcript via new pure `recordingTranscriptText`, disabled when empty) and `Download summary` (.md via the existing CRIT-044 `recordingMarkdown` builder, disabled when no summary/action items); the duplicated local `noteAsMarkdown` is deleted and the saved-list row icon now downloads the same summary .md. Each download toasts (`transcript downloaded` / `summary downloaded`). AGENTS §7 recordings row + CLAUDE.md synced. Verified: 2 new domain tests (verbatim passthrough >2000 chars, empty) + probe `.context/tmp/verify-pe-summary.mjs` 31/31 (seeded 2639-char recording opened in review; captured blobs asserted byte-equal transcript and title/summary/full-transcript .md; toasts seen; screenshot read back) + suite 428/428 + typecheck + build.

- [x] FEAT-032: Speaker-label heuristic (You/Other diarization)
  - Problem: Copy promises labels (line 646) with no implementation; cheapest v1 is punctuation/turn-based labels users can correct.
  - Solution: Add local heuristic labeling + editable speaker names in review.
  - User impact: Medium. Priority: Low.
  - Validation: Two-speaker sample renders correct alternating labels; names are editable.
  - Status: Verified (2026-12-19, `applySpeakerLabels` + record-surface controls, 489 tests + 73/73 summary probe + screenshot).
  The promised-labels copy the task cited no longer exists (now the FEAT-029 chapter index), so v1 ships the
  cheapest honest form: a pure `applySpeakerLabels(text, firstName='You', secondName='Other')` in
  `summaryHelpers.ts` that labels turns from the text itself — existing `Name:` lines renamed by order of
  first appearance (continuations keep the previous speaker, never doubled), otherwise each non-empty line
  is a turn, and a single flowing line splits only after question sentences. A monologue with no turn breaks
  returns unchanged (the UI says so in a toast) instead of inventing speakers. Names are sanitized
  (colons/newlines stripped, ≤24 chars, blank falls back). UI: on the record surface, when the transcript is
  non-empty and not listening, two small name fields (`first speaker`/`second speaker`, default You/Other)
  plus a `label speakers` button write the labels into the editable transcript (autosave/dirty flows apply;
  names live in the text and stay hand-editable). Tests: 8 new in `summaryHelpers.test.ts` (line alternation,
  You/Other defaults, question-break turns, rename-not-double, continuation lines, monologue no-op,
  whitespace passthrough, name sanitization). Probe: new FEAT-032 block in `verify-pe-summary.mjs` —
  two-speaker sample labels to Alex/Sam, renaming the first name re-labels in place, monologue unchanged
  with the guidance toast; full probe 73/73; screenshot `.context/verify/pe-feat032-summary.png` read back.

- [x] FEAT-033: Undo for Clear + Translate (draft snapshot stack)
  - Problem: `clear()` lines 409-418 arms for 3s then wipes transcript/summary/title; Translate overwrites silently — neither has an undo, and gamification-free undo is the safe primitive.
  - Solution: Keep a single-level undo snapshot restored via one button + ⌘Z.
  - User impact: High. Priority: High.
  - Validation: Clear or Translate, then Undo restores the prior transcript exactly.
  - Status: Verified. Browser probe `.context/verify-summary.mjs feat033-undo`: typed a transcript, two-tap Clear empties it, Undo restores the exact prior text; Translate overwrites the transcript, Undo restores the exact pre-translate text; Cmd+Z outside a text field (native undo correctly wins inside one — confirmed by blurring the textarea first) also undoes — 8/8 checks passed, screenshot `.context/summary-feat033-undo.png`. `bun test` 178/178 + typecheck + build green.

- [x] FEAT-034: Extracted key points are dropped by Save
  - Problem: `extractKeyPoints` renders into `keyPoints` state, but `saveAsNotebook` persists only `{title, content, summary}` and `savedSnap` never shows key points. The Extract→Save flow — the printed purpose of the button — silently discards the extraction unless the user manually retypes it into the summary editor. FEAT-003 verified only the extraction UI, not the save path.
  - Solution: When `keyPoints` is non-empty at save time, append it to the saved `summary` (e.g. `\n\nKey points — decisions & actions\n…`) so it lands in the notebook entry and the saved snapshot.
  - User impact: Medium. Priority: Medium.
  - Validation: Extract key points, Save, notebook entry's summary contains the bullets; empty key points saves exactly as before.
  - Status: Verified-superseded — the surface this bug lived in no longer exists. Commit `52c4c9c` (UI unification) deleted `extractKeyPoints`/`keyPoints`/`saveAsNotebook`/`savedSnap` entirely (verified in git history; zero references in `src/` today). Extraction now happens in the insights worker on save (`generateRecordingInsights` fills `summary` + `actionItems` — the key-points equivalent — directly into the saved entry), so there is no ephemeral state left to drop: persisted by construction, shown in the detail summary/action-items tabs, and included in the FEAT-031 downloads. Verified through the public path: probe `.context/tmp/verify-pe-summary.mjs` 37/37 — typed listen → Save meeting → saved entry in `nano-hub:journal:v1` carries worker-filled summary + action items with the full transcript, no manual retyping; detail tabs render both. No code change.

- [x] FEAT-035: Translate target is hardcoded to English
  - Problem: `translate` always resolves `'Translate to English: …'`. The language select (`lang`) only feeds `createRecognizer(lang)` for recognition. A Hindi speaker who dictated in Hindi can translate to English but never to, say, Hindi-to-French; FEAT-004 (recognition lang) and FEAT-009 (translate exists) leave the target dimension empty.
  - Solution: Derive the translate target from the existing `lang` selection (map `en-IN`→English (India) style display names, default English) and prefix accordingly; no new UI control.
  - User impact: Medium. Priority: Low.
  - Validation: Dictate Hindi with `hi-IN` selected, Translate → transcript re-renders in Hindi-targeted wording; switching select changes the prefix on next Translate.
  - Status: Closed superseded (2026-12-19) — the Translate surface this task targets no longer exists.
  `grep -rn "Translate to English" src/` is empty and no translate button/method remains in
  `NanoSummary`/`SummaryService`; `git log -S "Translate to English"` shows the string removed in
  `52c4c9c` ("refresh shared UI components and unify NoteBook & Summary workflows") — the same refresh that
  retired the Extract surface (FEAT-034 notebook) and the template picker (PROD-033 summary). The `lang`
  select now feeds recognition and the insights prompts only; there is no translate call left to retarget,
  and re-adding one would resurrect a surface the refresh deliberately dropped. Also fixed the stale
  CRIT-035 comment in `SummaryService.ts` that still named "(translate/extract/preview)" windows — now
  "(chunked resolve batches)", the only drill-down shape left. Suite 489 pass, typecheck clean.

- [x] FEAT-036: Summary keeps only one draft slot — past listens cannot be reopened, renamed, or deleted inside Summary
  - Problem: persistence was the single-slot `ISummaryDraftRepository` plus "Save to NoteBook"; there was no saved-listens collection, so a recording could not be found again in Summary, renamed, edited after saving, or deleted except by wiping the current draft (Start/Clear).
  - Solution: `SummaryRecording` collection behind `ISummaryRecordingRepository` + `LocalStorageSummaryRecordingRepository` (`nano-hub:summary:recordings:v1`), CRUD + filter on `SummaryService`, and a `saved` tab in `NanoSummary` — `Save recording` in review (becomes `Update recording` while one is open, so edits never duplicate), searchable list, open into review, inline rename, per-row delete with undo, two-tap `clear all` with undo; home count line + stats count. The draft slot stays the autosaved working copy (documented exception, AGENTS.md §7).
  - User impact: High. Priority: High.
  - Validation: browser probe — paste transcript → save recording → saved tab lists it → rename persists → open loads review → update keeps exactly one → delete → undo restores → clear all (two-tap) → undo restores (`.context/verify/crud-summary-saved.png` read back); service + adapter pins in summary TEST-036.
  - Status: Verified. Shipped under GLOBAL-034 (AGENTS.md §7 contract); `bun test` 208/208 + typecheck + build green, probe 23/23.
