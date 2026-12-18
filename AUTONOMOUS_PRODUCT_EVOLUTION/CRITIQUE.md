# Nano Hub — Critique Log (product + quality review)

Append-only record of adversarial reviews of the whole product (hub, settings,
NoteBook, Chat, Summary, and the shared storage/performance layers). Written by
the `critique` skill; **worked by the `product-evolution` agent**, whose drain
scans every `.md` in this folder — `CRIT-###` items below carry the same
Priority/User impact fields as the per-app backlog so they enter that queue in
order. Critique entries are never edited after the run that wrote them (append
`Seen again YYYY-MM-DD` notes only); only the fixing agent flips `[ ]` → `[x]`
at Verified.

`Bucket: Actionable` = passes the AGENTS.md/CLAUDE.md filter and can be drained
as-is. `Bucket: Owner decision` = the item questions a rule or settled product
choice and needs the owner's call before/as it is worked.

---

## Critique run — 2026-12-18 (first run)

Scope: hub + explore + global nav + settings, NoteBook, Chat, Summary, shared
storage adapters/container, build output, and test layout. Method: read the
real code end-to-end (apps, hooks, adapters, CSS, container), ran the app in
headless Chrome (desktop 1280 + phone 390, all tabs read back as screenshots),
and exercised the e2e harness (53/53). Dedupe: spot-checked against
`MASTER_INDEX.md` status (128 unchecked `*-028-033` + `GLOBAL-032-033` at
round 23); where an existing backlog ID covers the same ground the fixing
agent should reference it rather than duplicate the work — this run only
raises critiques the backlog does not already carry as doubts.

**Verdict — the five risks that matter most:**

1. A single render throw anywhere white-screens the whole hub — there is no
   error boundary, so there is no way back to settings or home from inside
   the app (CRIT-001).
2. All user data lives in a handful of whole-collection `localStorage` JSON
   blobs (~18 keys, no meter, no visible ceiling) — fine at seed-data scale,
   unexamined at a year of real use (CRIT-006, CRIT-019).
3. First paint ships one 1.67 MB JS chunk containing all three apps, MUI, and
   framer-motion to render a quiet homepage hero (CRIT-002).
4. The presentation layer (~4,000 lines) has exactly one unit test file; the
   settings page already shipped visibly broken once (styled by a deleted
   CSS class) without any check noticing (CRIT-005, CRIT-009).
5. Maintenance honesty is drifting: a dead storage port is still wired in the
   container, and each app file opens with ~120 autonomous-round marker
   comments that now read as archaeology, not documentation (CRIT-003, CRIT-004).

### Cross-cutting

- [ ] CRIT-001: No React error boundary exists anywhere in the app.
  - Evidence: Fact — `grep ErrorBoundary|componentDidCatch|getDerivedStateFromError src/` returns nothing; `App.tsx` renders all views bare.
  - Question: When (not if) a render throws on bad stored data, the user gets a white screen with the global nav gone — is "reload and hope" really the recovery story for a private-memory product?
  - Direction: One boundary at the shell (and optionally per app) with a calm recovery panel ("something broke — your data is still saved" + reload/back-to-hub actions).
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: Force a throw in one app view in a browser probe; shell + nav survive, recovery panel shows, hub/settings still reachable.
  - Status: Identified.

- [ ] CRIT-002: The whole product ships as one 1.67 MB JS chunk with no app-level splitting.
  - Evidence: Fact — `dist/assets/index-*.js` is 1,669,758 bytes (plus 40 KB CSS); vite warns chunks >500 kB; hub, all three apps, MUI, and framer-motion load before the homepage hero paints.
  - Question: Why does reading the homepage require downloading the chat, summary, settings, and an animation/motion stack? What does a first-visit user on a slow connection actually wait for?
  - Direction: Lazy-load the three app views (and settings) behind the existing router so hub/explore paint from a small shell chunk; keep the obfuscate step working per chunk.
  - User impact: High. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Build output shows separate app chunks; hub first-load JS drops materially; e2e still 53/53.
  - Status: Identified.

