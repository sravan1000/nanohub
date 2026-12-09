# Summary — Performance Improvements

Append-only. Never delete, uncheck, regenerate, or renumber.

- [ ] PERF-001: The live-transcript effect `scrollTop = scrollHeight` fires on every `transcript` change — interim results at ~10/sec cause forced reflow while speaking.
  - Problem: `NanoSummary.tsx` `useEffect([transcript, listening])` scrolls unconditionally.
  - Solution: only scroll when the user is already near the bottom, or throttle with `requestAnimationFrame`.
  - User impact: Medium. Priority: Medium.
  - Validation: speaking through a 2000-word transcript doesn't jank while reading the top.
  - Status: Identified.

- [ ] PERF-002: `onresult` rebuilds `${transcript} ${final} ${interim}` from a stale closure on every interim event — O(n²) over a long session.
  - Problem: each interim event re-concatenates the full transcript string.
  - Solution: accumulate `final` in a ref and set state from `finalRef.current + interim` once per frame.
  - User impact: Medium. Priority: High.
  - Validation: a 10-minute capture doesn't slow down linearly.
  - Status: Identified.

- [ ] PERF-003: `words`/`minutes` recompute `split(/\s+/)` over the entire transcript on every interim tick.
  - Problem: derived directly in render from the full string.
  - Solution: update the count on final events only, or debounce the split.
  - User impact: Low. Priority: Medium.
  - Validation: interim ticks don't re-split a 5k-word transcript.
  - Status: Identified.

- [ ] PERF-004: The `review` tab textarea and the `record` textarea are separate instances both bound to `transcript` — typing in one re-renders the other even when off-screen.
  - Problem: `NanoSummary.tsx` holds one `transcript` state feeding both panels.
  - Solution: keep them independent (two states synced on tab entry), or lazy-mount the inactive panel.
  - User impact: Low. Priority: Low.
  - Validation: typing in review doesn't touch the record panel's DOM.
  - Status: Identified.

- [ ] PERF-005: `makeSummary` sends the *entire* transcript to Nano in one call, risking token limits and long blocking prompts on pasted meetings.
  - Problem: no chunking or input cap before `nanoService.summarize(text)`.
  - Solution: cap input at a sane limit with a tail-preserving excerpt + a "too long" hint, ahead of the chunked-summary feature (PROD-003).
  - User impact: Medium. Priority: Medium.
  - Validation: pasting 20k words doesn't hang the summary call.
  - Status: Identified.
