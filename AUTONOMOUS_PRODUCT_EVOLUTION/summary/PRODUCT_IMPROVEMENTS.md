# Summary — Product Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [ ] PROD-001: Persist in-progress transcript + summary across tab switches and reloads (draft autosave).
  - Problem: `transcript`/`summary`/`notesTitle` live only in component state; switching to `home` and back, or reloading, destroys a captured listen.
  - Solution: autosave the draft to a local key (via the container, not direct `localStorage` in the component) and restore on mount with a "draft restored" hint.
  - User impact: High. Priority: High.
  - Validation: record 100 words, switch tabs, return — transcript intact; reload restores it.
  - Status: Identified.

- [ ] PROD-002: Let the user edit the summary before "Save to NoteBook" (currently read-only `g-summary`).
  - Problem: `NanoSummary.tsx` renders the Nano summary as a `<p>`; a user who wants a tweak must re-save the raw transcript.
  - Solution: editable summary textarea that feeds `saveAsNotebook` when non-empty.
  - User impact: Medium. Priority: High.
  - Validation: summarize, edit the summary text, save; notebook holds the edited summary.
  - Status: Identified.

- [ ] PROD-003: Chunked summary for long transcripts (>~2000 words) that are currently sliced to 360 chars by the fallback.
  - Problem: `makeSummary` catch does `text.slice(0, 360)` — a 10k-word paste becomes a misleading head.
  - Solution: split into chunks, summarize each, then summarize the joins; surface chunk progress.
  - User impact: Medium. Priority: Medium.
  - Validation: paste a 3000-word transcript; summary covers its tail, not just its head.
  - Status: Identified.

- [ ] PROD-004: Summary template chip (standup / 1:1 / idea capture) should change the summary prompt, not just the title.
  - Problem: the existing chips in `NanoSummary.tsx` only set `notesTitle`; the summary prompt is one-size-fits-all.
  - Solution: pass the chosen template into `nanoService.summarize` as a focus hint (bullets for standup, open-loops for ideas).
  - User impact: Medium. Priority: Medium.
  - Validation: summarizing the same transcript as "standup" vs "idea capture" yields visibly different framings.
  - Status: Identified.

- [ ] PROD-005: Ground the "Improve in Nano Chat" handoff in the saved note's actual content *and* summary, with a visible confirmation that the handoff landed.
  - Problem: `sendToChat` concatenates raw `{content, summary}` and navigates; if chat is already open the handoff is lost (see chat ENG-003) with no feedback.
  - Solution: keep the format but show a transient "sent to chat — open it" confirmation after navigation.
  - User impact: Low. Priority: Medium.
  - Validation: handoff text in chat reads `Improve this note: … summary: …`; a confirmation is shown.
  - Status: Identified.