- [ ] CRIT-003: App files open with ~120 autonomous-round marker comments each; the archaeology now costs more than it explains.
  - Evidence: Fact — `grep -c "slice$"` = 119–120 per app file (`// FEAT-027 — slice`, `// GLOBAL-031 — prune5 bell`, …); NoteBook.tsx is 1,058 lines of which ~135 are these markers before the first import.
  - Question: These comments record that rounds happened, not why code exists. Does anyone still navigate by them, or do they just bury the real file for the next reader (human or agent)?
  - Direction: Delete the marker blocks (the backlog files are the historical record) and keep only comments that explain non-obvious behavior.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Marker count → 0; typecheck/tests/e2e unchanged; no behavior diff.
  - Status: Identified.

- [ ] CRIT-004: The tab-rail collapse port is dead but still wired end-to-end.
  - Evidence: Fact — `LocalStorageTabRail` + `tabRailPrefs` are constructed in `application/container.ts` (lines 9/50/80/91) and read `nano-hub:tabrail:*` keys, but the rewritten `AppTabs` has no consumer; only the definition and container reference it.
  - Question: Dead persistence looks load-bearing to every future reader (and to agents grepping for "how does the rail collapse" — it doesn't). Why is it still in the container?
  - Direction: Remove the port, adapter, container slot, and any docs mentioning per-app collapse persistence.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: `grep tabRailPrefs src/` → only tests if any; typecheck/tests/e2e green.
  - Status: Identified.

- [ ] CRIT-005: The presentation layer has one unit test file for ~4,000 lines of UI.
  - Evidence: Fact — `find src/presentation -name "*.test.*"` returns only `components/__tests__/toastStore.test.ts`; NoteBook/NanoChat/NanoSummary/SettingsPage have zero component tests and rely on the single 53-check e2e script.
  - Question: What actually guards visible behavior between e2e runs — or is every visual regression (see CRIT-009) discovered by the owner by eye?
  - Direction: Pin the highest-risk surfaces with component/DOM tests (AppTabs rail contract, SettingsPage section switching, ModelGate routing) using the existing happy-dom/testing-library setup.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: New presentation tests run under `bun test`; deliberately breaking a rail contract (tab id/aria) fails a test.
  - Status: Identified.

### Storage

- [ ] CRIT-006: Every collection is one whole-collection JSON blob in a single localStorage key.
  - Evidence: Fact — keys include `nano-hub:chat:sessions:v1`, `nano-hub:journal:v1`, `nano-hub:summary:recordings:v1` (~18 keys total); `LocalStorageChatRepository` does `JSON.stringify(sorted)` of the entire session array per write (line ~175) and keeps a second full copy under `nano-hub:chat:sessions:backup:v1`.
  - Question: At what note/chat count does whole-blob parse+stringify on every write (and a doubled backup copy) start costing real milliseconds and quota? Is there a designed ceiling, a warning, or just a quota exception someday?
  - Direction: Decide and document the ceiling: usage meter in settings (see CRIT-019), per-entity keys, or an explicit "works up to ~N" stance with export prompts before quota.
  - User impact: High. Priority: High.
  - Bucket: Owner decision.
  - Validation: Seed 1,000 chats / 5,000 notes in a probe; measure write+load times; quota-failure path is user-visible, never silent.
  - Status: Identified.

- [ ] CRIT-019: Settings shows no storage picture despite "yours / only here" being the product's core promise.
  - Evidence: Fact — settings has only appearance + model sections; ~18 `nano-hub:*` keys exist (journal, chat sessions+backup+queue, summary drafts+recordings, prefs) with no per-app size, total, or quota headroom anywhere in the UI.
  - Question: A user told "your private memory that quietly grows with you" cannot see how big it has grown, what takes the space, or when it will refuse to grow. Is invisible-by-design a feature or an oversight?
  - Direction: A small storage readout in settings (per-collection KB, total vs ~5 MB quota) derived from the existing keys — no new storage of its own.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Settings shows sizes that match `localStorage` contents in a probe after seeding data; reads are best-effort and never throw.
  - Status: Identified.

### Hub + shell

- [ ] CRIT-007: Home and Explore render the identical app index; Explore adds only a heading.
  - Evidence: Fact/Judgment — `App.tsx` `Home` and `ExploreApps` both map `APPS` through the same `AppRow`; the `#/apps` route's only delta is the `your apps` head and a back button, while the global nav has no Explore item at all (reachable only from the home hero CTA).
  - Question: What job does `#/apps` do that the home index doesn't — and if the answer is "a fuller page someday", is a whole route + duplicate render earning its keep today?
  - Direction: Decide: differentiate Explore (e.g. one-line status per app) or fold it into home and retire the route.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded in AGENTS.md §1 either way; if retired, router tests updated and deep links still land sensibly.
  - Status: Identified.

- [ ] CRIT-008: The model gate turns "open an app" into a settings errand on first run.
  - Evidence: Fact — `App.tsx` `needsModel` swaps every app for `ModelGate` ("first, choose your model" → settings page → test → select); hub foot copy already warns "pick a model in settings to begin" before the user has tapped anything.
  - Question: The gate protects against untested models, but the recovery path leaves the app entirely. Could the gate itself offer the offline-basics test inline (one tap, no route change) without weakening test-before-select?
  - Direction: Keep test-before-select; consider hosting the same probe on the gate panel so first run is: open app → test inline → in.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: First-run probe with empty storage: gate offers a passing inline test, selection lifts the gate without visiting settings.
  - Status: Identified.

### Settings

- [ ] CRIT-009: The settings page broke visually once and no automated check noticed.
  - Evidence: Fact/Judgment — the settings nav was styled by the `.app-tabs` card class; when the app rails were rebuilt and that class deleted, settings kept a boxed Paper card on a deleted style contract (owner screenshot 2026-12-18, "this is still broken"). Fixed the same day by moving settings onto `.app-rail`, but `scripts/verify-e2e.mjs` never opens `#/settings`.
  - Question: How many other shared-class contracts between views are one refactor away from silently breaking a screen the harness never visits?
  - Direction: Add settings to the e2e harness (both sections render, theme + nav-position apply and persist, model gate lifts) and screenshot-assert the rail shape class.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Harness visits `#/settings`, switches sections, changes theme/nav position, reloads to confirm persistence; deliberate class removal fails the run.
  - Status: Identified.

### NoteBook

- [ ] CRIT-010: Two different search boxes share one visual pattern but mean opposite things.
  - Evidence: Judgment — home has the pill ask-bar ("search your saved notes only", answers from Nano/keyword) while the notes tab has a `bo-search` input that filters the list; same pill shape, different verb, different result surface.
  - Question: After answering on home, a user who then opens notes and types in the other pill expects the same behavior and gets a filter. Is the shared shape helping recognition or causing the wrong mental model?
  - Direction: Differentiate (label/placeholder/behavior cues) or unify into one search that both answers and filters.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Five-second test with a fresh user persona in a probe: after one home ask, they correctly predict what the notes search does.
  - Status: Identified.

- [ ] CRIT-011: Stats bars present arbitrary formulas as if they were measurements.
  - Evidence: Fact — NoteBook stats computes `average note length` bar as `min(100, avgContentChars/2)` and similar rescaled percentages; the same pattern (percentages of convenience) appears in chat/summary stats.
  - Question: A bar labeled with a percent implies a real proportion of something. When the denominator is "chars ÷ 2, capped", what is the user supposed to conclude — and does the stats tab inform any decision?
  - Direction: Show only honest numbers (counts, days, real ratios with named denominators) or drop the bars and keep counts.
  - User impact: Low. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Every rendered percentage names its denominator in label or note; no rescaled-to-100 fabrications remain.
  - Status: Identified.

- [ ] CRIT-012: Per-link "check" in note detail is a niche diagnostic wearing primary-action clothes.
  - Evidence: Fact/Judgment — every link row in the detail view carries a `check` button plus a status line (`ok` / `moved — opens elsewhere` / `couldn't reach`) via `useJournal().checkLink`.
  - Question: Link-health checking needs network fetches a privacy-first offline product otherwise avoids, and it occupies space on every link for a problem (link rot) users rarely act on. Who uses this, and how often?
  - Direction: Measure-or-remove: instrument nothing (privacy), so decide on principle — demote behind a single "check all links" action or remove.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded; if kept, one bulk action replaces per-link buttons in detail.
  - Status: Identified.

### Chat

- [ ] CRIT-013: The long-history warning uses a symbol the product's own icon rule excludes, and describes a silent context cut.
  - Evidence: Fact — NanoChat renders `⚠ long history — only last ${6} messages are sent to keep answers sharp`; AGENTS.md §1 allows only `◈ ▣ ⌂ ◷ ◎` glyphs as icons, and `⚠` is not among them. Judgment: answers quietly lose all earlier context past the cut.
  - Question: Is a ≤6-message memory presented as a warning line an acceptable product behavior — and if the limit is a quality guardrail, why does the copy read like an aside instead of explaining what to do (start a new chat)?
  - Direction: Fix the glyph/copy inconsistency now; separately decide whether the truncation deserves a first-class control (new chat prompt) instead of a footnote.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: No `⚠` in UI; warning copy states consequence + action; probe with >6 messages shows the new treatment.
  - Status: Identified.

- [ ] CRIT-014: Chat starters promise notebook answers even when the notebook is empty.
  - Evidence: Judgment — the empty-chat starters ("what links did I save?", "summarize what I saved today") render identically on a first-run install with zero notes, where both can only disappoint or fall back.
  - Question: First impressions are set against an empty notebook answering "not in your notebook" forever. Should starters be notebook-aware (empty → teach-by-example instead)?
  - Direction: When the journal is empty, swap starters for first-note prompts; restore question starters once notes exist.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with empty journal shows teaching starters; after seeding one note, question starters return.
  - Status: Identified.

- [ ] CRIT-015: Pinning splits attention between per-message pins and a "Key points" region with its own expand logic.
  - Evidence: Fact/Judgment — messages carry pin toggles (`togglePinned`) rendered as a separate key-points list above the thread with 140-char truncation + show-more state (`expandedPinId`).
  - Question: Two summaries of the same conversation (pinned list + transcript) — which one does the user actually re-read, and does the pin affordance earn its place among copy/save/edit/delete/regen on every assistant bubble?
  - Direction: Audit by use: if pins are rare, demote to a quieter affordance; if loved, promote key points to a dedicated view instead of a collapsible strip.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded in AGENTS.md §4/§7 chat rows if the surface changes; e2e pin flow still passes.
  - Status: Identified.

### Summary

- [ ] CRIT-016: Record and Review edits the same transcript in two separate surfaces.
  - Evidence: Fact — the record tab's live textarea and the review tab's transcript textarea both bind the same `transcript` state (`#live-transcript`, `#review-transcript`); review then duplicates summarize/extract/paste/upload actions that record partially repeats.
  - Question: Is "record" vs "review" a real two-job split, or one job ("get words in, shape them, save") wearing two tabs — each with its own action row to keep consistent?
  - Direction: Decide: merge into one surface (record on top, review actions inline) or clearly differentiate (record = capture only, review = edit only) and strip the overlap.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Decision in AGENTS.md §1 summary tabs; whichever shape wins, transcript has exactly one editing home and e2e record→review flow passes.
  - Status: Identified.

- [ ] CRIT-017: The live-summary preview re-summarizes the transcript every 8 seconds while speaking.
  - Evidence: Fact — NanoSummary runs an interval (`setInterval` 8000ms in the live-preview effect) calling `summaryService.resolve(transcript.slice(0, 3000))` repeatedly during listening, truncating at 3,000 chars.
  - Question: On the offline/keyword path this is pure repeated CPU for a preview in a collapsible region; on Nano it's repeated model calls. What decision does the user make differently because of the live preview, and is 8s the right cadence vs on-demand?
  - Direction: Measure cost per path; consider on-demand "preview" or a much slower cadence with visible freshness.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Probe logs resolve-call count during a 30s fake listen; preview still appears; cadence decision recorded.
  - Status: Identified.

- [ ] CRIT-018: Background insights generation has grown a second, shadow editing model for the detail view.
  - Evidence: Fact/Judgment — `generateInsightsInBackground` reconciles worker results against `detailBaseline` field-by-field so typing mid-generation isn't overwritten, with `generatingIds` states in list/detail/empty tabs; the baseline machinery parallels the notebook detail's dirty tracking.
  - Question: Two hand-rolled "don't clobber the user" reconcilers (summary detail, notebook detail) suggest a missing shared primitive — or a feature (auto-fill on save) whose complexity now exceeds the manual flow it replaced. Which is it?
  - Direction: Extract one shared dirty/baseline helper if both stay, or simplify the summary flow back to explicit save-time generation.
  - User impact: Medium. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Typing during generation never loses text (existing probe case) after any refactor; duplicated baseline logic exists in exactly one place or is gone.
  - Status: Identified.

---

*End of run 2026-12-18 — 19 items (CRIT-001–CRIT-019): 10 Actionable, 9 Owner decision. Next critique run continues at CRIT-020.*
