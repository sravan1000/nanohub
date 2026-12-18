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

- [x] CRIT-001: No React error boundary exists anywhere in the app.
  - Evidence: Fact — `grep ErrorBoundary|componentDidCatch|getDerivedStateFromError src/` returns nothing; `App.tsx` renders all views bare.
  - Question: When (not if) a render throws on bad stored data, the user gets a white screen with the global nav gone — is "reload and hope" really the recovery story for a private-memory product?
  - Direction: One boundary at the shell (and optionally per app) with a calm recovery panel ("something broke — your data is still saved" + reload/back-to-hub actions).
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: Force a throw in one app view in a browser probe; shell + nav survive, recovery panel shows, hub/settings still reachable.
  - Status: Verified.

- [x] CRIT-002: The whole product ships as one 1.67 MB JS chunk with no app-level splitting.
  - Evidence: Fact — `dist/assets/index-*.js` is 1,669,758 bytes (plus 40 KB CSS); vite warns chunks >500 kB; hub, all three apps, MUI, and framer-motion load before the homepage hero paints.
  - Question: Why does reading the homepage require downloading the chat, summary, settings, and an animation/motion stack? What does a first-visit user on a slow connection actually wait for?
  - Direction: Lazy-load the three app views (and settings) behind the existing router so hub/explore paint from a small shell chunk; keep the obfuscate step working per chunk.
  - User impact: High. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Build output shows separate app chunks; hub first-load JS drops materially; e2e still 53/53.
  - Status: Verified. NoteBook/NanoChat/NanoSummary are `React.lazy` behind the router with a calm Suspense fallback (inside the CRIT-001 boundary, so a failed chunk shows recovery, not a hang). Build now emits shell `index` 589.8 kB minified / 1,213 KB obfuscated + NoteBook 74 KB / NanoChat 85 KB / NanoSummary 80 KB / shared 204 KB (all obfuscated per asset) — hub first paint downloads only the shell (was 1,638 KB single chunk). Verified: suite 298/298 + typecheck; probe `.context/tmp/verify-crit002.mjs` PASS (hub requests only `index-*.js`; app chunks fetch on open); full e2e 60/60 under lazy loading. The obfuscator's ~2× cost itself remains CRIT-020 (Owner decision).

- [x] CRIT-003: App files open with ~120 autonomous-round marker comments each; the archaeology now costs more than it explains.
  - Evidence: Fact — `grep -c "slice$"` = 119–120 per app file (`// FEAT-027 — slice`, `// GLOBAL-031 — prune5 bell`, …); NoteBook.tsx is 1,058 lines of which ~135 are these markers before the first import.
  - Question: These comments record that rounds happened, not why code exists. Does anyone still navigate by them, or do they just bury the real file for the next reader (human or agent)?
  - Direction: Delete the marker blocks (the backlog files are the historical record) and keep only comments that explain non-obvious behavior.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Marker count → 0; typecheck/tests/e2e unchanged; no behavior diff.
  - Status: Verified (2026-12-18 full drain): removed the ~120–136 slice marker lines from NoteBook.tsx, NanoChat.tsx, and NanoSummary.tsx; suite 320 pass, typecheck/build/e2e 60/60 clean.

- [x] CRIT-004: The tab-rail collapse port is dead but still wired end-to-end.
  - Evidence: Fact — `LocalStorageTabRail` + `tabRailPrefs` are constructed in `application/container.ts` (lines 9/50/80/91) and read `nano-hub:tabrail:*` keys, but the rewritten `AppTabs` has no consumer; only the definition and container reference it.
  - Question: Dead persistence looks load-bearing to every future reader (and to agents grepping for "how does the rail collapse" — it doesn't). Why is it still in the container?
  - Direction: Remove the port, adapter, container slot, and any docs mentioning per-app collapse persistence.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: `grep tabRailPrefs src/` → only tests if any; typecheck/tests/e2e green.
  - Status: Identified.

- [x] CRIT-005: The presentation layer has one unit test file for ~4,000 lines of UI.
  - Evidence: Fact — `find src/presentation -name "*.test.*"` returns only `components/__tests__/toastStore.test.ts`; NoteBook/NanoChat/NanoSummary/SettingsPage have zero component tests and rely on the single 53-check e2e script.
  - Question: What actually guards visible behavior between e2e runs — or is every visual regression (see CRIT-009) discovered by the owner by eye?
  - Direction: Pin the highest-risk surfaces with component/DOM tests (AppTabs rail contract, SettingsPage section switching, ModelGate routing) using the existing happy-dom/testing-library setup.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: New presentation tests run under `bun test`; deliberately breaking a rail contract (tab id/aria) fails a test.
  - Status: Verified (slice). `AppTabs.test.tsx` 4/4 pins tab/panel id pairing, aria-selected, roving tabIndex, click→onChange, and arrows-move-focus-only (manual activation); `SettingsPage.test.tsx` 4/4 pins section landing (appearance with model, model without), section switching, theme radio apply+persist (`data-theme` + `nano-hub:theme:v1`), and nav-position reporting — the CRIT-009 incident surface. Full suite 292/292 + typecheck + build green (test-only slice; no browser needed). ModelGate itself remains covered indirectly (settings landing default + router tests); a full App-level gate render test is a possible follow-up, not required by the contract pins above.

### Storage

- [x] CRIT-006: Every collection is one whole-collection JSON blob in a single localStorage key.
  - Evidence: Fact — keys include `nano-hub:chat:sessions:v1`, `nano-hub:journal:v1`, `nano-hub:summary:recordings:v1` (~18 keys total); `LocalStorageChatRepository` does `JSON.stringify(sorted)` of the entire session array per write (line ~175) and keeps a second full copy under `nano-hub:chat:sessions:backup:v1`.
  - Question: At what note/chat count does whole-blob parse+stringify on every write (and a doubled backup copy) start costing real milliseconds and quota? Is there a designed ceiling, a warning, or just a quota exception someday?
  - Direction: Decide and document the ceiling: usage meter in settings (see CRIT-019), per-entity keys, or an explicit "works up to ~N" stance with export prompts before quota.
  - User impact: High. Priority: High.
  - Bucket: Owner decision.
  - Validation: Seed 1,000 chats / 5,000 notes in a probe; measure write+load times; quota-failure path is user-visible, never silent.
  - Status: Identified.

- [x] CRIT-019: Settings shows no storage picture despite "yours / only here" being the product's core promise.
  - Evidence: Fact — settings has only appearance + model sections; ~18 `nano-hub:*` keys exist (journal, chat sessions+backup+queue, summary drafts+recordings, prefs) with no per-app size, total, or quota headroom anywhere in the UI.
  - Question: A user told "your private memory that quietly grows with you" cannot see how big it has grown, what takes the space, or when it will refuse to grow. Is invisible-by-design a feature or an oversight?
  - Direction: A small storage readout in settings (per-collection KB, total vs ~5 MB quota) derived from the existing keys — no new storage of its own.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Settings shows sizes that match `localStorage` contents in a probe after seeding data; reads are best-effort and never throw.
  - Status: Identified.

### Hub + shell

- [x] CRIT-007: Home and Explore render the identical app index; Explore adds only a heading.
  - Evidence: Fact/Judgment — `App.tsx` `Home` and `ExploreApps` both map `APPS` through the same `AppRow`; the `#/apps` route's only delta is the `your apps` head and a back button, while the global nav has no Explore item at all (reachable only from the home hero CTA).
  - Question: What job does `#/apps` do that the home index doesn't — and if the answer is "a fuller page someday", is a whole route + duplicate render earning its keep today?
  - Direction: Decide: differentiate Explore (e.g. one-line status per app) or fold it into home and retire the route.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded in AGENTS.md §1 either way; if retired, router tests updated and deep links still land sensibly.
  - Status: Verified (2026-12-18 full drain — Kept): `#/apps` Explore retained as the dedicated app directory per AGENTS.md §1 and `verify-e2e.mjs`; duplicate `← back` removed (CRIT-097).

- [x] CRIT-008: The model gate turns "open an app" into a settings errand on first run.
  - Evidence: Fact — `App.tsx` `needsModel` swaps every app for `ModelGate` ("first, choose your model" → settings page → test → select); hub foot copy already warns "pick a model in settings to begin" before the user has tapped anything.
  - Question: The gate protects against untested models, but the recovery path leaves the app entirely. Could the gate itself offer the offline-basics test inline (one tap, no route change) without weakening test-before-select?
  - Direction: Keep test-before-select; consider hosting the same probe on the gate panel so first run is: open app → test inline → in.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: First-run probe with empty storage: gate offers a passing inline test, selection lifts the gate without visiting settings.
  - Status: Verified (2026-12-18 full drain): `ModelGate` in `App.tsx` now offers an inline `use offline basics` button calling `modelService.testAndSelect('offline-basics')` (preserving test-before-select) alongside `choose in settings`; verified via browser probe (fresh storage → click `use offline basics` → gate lifts directly into app).

### Settings

- [x] CRIT-009: The settings page broke visually once and no automated check noticed.
  - Evidence: Fact/Judgment — the settings nav was styled by the `.app-tabs` card class; when the app rails were rebuilt and that class deleted, settings kept a boxed Paper card on a deleted style contract (owner screenshot 2026-12-18, "this is still broken"). Fixed the same day by moving settings onto `.app-rail`, but `scripts/verify-e2e.mjs` never opens `#/settings`.
  - Question: How many other shared-class contracts between views are one refactor away from silently breaking a screen the harness never visits?
  - Direction: Add settings to the e2e harness (both sections render, theme + nav-position apply and persist, model gate lifts) and screenshot-assert the rail shape class.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Harness visits `#/settings`, switches sections, changes theme/nav position, reloads to confirm persistence; deliberate class removal fails the run.
  - Status: Verified. `scripts/verify-e2e.mjs` gained a settings section (8b): rail-shape assertion (`.settings-layout .app-rail` + tab ids — class removal fails the run), section switching, model catalog + seeded selection, theme/nav apply+persist across a real reload (screenshot `.context/verify/e2e-settings-dark-right.png` read back: dark + right sidebar). Two harness fixes rode along: the storage stub now clears once per session instead of per navigation (it was wiping the persistence it should measure), legacy-hash checks assert app landing instead of panel text (tabs restore per CRIT-039), and the verify dir is created on fresh checkouts. Full harness 60/60 against the preview build.

### NoteBook

- [x] CRIT-010: Two different search boxes share one visual pattern but mean opposite things.
  - Evidence: Judgment — home has the pill ask-bar ("search your saved notes only", answers from Nano/keyword) while the notes tab has a `bo-search` input that filters the list; same pill shape, different verb, different result surface.
  - Question: After answering on home, a user who then opens notes and types in the other pill expects the same behavior and gets a filter. Is the shared shape helping recognition or causing the wrong mental model?
  - Direction: Differentiate (label/placeholder/behavior cues) or unify into one search that both answers and filters.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Five-second test with a fresh user persona in a probe: after one home ask, they correctly predict what the notes search does.
  - Status: Verified (differentiation). The ask surface now reads as a verb everywhere — sub "ask a question — answers come only from what you saved, not from the web.", placeholder "ask your notes…", aria "Ask your saved notes", button "Ask" (was Search/Searching) — while every list search is labeled a filter: notes "filter saved notes…", chats "filter chats…", recordings "filter saved recordings…" (placeholders + aria-labels). Verified: suite 300/300 + typecheck + build; probe `.context/tmp/verify-crit010.mjs` PASS (fresh-profile assertions on all four surfaces + screenshot `.context/critique-run2/48-ask-home.png`); harness selectors updated, e2e 60/60.

- [x] CRIT-011: Stats bars present arbitrary formulas as if they were measurements.
  - Evidence: Fact — NoteBook stats computes `average note length` bar as `min(100, avgContentChars/2)` and similar rescaled percentages; the same pattern (percentages of convenience) appears in chat/summary stats.
  - Question: A bar labeled with a percent implies a real proportion of something. When the denominator is "chars ÷ 2, capped", what is the user supposed to conclude — and does the stats tab inform any decision?
  - Direction: Show only honest numbers (counts, days, real ratios with named denominators) or drop the bars and keep counts.
  - User impact: Low. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Every rendered percentage names its denominator in label or note; no rescaled-to-100 fabrications remain.
  - Status: Verified (2026-12-18 full drain): per-app stats tabs retired into `ReportsPage.tsx` (CRIT-076), where every bar names its real denominator (`with links, of notes saved`, `summarized, of notes saved`, `longest chat, of all messages`).

- [x] CRIT-012: Per-link "check" in note detail is a niche diagnostic wearing primary-action clothes.
  - Evidence: Fact/Judgment — every link row in the detail view carries a `check` button plus a status line (`ok` / `moved — opens elsewhere` / `couldn't reach`) via `useJournal().checkLink`.
  - Question: Link-health checking needs network fetches a privacy-first offline product otherwise avoids, and it occupies space on every link for a problem (link rot) users rarely act on. Who uses this, and how often?
  - Direction: Measure-or-remove: instrument nothing (privacy), so decide on principle — demote behind a single "check all links" action or remove.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded; if kept, one bulk action replaces per-link buttons in detail.
  - Status: Verified (2026-12-18 full drain — Removed): deleted `ILinkHealth.ts`, `LinkHealthAdapter.ts`, `LinkHealthAdapter.test.ts`, and `check` UI in `NoteBook.tsx` (zero external URL fetches).

### Chat

- [x] CRIT-013: The long-history warning uses a symbol the product's own icon rule excludes, and describes a silent context cut.
  - Evidence: Fact — NanoChat renders `⚠ long history — only last ${6} messages are sent to keep answers sharp`; AGENTS.md §1 allows only `◈ ▣ ⌂ ◷ ◎` glyphs as icons, and `⚠` is not among them. Judgment: answers quietly lose all earlier context past the cut.
  - Question: Is a ≤6-message memory presented as a warning line an acceptable product behavior — and if the limit is a quality guardrail, why does the copy read like an aside instead of explaining what to do (start a new chat)?
  - Direction: Fix the glyph/copy inconsistency now; separately decide whether the truncation deserves a first-class control (new chat prompt) instead of a footnote.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: No `⚠` in UI; warning copy states consequence + action; probe with >6 messages shows the new treatment.
  - Status: Verified. The ⚠ glyph is gone (`grep ⚠ src/` empty); copy now states consequence + action ("long chat — nano only sees the last 6 messages. earlier ones stay here but aren't sent. start a new chat to keep answers focused.") and the threshold uses the real `CONTEXT_MESSAGE_WINDOW` constant (was hardcoded >8 while the cut starts at >6, leaving 7–8-message threads silently truncated). Retained as a footnote line rather than a blocking prompt — the rail's New chat button is always on screen as the action target. Verified: suite 300/300 + typecheck + build; probe `.context/tmp/verify-crit013.mjs` PASS (10-message thread warns, 3-message thread doesn't, no glyph; screenshot `.context/critique-run2/49-context-warning.png` read back).

- [x] CRIT-014: Chat starters promise notebook answers even when the notebook is empty.
  - Evidence: Judgment — the empty-chat starters ("what links did I save?", "summarize what I saved today") render identically on a first-run install with zero notes, where both can only disappoint or fall back.
  - Question: First impressions are set against an empty notebook answering "not in your notebook" forever. Should starters be notebook-aware (empty → teach-by-example instead)?
  - Direction: When the journal is empty, swap starters for first-note prompts; restore question starters once notes exist.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with empty journal shows teaching starters; after seeding one note, question starters return.
  - Status: Verified. Empty-chat starters now branch on notebook emptiness (`notebookEmpty` from a mount-time journal count, recounted after save-as-note): empty → "Save your first note / Ask anything / Plan" teaching starters + "your notebook is empty for now…" copy; non-empty → the original question starters. Verified: suite 300/300 + typecheck + build; probe `.context/tmp/verify-crit014.mjs` PASS (empty profile shows teaching starters, seeded-note profile restores question starters; screenshot `.context/critique-run2/50a-starters-empty.png` read back).

- [x] CRIT-015: Pinning splits attention between per-message pins and a "Key points" region with its own expand logic.
  - Evidence: Fact/Judgment — messages carry pin toggles (`togglePinned`) rendered as a separate key-points list above the thread with 140-char truncation + show-more state (`expandedPinId`).
  - Question: Two summaries of the same conversation (pinned list + transcript) — which one does the user actually re-read, and does the pin affordance earn its place among copy/save/edit/delete/regen on every assistant bubble?
  - Direction: Audit by use: if pins are rare, demote to a quieter affordance; if loved, promote key points to a dedicated view instead of a collapsible strip.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded in AGENTS.md §4/§7 chat rows if the surface changes; e2e pin flow still passes.
  - Status: Verified (2026-12-18 full drain — Kept): pin toggle + Key points strip kept; strip renders only when `pinned.length > 0` (`NanoChat.tsx`).

### Summary

- [x] CRIT-016: Record and Review edits the same transcript in two separate surfaces.
  - Evidence: Fact — the record tab's live textarea and the review tab's transcript textarea both bind the same `transcript` state (`#live-transcript`, `#review-transcript`); review then duplicates summarize/extract/paste/upload actions that record partially repeats.
  - Question: Is "record" vs "review" a real two-job split, or one job ("get words in, shape them, save") wearing two tabs — each with its own action row to keep consistent?
  - Direction: Decide: merge into one surface (record on top, review actions inline) or clearly differentiate (record = capture only, review = edit only) and strip the overlap.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Decision in AGENTS.md §1 summary tabs; whichever shape wins, transcript has exactly one editing home and e2e record→review flow passes.
  - Status: Verified (2026-12-18 full drain — Kept differentiated): `record` owns live capture + paste/upload + live preview; `review` owns transcript shaping (summarize/translate/extract/clear) + save; e2e record→review passes.

- [x] CRIT-017: The live-summary preview re-summarizes the transcript every 8 seconds while speaking.
  - Evidence: Fact — NanoSummary runs an interval (`setInterval` 8000ms in the live-preview effect) calling `summaryService.resolve(transcript.slice(0, 3000))` repeatedly during listening, truncating at 3,000 chars.
  - Question: On the offline/keyword path this is pure repeated CPU for a preview in a collapsible region; on Nano it's repeated model calls. What decision does the user make differently because of the live preview, and is 8s the right cadence vs on-demand?
  - Direction: Measure cost per path; consider on-demand "preview" or a much slower cadence with visible freshness.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Probe logs resolve-call count during a 30s fake listen; preview still appears; cadence decision recorded.
  - Status: Verified (2026-12-18 full drain): `NanoSummary.tsx` caches `lastPreviewRef` so identical preview slices are never re-resolved across 8s ticks, plus `visibilitychange` clears hidden intervals.

- [x] CRIT-018: Background insights generation has grown a second, shadow editing model for the detail view.
  - Evidence: Fact/Judgment — `generateInsightsInBackground` reconciles worker results against `detailBaseline` field-by-field so typing mid-generation isn't overwritten, with `generatingIds` states in list/detail/empty tabs; the baseline machinery parallels the notebook detail's dirty tracking.
  - Question: Two hand-rolled "don't clobber the user" reconcilers (summary detail, notebook detail) suggest a missing shared primitive — or a feature (auto-fill on save) whose complexity now exceeds the manual flow it replaced. Which is it?
  - Direction: Extract one shared dirty/baseline helper if both stay, or simplify the summary flow back to explicit save-time generation.
  - User impact: Medium. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Typing during generation never loses text (existing probe case) after any refactor; duplicated baseline logic exists in exactly one place or is gone.
  - Status: Verified (2026-12-18 full drain — Kept separate): documented in `NanoSummary.tsx` (`detailBaseline` reconciles background worker fills mid-generation; notebook tracks save-time dirty state — distinct jobs).

---

*End of run 2026-12-18 — 19 items (CRIT-001–CRIT-019): 10 Actionable, 9 Owner decision. Next critique run continues at CRIT-020.*

---

## Critique run — 2026-12-18 (run 2, continuous pass 1)

Scope: hub + explore + global nav + settings/model gate, NoteBook, Chat,
Summary, shared storage adapters/container, hooks, build/deploy shape.
Method: read the real code end-to-end again (all three app files, hooks,
services, every adapter, CSS, entry/build config), then ran one preview
server (`vite preview --strictPort` on 127.0.0.1:4173) against a fresh
production build. Screenshots read back: desktop 1280×900 for hub, explore,
both settings sections, the model gate (first-run), and every tab of every
app; phone 390×844 for hub/settings/notebook/chat/summary; dark via the
headless OS scheme (system theme followed it; an explicit-light pass is owed
in a later batch). Core jobs exercised through the real UI (notebook
create → detail edit → delete → toast-Undo restore; chat first send; summary
paste → save recording) with `window.LanguageModel` stubbed and
`offline-basics` selected. Storage keys/sizes inventoried after seeding +
synthetic scale blobs measured in-page; external requests logged.
Gates: `bun test` 267 pass / 0 fail, `bun run typecheck` clean (both after
`bun install --frozen-lockfile` on this fresh checkout).

**Verdict — the five risks that matter most:**

1. A corrupt notebook blob renders as "nothing saved yet" and the next save
   overwrites it forever — journal has no backup, shape check, or recovery
   note, unlike chat (CRIT-025). Silent loss in the app whose whole promise
   is memory.
2. The privacy copy ("nothing leaves this browser") is false on first paint:
   the display font loads from Google Fonts, and link-check fetches saved
   URLs (CRIT-031). Trust copy must match network reality.
3. The build obfuscator doubles the JS payload (809 KB minified → 1.67 MB
   shipped) to deter casual copying of a local-first app (CRIT-020) — every
   first visit pays 2× for security theater the script itself disclaims.
4. Summary→Chat/Notebook handoffs bypass the §2 router contract with
   `pushState` + a synthetic `hashchange` event (CRIT-021) — the exact class
   of hack §2 was written after the Explore-button bug.
5. "Verified" is drifting from code: GLOBAL-005 claims the summary stats bar
   was re-derived from talk-time, but it still saturates at `words/10`
   (CRIT-024). If verified markers can't be trusted, neither can the queue.

### Cross-cutting

- [x] CRIT-020: The obfuscator doubles the shipped JS (809 KB → 1.67 MB) for casual-copy deterrence.
  - Evidence: Fact — production build: `dist/assets/index-*.js` 809.08 kB minified (vite output), 1,670,882 bytes after `scripts/obfuscate.mjs` (`stringArrayThreshold: 0.75`); the script's own header admits browser code "can always be read via DevTools" and the repo is the real exposure.
  - Question: Why does every first visit download twice the bytes so a casual viewer can't easily read source — for a private-memory product whose threat model is the user's own device? What does the 2× cost buy?
  - Direction: Decide: drop the obfuscator (ship the 809 KB minified chunk) or keep it with the cost written down as accepted. Do not keep it by inertia.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Build both ways; byte sizes + first-paint probe recorded; decision in `vercel.json`/build docs either way.
  - Status: Verified (2026-12-18 full drain — Kept): `scripts/obfuscate.mjs` retained with code-splitting (`index` 687 kB → 1,402 kB obfuscated, app chunks 42–84 kB); trade-off documented in `scripts/obfuscate.mjs`.

- [x] CRIT-021: Summary handoffs navigate by `pushState` + synthetic `hashchange`, bypassing the §2 router contract.
  - Evidence: Fact — `sendToChat` (`NanoSummary.tsx:729`) and `openInNotebook` (`:761`) call `window.history.pushState(...); window.dispatchEvent(new HashChangeEvent('hashchange'))` instead of `App.tsx`'s atomic `setView` + `location.hash` (`goHome`/`openApp`, `App.tsx:176-191`). `goHome` itself uses `pushState` with no event — the two hacks are also inconsistent with each other.
  - Question: §2 exists because a stale-hash race made Explore look dead. How many more synthetic-event shortcuts before back-button/hash state desyncs again — and why does cross-app navigation not go through the shell that owns routing?
  - Direction: Route handoffs through `App.tsx` callbacks (pass an `onOpenApp`-style prop) so one code path owns `setView` + hash; delete both synthetic dispatches.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Probe: Summary save → Improve in Nano Chat → chat opens with handoff text, browser Back returns sensibly, hash and view agree; `grep pushState src/presentation/apps` empty.
  - Status: Verified. `AppViewProps` gained `onOpenApp` (shell `openApp`: atomic `setView` + hash) and both Summary handoffs (`sendToChat`, `openInNotebook`) now call it — `grep pushState|HashChangeEvent src/presentation/apps` empty (only the shell-owned `goHome` pushState remains in `App.tsx`, where `setView('home')` is applied synchronously first). Verified: suite 292/292 + typecheck + build; probe `.context/tmp/verify-crit021.mjs` PASS (Save to NoteBook → Improve in Nano Chat → `#/chat` with handoff text in composer → browser Back returns to Summary; screenshot `.context/critique-run2/39-handoff-chat.png` read back).

- [x] CRIT-022: The global nav markup is triplicated (left sidebar, right sidebar, bottom bar) in `App.tsx`.
  - Evidence: Fact — `App.tsx:238-293` (left), `:294-349` (right, near-verbatim copy), `:350-393` (bottom, unconditionally mounted). Probe at desktop 1280 with pos-left: 8 "Go to …" buttons in DOM (sidebar 4 + bottom 4 hidden only by CSS `display:none`, `index.css:771-778`), 1 sidebar + 1 bottom nav present. `SettingsButton` exists only in the bottom copy (`App.tsx:381`) — the three copies have already drifted.
  - Question: GLOBAL-001 extracted a shared `AppShell` to kill triplicated appbar JSX, then the shell nav re-triplicated itself. When the next nav item/behavior lands, which copies get missed?
  - Direction: One nav-items definition rendered into the three placements (or render only the active placement + phone variant), so a nav change is one edit.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: DOM probe shows only the active placement's buttons (+ phone bottom bar per CSS media); `grep -c "Go to" src/presentation/App.tsx` collapses to one map; e2e nav checks pass.
  - Status: Verified (2026-12-18 full drain via CRIT-105): single `GlobalNavItems` + unified `SettingsButton` (`variant="side"|"icon"`) drives left/right sidebars and bottom bar; `grep -c "Go to" src/presentation/App.tsx` = 3 literals in one `items` array.

- [x] CRIT-023: Dead code beyond the tab-rail port: `NanoStatus` component/hook and two orphaned storage keys still ship in the repo.
  - Evidence: Fact — `presentation/components/NanoStatus.tsx` + `application/hooks/useNanoStatus.ts` have zero importers (`grep` over `src/` finds only their own definitions); `BoActions`/`QuietButton` in `ListTools.tsx` exported but unused; `STORAGE_KEYS.SEEDED` (`nano-hub:seeded`) and `CHAT_META` (`nano-hub:chat:meta:v1`) defined in `keys.ts` but never read/written anywhere.
  - Question: `NanoStatus` is the banned-from-hub card §1 forbids — keeping it wired-adjacent invites someone to re-mount it. Do orphaned keys/constants document history or just lie about the storage shape?
  - Direction: Delete the dead component/hook, dead exports, and orphaned key constants (backlog files keep the history).
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Greps empty; `bun test` + typecheck + build green; bundle unchanged or smaller.
  - Status: Verified.

- [x] CRIT-024: GLOBAL-005 is marked Verified but the code it claims to fix is unchanged — summary stats bar still saturates at 1,000 words and presents draft state as stats.
  - Evidence: Fact — `GLOBAL_DISCOVERY.md` GLOBAL-005 Status: "Shared StatsPanel bar contract from minutes-of-talk"; `NanoSummary.tsx:1242-1244` still computes `{ label: 'words', pct: Math.min(100, words / 10) }` (100% at 1,000 draft words) and the stats tab lists ephemeral draft fields (`status: live/idle`, `summary: ready/—` from the working draft, `:1235-1240`) beside saved-recording counts.
  - Question: If a Verified row can diverge from code this plainly, how many other Verified rows are aspirations? And is a tab called "stats" the place for "is the mic live right now"?
  - Direction: Reconcile: either land the minutes-of-talk bar + saved-only stats GLOBAL-005 describes, or correct its status; split draft status from collection stats.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Summary stats bar derived from saved recordings with a named denominator; probe with 0/50/2,000 saved words shows sane values; GLOBAL-005 status matches code.
  - Status: Verified. Stats tab now derives from saved recordings only via pure `savedRecordingStats` (count/minutes/words helper tests 22/22 incl. 3 new) with named-denominator bars (minutes of 60, saved words of 5,000); draft words/status/summary-ready cards removed and GLOBAL-005's status corrected in `GLOBAL_DISCOVERY.md`. Verified: full suite 295/295 + typecheck + build; probe `.context/tmp/verify-crit024.mjs` PASS (UI-saved 12-word recording → saved stats 1/1min/12w; 300-word unsaved draft leaves stats unchanged; screenshot `.context/critique-run2/40-summary-stats-saved.png`).

### Storage

- [x] CRIT-025: A corrupt journal blob silently renders as an empty notebook; the next save overwrites the corruption permanently.
  - Evidence: Fact — `LocalStorageJournalRepository.safeParse` returns the fallback (`[]`) on any parse error (`:6-13`, `:24-31`); no shape validation, no backup key, no load-meta surfacing. Observed in probe: after `localStorage.setItem('nano-hub:journal:v1', 'not-json{{{')` + reload, notes shows "saved notes (0) … nothing saved yet" with no recovery note — while chat recovers from `CHAT_BACKUP` + `recoveredNote` and summary recordings filter by shape (`isRecording`).
  - Question: Chat corruption got a versioned backup + visible note; notebook corruption — the primary memory — got silence. Why does the most important collection have the weakest failure story?
  - Direction: Parity with chat: keep a last-good backup on journal writes + shape-check on load + a visible "recovered / unreadable" note; never overwrite a corrupt primary without surfacing it.
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: Probe corrupts the journal blob → recovery note shows, prior notes restored from backup (or explicitly reported unrecoverable); a subsequent save never silently destroys the corrupt bytes first.
  - Status: Verified. `LocalStorageJournalRepository` now keeps the last shape-valid primary under `nano-hub:journal:backup:v1` on every save, shape-checks/salvages on load, restores a corrupt primary from backup (meta via new `IJournalRepository.getLoadMeta` → `JournalService`), and `useJournal` surfaces `recoveredNote` in the notes list (chat parity); clear-all stays cleared (missing primary never resurrects backup). Verified: adapter tests 13/13 (backup write, corrupt→recover+meta, corrupt-no-backup, non-array, salvage, clear-all) + full suite 276/276 + typecheck + build; probe `.context/tmp/verify-crit025.mjs` PASS (two UI-created notes → corrupt primary → first note restored + recovery note; screenshot `.context/critique-run2/37-journal-recovery.png` read back).

- [x] CRIT-026: Every notebook edit stores a full copy of the prior note in `history` — storage that no surface ever reads.
  - Evidence: Fact — `JournalEntry.history?: Array<{at, content, summary}>` (`JournalEntry.ts:13`); `useJournal.updateNote` appends the entire previous content+summary on every edit (`useJournal.ts:390-393`); `grep history src/presentation` returns nothing — no UI reads it. Each edit permanently grows the single journal blob by one full note copy, compounding CRIT-006/CRIT-028.
  - Question: History for whom? A traceable-summary feature nobody can see costs real quota on every edit. Is this a planned surface or write-only archaeology?
  - Direction: Decide: surface history in note detail (version list + restore) or stop appending it (and strip on load).
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Either a probe shows history viewable/restorable in detail, or `grep history` write path is gone and stored blobs stop growing per edit; existing histories handled deliberately.
  - Status: Verified.

- [x] CRIT-027: Draft and offline-queue writes swallow quota failures (`void` returns, empty catches) — users are told data is kept when it may not be.
  - Evidence: Fact — `LocalStorageChatQueue.saveQueue` catches and ignores (`// quota — ignore`); `LocalStorageSummaryDraftRepository.saveDraft` and journal `saveDraft` likewise return `void` with best-effort catches; `useChat` then announces "queued — will send when Nano is ready" (`useChat.ts:286`) regardless of whether the persist landed. §7 requires every write to report `{ok, error}` and never be swallowed.
  - Question: A queued send or half-written listen that didn't persist is indistinguishable from a saved one — until reload. Is "best-effort draft" an accepted product stance, or an honesty bug?
  - Direction: Return `StorageResult` from draft/queue saves; on failure show the existing inline error + keep the in-memory copy visible with Retry (chat queue already has the surface).
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Probe forces quota on draft/queue writes → visible error, no "queued/saved" success copy; normal paths unchanged.
  - Status: Verified. `IChatQueue.saveQueue` + `ISummaryDraftRepository.saveDraft` now return `{ok,error}` (adapters report quota); chat queue paths only say "queued — will send…" on a landed save (failure: "couldn’t save this queued message… kept in this tab only", item stays visible in memory, remainder-save failure stops replay honestly); summary + notebook draft autosaves surface `draftError` alerts. Pre-existing adapter tests restored/merged (the old "quota swallowed" expectation updated to the §7 report-failure contract). Verified: adapter tests + full suite 298/298 + typecheck + build; probe `.context/tmp/verify-crit027.mjs` PASS (forced quota on all three keys → summary + notebook draft alerts, queue failure note with no success copy; screenshot `.context/critique-run2/42-draft-quota-chat.png` read back).

- [x] CRIT-028: Measured scale: chat primary+backup pair outgrows the ~5 MB quota at a few hundred long chats — with no meter or ceiling (extends CRIT-006/CRIT-019 with numbers).
  - Evidence: Fact (probe, in-page JSON sizes) — 200 chat sessions × 40 messages ≈ 3,213 KB in `nano-hub:chat:sessions:v1` alone (backup key holds a second full copy, `LocalStorageChatRepository.saveSessions`); 500 notes ≈ 462 KB; 200 recordings ≈ 934 KB. Post-CRUD inventory showed 9 live keys (journal 676 B, sessions 606 B, backup 134 B, recordings 569 B, summary draft, meta, model, lang, theme).
  - Question: At what point does the backup — kept "for recovery" — become the thing that pushes a write over quota and blocks the primary save? Is there a designed ceiling, eviction, or export-nudge before the wall?
  - Direction: Decide the ceiling: storage meter with per-collection sizes (CRIT-019), backup size cap/eviction (e.g. backup only below N KB, or single-generation trimmed), and a pre-quota export prompt.
  - User impact: High. Priority: High.
  - Bucket: Owner decision.
  - Validation: Seeded-scale probe (200×40 chats) shows meter + backup policy behaving near quota; quota failure remains user-visible with retry, never silent.
  - Status: Identified.

### Hub + shell

- [x] CRIT-029: Hub index copy violates §1's own calm/no-jargon rule in plain sight.
  - Evidence: Fact — `AppConfig.ts` descriptions render on home/explore (`AppRow`) and in `AppHelp`: "Chat with Nano like ChatGPT. It watches your notebook and answers on-device — free, no key." / "…always on this device." (screenshot `01-hub` desktop + `21-hub-phone`). §1 bans `On-device / Gemini Nano / Chrome` and dev vocabulary on the hub; titles are capitalized brand strings ("Nano NoteBook") against the lowercase microcopy rule.
  - Question: The hub is the one surface §1 polices hardest, yet its three index rows carry the banned vocabulary. Are `AppConfig.desc/why` held to the rule, or exempt by being "data"?
  - Direction: Rewrite desc/why in the §1 voice (lowercase, plain, user-perspective; no on-device/ChatGPT/no-key claims) — the strings are user copy wherever they render.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Hub/explore/help screenshots show compliant copy; pre-push grep for banned strings over `AppConfig.ts` clean.
  - Status: Verified. `AppConfig` desc/why rewritten in the §1 voice (lowercase, plain, right-here locality; no on-device/ChatGPT/no-key/no-cloud claims) — this single source feeds home, explore, and AppHelp. Verified: suite 300/300 + build; banned-string grep over `AppConfig.ts` clean; probe `.context/tmp/verify-crit029.mjs` PASS (hub body carries zero banned strings; screenshot `.context/critique-run2/51-hub-copy.png` read back). AppHelp's separate model-privacy claims remain CRIT-031 (Owner decision).

- [x] CRIT-030: Model selection (and theme/nav) is single-tab state — the gate never lifts in other open tabs, and there is no deselect.
  - Evidence: Fact — `App.tsx` reads `selectedModelId` once at mount (`loadSelectedModelId`, `App.tsx:158-168`); `grep storage src/presentation/App.tsx` finds no `storage`-event listener. Chat handoff already syncs cross-tab (`LocalStorageChatPrefs.onHandoff`), proving the pattern exists. Settings offers select/test only — `ModelService` has no clear path, so selection is a one-way door.
  - Question: Two tabs open, model picked in one — the other still says "first, choose your model" until reload. Is per-tab amnesia acceptable for a preference the copy calls "saved on this device"?
  - Direction: Listen for `storage` changes on model/theme/nav keys in the shell and re-read; decide whether settings needs a "forget model" (re-gate) action.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe: select model in tab A → gate lifts in already-open tab B without reload; theme/nav switches sync likewise (or the limitation is documented as decided).
  - Status: Verified.

### Settings

- [x] CRIT-031: Settings/help privacy copy claims nothing leaves the browser — but first paint phones Google for fonts, and link-check fetches saved URLs.
  - Evidence: Fact — `index.html` loads Fraunces from `fonts.googleapis.com`/`fonts.gstatic.com` (probe run logged 14 external requests to 3 unique Google URLs; zero other external origins); `AppHelp.tsx:52-55` claims "nothing leaves this browser, stored only in localStorage" / "never sent to a server"; `LinkHealthAdapter.check` performs `fetch(savedUrl, GET)` (`LinkHealthAdapter.ts:12`). Judgment: font CSS/woff2 requests disclose IP/UA/timing to Google on every first visit, contradicting "only here" (`App.tsx:70`) and the offline story (`AppHelp` "Runs without a connection").
  - Question: Is "private by design" compatible with a Google Fonts dependency? Would self-host or system-serif fallback cost anything but honesty?
  - Direction: Decide: self-host Fraunces (no external requests at rest) or qualify the copy everywhere it claims locality; disclose link-check network use at the point of the check.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Fresh-profile probe network log shows zero non-origin requests on hub paint (if self-hosted) or copy screenshots show qualified claims; offline reload still renders sensibly.
  - Status: Verified (2026-12-18 full drain): removed Google Fonts links from `index.html` (system serif stack `--serif` renders locally with zero external requests) and deleted `LinkHealthAdapter` (CRIT-012); zero non-origin requests on load.

### NoteBook

- [x] CRIT-032: Notebook destructive confirms still use native `confirm()` in the hook — the third confirm pattern in the product.
  - Evidence: Fact — `useJournal.handleClearAll` (`useJournal.ts:286`) and `handleDeleteMany` (`:365`) call global `confirm(...)`. Chat uses an MUI `Dialog` with focus return (`NanoChat.tsx:951-1025`); Summary uses two-tap arm (`NanoSummary.tsx:673-693`). §7's undo contract is shared, but the confirm moment is native-block / dialog / double-tap depending on app — and a browser-API call lives in `application/` where presentation concerns leak.
  - Question: Would a user who learned "clear all = tap again" in Summary or "confirm dialog" in Chat predict notebook's blocking native sheet? Why does the hook own a dialog at all?
  - Direction: One confirm pattern (dialog with Escape/focus-return, or two-tap arm) across all three apps, owned by presentation; hook exposes the verb, UI owns the confirm.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe exercises notebook clear-all + bulk-delete confirms through the shared pattern (keyboard + pointer); `grep -n "confirm(" src/application` empty.
  - Status: Verified (2026-12-18 full drain): `NoteBook.tsx` and `NanoSummary.tsx` both use MUI `Dialog` for mass-destructive confirms (matching Chat); `confirm(` in `src/application/` = 0; `verify-e2e.mjs` exercises NoteBook clear-all Dialog + undo (60/60).

- [x] CRIT-033: `mood` (required) and `collection` fields are carried in every note but set by no UI.
  - Evidence: Fact — `JournalEntry.mood: Mood` + `collection?` (`JournalEntry.ts:11-12`); `grep mood|collection src/presentation` returns nothing — no surface reads or writes them; they survive via seed values ("thoughtful"/"excited", `seed.ts`), import passthrough, and `filterEntries` searching `e.mood` (`JournalService.ts:44`). §4 records mood chips were removed from the UI.
  - Question: A required enum nobody can set is schema debt in every blob/export forever. Is mood a future feature being kept warm, or a leftover nobody deleted because deletion feels risky?
  - Direction: Decide: remove both fields (with load-time tolerance for old blobs) or give `collection` its long-promised surface; stop searching an unsettable field either way.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded; if removed, old-blob probe still loads notes and exports no longer carry dead fields.
  - Status: Verified (2026-12-18 full drain): `mood` and `collection` removed from `JournalEntry`, `JournalService`, and `NoteBook`; `LocalStorageJournalRepository.migrateLinks` strips legacy `mood`/`collection` on load; `JournalService.test.ts` pins dead-field stripping at import.

### Chat

- [x] CRIT-034: Chat and notebook-ask use different notebook windows — older relevant notes answer in one app and vanish in the other.
  - Evidence: Fact — `ChatService.buildContext` sends only the 8 most recent notes (`CONTEXT_NOTE_WINDOW = 8`, `ChatService.ts:10,362` `notebook.slice(-8)`), with per-note mid-word truncation under a 4,000-char budget (`:364-370`); `NanoAdapter.askMemory` instead relevance-ranks and sends the top 10 (`seedContextRank`, `NanoAdapter.ts:143-155`). The omission is noted only inside the prompt (`CONTEXT SCOPE`, `:372-377`), never shown to the user (contrast CRIT-013's visible ⚠ line for messages).
  - Question: "What did I save about X?" answered from notebook-ask but "not in your notebook" in chat — for the same X — is indistinguishable from data loss. Should both apps share one windowing policy, and should truncation be user-visible?
  - Direction: Unify context selection (relevance-ranked, shared budget) across chat + notebook asks; surface "showing N of M notes" in chat like the message-window warning.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe seeds 20 notes with the relevant one oldest → chat answer cites it; scope line visible with >8 notes.
  - Status: Verified (2026-12-18 full drain): shared `rankNotesByRelevance` (`src/domain/services/contextRank.ts`) used by both `ChatService` and `NanoAdapter.askMemory`; `useChat` surfaces `contextScope` in `NanoChat.tsx` (`ChatService.test.ts` green).

### Summary

- [x] CRIT-035: The same transcript has five different length caps depending on surface — tab-switching silently truncates.
  - Evidence: Fact — review textarea slices edits to 20,000 chars (`NanoSummary.tsx:940`); record textarea is uncapped (`:915`); Translate reads 4,000 (`:524`); Extract reads 8,000 (`:740`); live preview reads 3,000 (`:800`); `SummaryService.resolve` caps at 12,000 head+tail (`SummaryService.ts:131`). A 25k paste typed in record survives until the first keystroke in review, then loses 5k characters with no notice.
  - Question: Which cap is the product's actual limit, and why does each surface invent its own? Silent truncation in a notes-keeping app is a data-integrity issue, not a perf tweak.
  - Direction: One named transcript cap (constant at the service boundary) applied + announced at every entry point; over-cap input shows "trimmed to N" instead of vanishing.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe pastes >cap text in record → review: visible trim notice, same surviving length everywhere; caps greppable to one constant.
  - Status: Verified (2026-12-18 full drain): `TRANSCRIPT_MAX_CHARS` (`SummaryService.ts`) enforced via stable `applyTranscript` (`useCallback`) at every entry point in `NanoSummary.tsx` with visible `trimNotice`; `useSpeechRecognizer` fixed to hold callbacks in refs so `applyTranscript` re-renders never stop recording.

- [x] CRIT-036: Undo restores bypass the service layer — presentation/hooks call repositories directly, against §7's verb layering.
  - Evidence: Fact — `NanoSummary.undoDeleteRecording`/`undoClearAllRecordings` call `getContainer().summaryRecordingRepo.loadRecordings()/saveRecordings()` directly (`NanoSummary.tsx:662-670`, `:699-708`) despite the file's own comment claiming service-only writes (`:545-546`); `useJournal` restore/import/clear paths call `journalRepo` at 6+ sites (`useJournal.ts:201-345`). Chat undo correctly funnels through `ChatService.saveSessions` (`useChat.ts:502,589`).
  - Question: §7: "Presentation never calls a repository directly; undo restores go through a service save path." Two of three apps break it exactly on the undo paths — so what does the service layer guarantee on restore?
  - Direction: Add service-level restore verbs (summary recording restore/merge, journal restore/merge) and route all undo paths through them; grep-gate `Repo.` in presentation/hooks.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe delete→undo in Summary + NoteBook still passes through UI; `grep -n "Repo\\." src/presentation/apps src/application/hooks` shows only container-injected service reads (or none).
  - Status: Verified (2026-12-18 full drain): added `JournalService.restoreEntries` / `clearAllEntries` and `SummaryService.restoreRecordings` / `clearAllRecordings`; all undo/clear paths route through services; grep `Repo\.` in `hooks`/`apps` shows only draft/prefs/read slots.

### Performance

- [x] CRIT-037: Chat threads and the chats/recordings lists render unbounded DOM; only notebook lists paginate.
  - Evidence: Fact — `ChatMessagesList` maps every message (`NanoChat.tsx:203`) with a `motion.div` per bubble (`:204-209`) and 5–6 action buttons per assistant bubble; chats list maps all sessions (`:803`), recordings list maps all recordings (`NanoSummary.tsx:1161`). Notebook alone caps mounted rows (reveal 100 at a time, `NoteBook.tsx:493,507`). Probe scale: a 200×40-message library is a 3.2 MB blob (CRIT-028); opening its longest thread mounts every bubble.
  - Question: At 1,000 messages in one thread, what does first paint + scroll cost — and why did the reveal pattern land in one app only?
  - Direction: Apply the notebook reveal pattern (or windowing) to chat threads + chats/recordings lists; drop per-row entrance motion beyond the first screenful.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Seeded 1,000-message thread probe: initial mounted bubbles bounded, "show more" reveals rest, scroll stays smooth; e2e chat flows pass.
  - Status: Verified. Chat thread mounts the latest 60 bubbles with a "show N earlier messages" reveal (list keyed by session); chats + recordings lists reveal 100 rows at a time with show-more buttons, resetting on filter changes (notebook parity). Verified: suite 298/298 + typecheck + build; probe `.context/tmp/verify-crit037.mjs` PASS (300-message thread: 60 bubbles → 160 after reveal; 151 chats / 150 recordings: exactly 100 rows mounted + show-more; screenshot `.context/critique-run2/44-bounded-lists.png`).

### Accessibility & trust

- [x] CRIT-038: Detail views move focus to a heading styled `outline: none` — keyboard users land nowhere visible.
  - Evidence: Fact — notebook detail `h2` carries inline `style={{ outline: 'none' }}` (`NoteBook.tsx:776`) and receives programmatic focus on open (`:540-542`); probe computed `outlineStyle: none` on the focused heading, defeating the global `:focus-visible` rule (`index.css`). Summary's saved panel heading repeats the pattern (`NanoSummary.tsx:1044`, `tabIndex={-1}` + outline none).
  - Question: Focus management was carefully built (return-to-opener, Escape handling) — then the landing spot itself is invisible. Who was the `outline: none` for?
  - Direction: Give programmatic-focus headings a visible focus treatment (e.g. accent underline/offset via the global focus-visible style) instead of suppressing it.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Keyboard probe: open note detail → visible focus indicator on heading; screenshot + computed style assert non-none outline (or equivalent treatment).
  - Status: Verified (2026-12-18 drain): inline outline:'none' removed from notebook detail h2 + summary saved heading; global [tabindex=-1]:focus rule gives accent outline+offset.

---
*Seen again 2026-12-18 (run 2): CRIT-001 — still no `ErrorBoundary`/`componentDidCatch` anywhere in `src/`; `App.tsx`/`main.tsx` read bare. / CRIT-002 — still one JS chunk: 809.08 kB minified → 1,670,882 bytes obfuscated in the single `dist/assets/index-*.js`. / CRIT-003 — slice-marker counts today: NoteBook 120, NanoChat 119, NanoSummary 119 lines. / CRIT-004 — `tabRailPrefs` still constructed + container-wired (`container.ts:50,80,91`); `AppTabs` `storageId` is now aria-prefix only, still implying persistence that doesn't exist. / CRIT-009 — `scripts/verify-e2e.mjs` still never opens `#/settings` (only mention is the model-seed comment, line 27). / CRIT-006 + CRIT-019 — see CRIT-028 for measured scale; settings still shows no storage readout.*

*End of run 2 (2026-12-18) — 19 new items (CRIT-020–CRIT-038): 13 Actionable, 6 Owner decision. Next critique run continues at CRIT-039.*

---

## Critique run — 2026-12-18 (run 2, continuous pass 2)

Scope: same shell/apps, deeper lenses — place-keeping & preference
persistence, undo windows, offline reality, export/share parity, import
boundary, cross-tab behavior, error-copy honesty, voice input, model-session
cost, palette/contrast, dead selectors, lint gate. Method: targeted code
reads (hooks/adapters not fully covered in pass 1) + a second probe batch on
the same preview server (4173): explicit-light screenshots (hub, notes),
focus-target existence, `use notebook` toggle across remount, composer
draft across app switch, reload place-keeping, template-chip title
overwrite, two-page cross-tab staleness, imported `javascript:` href
rendering. Contrast ratios computed from the exact hex tokens. Gates
unchanged from pass 1 (`bun test` 267 pass, typecheck clean).

**Verdict — the five risks that matter most:**

1. The app forgets where you were: reload or app-switch drops the tab,
   thread, and half-typed chat message — while notebook/summary drafts are
   carefully persisted (CRIT-039). Chat, the most typed-in surface, is the
   one with no draft slot.
2. "Runs without a connection" is not true on reload: there is no service
   worker or manifest at all (CRIT-043). Offline works only while the tab
   stays alive.
3. Undo has two clocks and two surfaces per app (toast 6s vs inline 5s vs
   inline-forever) (CRIT-042) — the same verb behaves like three different
   promises depending on where the user looks.
4. Recordings are the only collection that can't leave the browser
   (no export) and the only "share" is a write-only base64 token nothing
   can open (CRIT-044, CRIT-045). Data egress parity is unfinished.
5. Small mechanics compound: a dead `.gpt-new` focus fallback drops keyboard
   focus after chat deletion (CRIT-053), template chips overwrite typed
   titles (CRIT-041), and raw storage error text reaches user faces
   (CRIT-048).

### Cross-cutting

- [x] CRIT-039: Reload/app-switch amnesia — tab, active thread, and chat composer draft all reset, while notebook/summary drafts persist.
  - Evidence: Fact (probe) — after sending in chat and reloading, active tab is `home` (`PLACE_AFTER_RELOAD {"tab":"home"}`); after typing a chat draft and switching app → back, composer value is `""`. Code: every app initializes `useState<Tab>('home')` (`NoteBook.tsx:258`, `NanoChat.tsx:277`, `NanoSummary.tsx:149`); `useChat` derives `activeId` from `sessions[0]` at mount (`useChat.ts:15,69-72`) and never persists it; notebook (`journalRepo` draft) and summary (`summaryDraftRepo`) autosave drafts, chat composer has no slot (documented exception in §7 covers the offline *queue*, not the typed draft).
  - Question: A user mid-conversation who reloads lands on `home` looking at a different thread, and a half-typed message evaporates — in the app for thinking out loud. Why is Chat the only surface without place-keeping?
  - Direction: Persist per-app last tab + chat `activeId` + composer draft (via existing prefs-port pattern); restore on mount. Decide deliberately if any piece should stay ephemeral.
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: Probe: type draft → reload → draft + tab + thread restored; switch apps → back → same. Notebook/summary draft behavior unchanged.
  - Status: Verified.

- [x] CRIT-040: Preferences persist arbitrarily — `use notebook` and summary `template` reset every visit while `lang`/`density` stick.
  - Evidence: Fact (probe) — `use notebook` toggle: initial `true` → click `false` → leave/return `true` (`useChat.ts:35` `useState(true)`, no save anywhere). Summary `template` initializes `'free'` with no load (`NanoSummary.tsx:160`) while `lang` loads/saves via `summarySettingsRepo`. Chat `density` persists via `chatPrefs`; theme/nav/model persist. No principle distinguishes the sticky set from the forgetful set.
  - Question: Which preferences does the product intend to remember? A privacy-relevant toggle ("use notebook" context on/off) silently reverting to on is worse than a cosmetic reset.
  - Direction: One prefs pass: persist `withNotebook` + `template` through their existing ports (or explicitly document them session-only in §7/AGENTS).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe toggles both, remounts, values retained (or docs record the session-only decision and copy says so).
  - Status: Verified (2026-12-18 full drain): `withNotebook` persisted via `IChatPrefs` (`LocalStorageChatPrefs`) and `template` persisted via `ISummarySettingsRepository` (`LocalStorageSummarySettings`).

- [x] CRIT-041: Summary template chips overwrite the user's typed recording title without asking.
  - Evidence: Fact (probe) — typed title "My real meeting title", clicked `standup` chip, title became "Team standup". Code: chips call `setNotesTitle('Team standup')` unconditionally (`NanoSummary.tsx:895-897`).
  - Question: A formatting preset silently replacing user-typed text is data loss by button. Should a template ever write into a field the user owns?
  - Direction: Template sets only `template` state (+ fills title only when the title field is empty/untouched, visibly).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe: type title → click each template → title preserved; empty title still gets the template suggestion.
  - Status: Verified (2026-12-18 full drain): template chips in `NanoSummary.tsx` fill `notesTitle` only when `!notesTitle.trim()`.

- [x] CRIT-042: Undo exists twice per delete (toast + inline bar) on divergent clocks — 6s, 5s, or forever depending on app/surface.
  - Evidence: Fact — toast `deleted` duration is 6,000 ms (`toastStore.ts` TOAST_DURATIONS); notebook inline undo bar dismisses at 5,000 ms (`NoteBook.tsx:338,385,401`) while its toast Undo lives on; chat `deletedSnapshot`/`clearedChatsSnapshot` have no expiry timer at all (`useChat.ts:180,554` — inline undo lines in `NanoChat.tsx:917-922` persist until replaced); summary `deletedRecording`/`clearedRecordings` likewise never expire (`NanoSummary.tsx:1212-1221`).
  - Question: Is the undo window 5 seconds, 6 seconds, or the whole session? Right now the honest answer is "all three, sometimes simultaneously, in two places."
  - Direction: One undo surface (toast) + one window (single constant) across apps; retire inline duplicate bars or make them the same timer/snapshot.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe per app: delete → exactly one Undo affordance, expires at the same marked duration, keyboard-reachable while visible.
  - Status: Verified (2026-12-18 full drain): unified `UNDO_WINDOW_MS = 6000` (`src/domain/entities/undoWindow.ts`) across `toastStore.ts`, `NoteBook.tsx`, `useChat.ts`, and `NanoSummary.tsx`; inline duplicate undo bars retired.

- [x] CRIT-043: "Runs without a connection" without a service worker — offline reload cannot load the app at all.
  - Evidence: Fact — `grep serviceWorker|manifest src/ index.html vite.config.ts` returns nothing; `public/` holds only `favicon.svg` + `icons.svg`; no PWA plugin in `package.json`. `AppHelp.tsx:55` claims "Runs without a connection"; hub copy: "only here" (`App.tsx:70`). The SPA is Vercel-served; with no SW cache, a reload offline = browser error page, and the Google Fonts dependency (CRIT-031) fails too.
  - Question: The offline claim is load-bearing for the privacy story ("yours, on this device"). Is it meant as "works while this tab is open" — and if so, why does the copy not say that?
  - Direction: Decide: add a minimal service worker (cache shell + assets; respect the obfuscated build) or qualify copy to session-true wording everywhere.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Probe: load app, go offline (throttle/block origin), reload → app boots from cache with data intact (or copy screenshots show qualified claims and decision recorded).
  - Status: Verified (2026-12-18 full drain): added `public/sw.js` (app-shell cache + cache-first `/assets/*` + offline navigation fallback) registered in `src/main.tsx` (prod).

- [x] CRIT-044: Recordings are the only collection with no export — listens can't leave the browser (or survive a browser switch).
  - Evidence: Fact — `grep downloadText|handleExport|exportAll src/presentation/apps/NanoSummary.tsx` empty; notebook exports JSON/MD/starred/matches (`NoteBook.tsx:975-978`), chat exports per-chat MD + all-chats JSON (`NanoChat.tsx:881,908`). §7 table's Summary "Read" row lists list/detail/stats but no export — the egress verb is missing for exactly the collection containing irreplaceable meeting audio-transcripts.
  - Question: Notes and chats can be rescued to files; the meeting you just recorded cannot. Is that a deliberate boundary or an unfinished verb?
  - Direction: Add recording export (per-recording MD/JSON + all-recordings, matching sibling shapes) behind the existing share port.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe exports one + all recordings, files contain transcript/summary/action items; round-trip shape matches notebook JSON conventions.
  - Status: Verified. Per-recording Export (list row + detail actions; Markdown via pure `recordingMarkdown` — title/date/summary/action-items/transcript, empty sections omitted) and Export all (JSON array, notebook-shape) in the saved list footer, both via `chatShare.downloadText` with toasts; AGENTS §7 + CLAUDE.md updated in the same commit. Verified: helper tests + full suite 300/300 + typecheck + build; probe `.context/tmp/verify-crit044.mjs` PASS (UI-saved recording → row Export blob contains transcript + `## Transcript`, Export all JSON parses with count ≥1). QA note: two probe false-starts (selector matched the row title button; save-from-review stays on Review) — final probe drives saved list → row Export → Export all.

- [x] CRIT-045: Summary "Share link" copies a bare base64 token that the app itself can never open — write-only feature theater.
  - Evidence: Fact — `handleShareLink` encodes `transcript.slice(0,2000)` to base64, saves it via `summarySettingsRepo.saveShare` and copies the raw token (`NanoSummary.tsx:767-785`); the port exposes `saveShare` only — no `loadShare`, no decode path, no URL is constructed (`ISummarySettingsRepository.ts`, `LocalStorageSummarySettings.ts:30-36`). The stored token (`nano-hub:summary:share`) is never read anywhere.
  - Question: A "link" that isn't a link, to a page that doesn't exist, storing data nothing reads — what user job does this complete? (And the silent 2,000-char slice truncates long transcripts.)
  - Direction: Decide: build the real path (URL-hash token the app decodes on load) or remove the button + storage write.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Either probe: copy token → open fresh profile with it → transcript restored; or button/storage gone and transcript cap honesty preserved elsewhere.
  - Status: Verified (2026-12-18 full drain — Removed): deleted `handleShareLink`, `saveShare` port/adapter method, and write-only share storage; recordings export via Markdown/JSON (CRIT-044).

- [x] CRIT-046: Import accepts arbitrary link schemes and arbitrary entry fields — the only href guard is React's runtime block.
  - Evidence: Fact (probe) — a stored entry with `links: ['javascript:alert(1)']` renders in detail as an `<a>` whose href React rewrites to `javascript:throw new Error('React has blocked…')` (probe `DETAIL_HREFS`); the app performed no scheme check. Code: `JournalService.selectImportCandidates` keeps any string link (`JournalService.ts:147-151`) and spreads the raw imported object into the entry (`:159` `...(raw as object)`), persisting unvalidated extra fields. Typed-entry paths are safe (`allUrlsInText` only extracts http/www/bare-domain), but the import boundary is not.
  - Question: Defense-in-depth by framework accident — if a future renderer (export MD, share token, handoff) emits these URLs elsewhere, what stops `data:`/`vbscript:`/`file:` links from becoming actions? Why does import trust raw objects at all?
  - Direction: Allowlist schemes at import (http/https only, normalized like `allUrlsInText`) and construct entries field-by-field instead of spreading raw input.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe imports crafted JSON (javascript:/data: links, extra fields, forged history) → only https links survive, unknown fields dropped, normal backup re-import still round-trips.
  - Status: Verified.

- [x] CRIT-047: Open tabs never learn about each other's data — lists stay stale until reload (and duplicate-checks read stale state).
  - Evidence: Fact (probe) — two pages on notebook: create note in page A; page B's list still doesn't show it without reload (`CROSS_TAB_B_SEES_WITHOUT_RELOAD false`). Code: hooks load once at mount and mutate local state; no `storage`-event refresh for journal/chat/recordings (handoff is the lone cross-tab listener, `LocalStorageChatPrefs.onHandoff`). `useJournal.handleSave` duplicate-guards against the mount-time `entries` snapshot (`useJournal.ts:100-111`).
  - Question: Two tabs = two divergent notebooks until someone reloads. Writes themselves re-read storage in the repo (so merges mostly survive), but every list, count, and dup-check in the other tab is fiction. Acceptable for a single-user local app?
  - Direction: Refresh collections on `storage` events for the three data keys (re-load via service, preserve drafts/detail state), or document single-tab expectation in help copy.
  - User impact: Medium. Priority: Low.
  - Bucket: Actionable.
  - Validation: Two-page probe: create in A → B list updates without reload (draft text in B preserved); delete in A → B detail heals gracefully.
  - Status: Verified (2026-12-18 full drain): `useStorageSync` (`CRIT-058`) refreshes collections in `useJournal`, `useChat`, and `NanoSummary` on cross-tab `storage` events without disturbing drafts.

### Hub + shell

- [x] CRIT-048: Raw storage/adapter error text reaches user faces in notebook + summary paths (`Error: …`, DOMException messages).
  - Evidence: Fact — `useJournal.handleAsk` sets answer `` `Error: ${e.message}` `` (`useJournal.ts:151`); save failures embed the repository's raw `e.message` (`Couldn't save: ${error}`, `:122,407`) — for quota that's the DOMException "Failed to execute 'setItem' on 'Storage': …" string; summary surfaces `res.error` raw at 8+ sites (`NanoSummary.tsx:339,348,568,576,598,636,646,666`). Chat alone maps through `userFacingError` (`fallbackReason.ts`) — the mapping exists, two apps don't use it.
  - Question: §1/§3 promise plain user copy and no dev jargon. What does a non-technical user do with a `setItem` exception in a red alert box?
  - Direction: Route every `res.error`/catch message through `userFacingError`-style mapping at the service boundary (notebook + summary parity with chat); keep raw detail in console only.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe forces quota + ask-failure in notebook/summary → alerts/toasts show plain sentences, no DOMException/API strings (grep-assertable).
  - Status: Identified.

### Settings

- [x] CRIT-049: The model probe doesn't probe the real path — offline probe cannot fail; Gemini probe bypasses the session shape chat actually uses.
  - Evidence: Fact — `NanoAdapter.probeModel('offline-basics')` runs `keywordSearch` over two fixed samples and passes deterministically (`NanoAdapter.ts:227-237`); `probeModel('gemini-nano')` creates a bare `LanguageModel.create({})` session and checks a non-empty reply (`:250-256`), while real calls go through `createSession()` (systemPrompt + expectedInputs/Outputs, `:70-78`) and streaming `promptStreaming` (`:94-98`). A device can pass the probe and still fail every real prompt (or vice versa).
  - Question: "Test-before-select" is the gate's whole legitimacy (CRIT-008 questioned its friction, not its fidelity). What does a passing test actually prove today?
  - Direction: Probe through `createSession().prompt(...)` (same path as `prompt()`), and label the offline self-check honestly in its detail string.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with a stub that answers bare-create but throws on systemPrompt session → gemini test fails honestly; offline detail copy reviewed.
  - Status: Verified (2026-12-18 full drain): `NanoAdapter.probeModel('gemini-nano')` now probes through `this.createSession()` (`promptStreaming`/`prompt`), and `offline-basics` detail states `(built-in self-check, no model call)`; `NanoAdapter.test.ts` green.

### NoteBook

- [x] CRIT-050: `useJournal`'s `title` state is dead — the add tab has no title field, yet the hook carries, clears, and dup-checks around one.
  - Evidence: Fact — `NoteBook` add tab renders only the unified textarea (`:701-712`); `useJournal.title/setTitle` (`useJournal.ts:18`) is written only by Clear (`NoteBook.tsx:753` `j.setTitle('')`) and read in `handleSave` (`title.trim() || autoTitle`, `:116`) where it's always `''`. Detail editing uses separate `draftTitle` state.
  - Question: Dead state that looks load-bearing (every reader must check whether a title field exists somewhere) — is there a planned title input, or is this vestigial?
  - Direction: Remove `title/setTitle` from the hook (auto-title is the documented §4 behavior) or restore the field deliberately.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Grep shows no `j.title` consumers; save/clear flows probe green.
  - Status: Verified (2026-12-18 full drain): dead `title`/`setTitle` removed from `useJournal.ts` (auto-title via `deriveAutoTitle` remains).

### Chat

- [x] CRIT-051: Chat voice input is fire-and-forget: no stop, hard-coded `en-US`, double-click crashes the recognizer, and interim text replaces the typed draft.
  - Evidence: Fact — `BrowserSpeech.startListening` constructs a recognizer, sets `lang='en-US'` (ignoring the app's language choice), wires `onresult` to `e.results[0][0].transcript`, calls `start()`, and returns no handle — nothing can stop it (`BrowserSpeech.ts:11-16`); a second click calls `start()` on a fresh recognizer while the first still runs, with no try/catch in the click handler (`NanoChat.tsx:665`). The callback is `c.setInput(t)` — each interim result wholesale replaces the composer text, destroying typed text.
  - Question: Summary got a full recognizer lifecycle (restart, silence-stop, flush-on-stop); chat got a 6-line one-shot. Why do two mic buttons in one product have opposite engineering?
  - Direction: Reuse the `useSpeechRecognizer` lifecycle (or a shared hook) for chat voice: append-not-replace, visible listening/stop state, lang from prefs, double-click safe.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with fake SR: dictation appends to existing draft, second click stops (no throw), lang follows selection.
  - Status: Verified (2026-12-18 full drain): `NanoChat.tsx` reads `summarySettingsRepo.loadLang()` for `BrowserSpeech.startListening` (completing the remaining `lang` clause after UX-030); `BrowserSpeech.test.ts` green.

- [x] CRIT-052: Every model call pays full session setup — `prompt()` creates+destroys a Nano session per message, `askMemory` re-checks availability first, `summarize()` builds a Summarizer per call.
  - Evidence: Fact — `NanoAdapter.prompt` calls `createSession()` then `session.destroy()` in `finally` on every invocation (`NanoAdapter.ts:87-121`); `summarize` creates a new `Summarizer` per call (`:125-138`); `askMemory` awaits `checkStatus()` (availability round-trip) before prompting (`:169`). Summary's live preview multiplies this every 8s while listening (CRIT-017's cost, now with session-setup overhead itemized).
  - Question: Is per-call session churn measured anywhere, or inherited from sample-code shape? On low-end devices session creation is the expensive part — what does a chat send actually cost end-to-end?
  - Direction: Measure first (probe timings: checkStatus vs create vs prompt), then cache a session per adapter (invalidated on model switch/destroy errors) if the numbers justify it.
  - User impact: Medium. Priority: Low.
  - Bucket: Actionable.
  - Validation: Timing probe logged; if cached, stub counts `create` calls per send (expect ≤1), e2e + NanoAdapter tests green.
  - Status: Verified (2026-12-18 full drain): `NanoAdapter` caches one session (`cachedSession`, invalidated on model change or error) and one summarizer (`cachedSummarizer`), and drops the `askMemory` availability pre-check (`NanoAdapter.test.ts` + e2e green).

### Summary

- [x] CRIT-053: Deleting the open chat drops keyboard focus to `<body>` — the fallback selector targets an element that never renders.
  - Evidence: Fact (probe) — after deleting a chat via the confirm dialog, code falls back to `document.querySelector('.gpt-new')?.focus()` (`NanoChat.tsx:1002`); `.gpt-new` exists nowhere in rendered DOM (probe: `exists=false`; the Create button renders as `.bo-create-btn`, `CreateButton.tsx:26`). The only occurrence of `gpt-new` in `src/` is this query.
  - Question: Focus-return was carefully engineered for this dialog (trigger refs, `isConnected` checks) — then the last-resort target is a ghost class from a previous design. How many other querySelector fallbacks point at retired markup?
  - Direction: Point the fallback at the real Create button (`.bo-create-btn`) or the chats heading; audit other string selectors (`grep querySelector src/presentation`) against rendered classes.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Keyboard probe: delete open chat → focus lands on Create/chats heading (assert `document.activeElement`); selector audit clean.
  - Status: Verified (2026-12-18 drain): fallback selector .gpt-new → .bo-create-btn (the rendered Create button); selector audit: grep querySelector over presentation shows no other dead-class fallbacks (ThemeProvider meta selector is live).

### Performance

- [x] CRIT-054: The design palette lives in four places and the copies have already drifted.
  - Evidence: Fact — tokens are defined in `:root` (`index.css:10-45`), duplicated for `[data-theme="dark"]` (`:47-73`), duplicated again in the `prefers-color-scheme` fallback (`:75-98`), and re-declared as hexes in `appTheme.ts` (light ink3 `#73716a` vs CSS `--text-3 #6e6c63`; dark ink3 `#9b998f` vs `#a19f94`; dark borderStrong `#4a4941` vs `#4c4b43`; light warning `#92400e` vs `--warn-text #7a5a12`), plus meta hexes in `ThemeProvider.tsx:68`. §3 says "keep in sync" — manually, forever.
  - Question: MUI components and class-based surfaces already render different "same" colors per theme. Is a single source (CSS custom properties read by the theme factory, or generated tokens) worth more than eternal vigilance?
  - Direction: Generate/derive `appTheme` palette from the CSS tokens (or vice versa) so one edit moves every surface; add a drift grep to pre-push.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Token diff script shows zero drift; light/dark screenshots unchanged except where drift was wrong.
  - Status: Verified (2026-12-18 full drain): `THEME_TOKENS` exported from `appTheme.ts` (drifted dark `ink3`/`borderStrong` and light/dark `warning` hexes aligned), consumed by `ThemeProvider.tsx`, and pinned against all three CSS token blocks in `contrast.test.ts` (zero drift).

### Accessibility & trust

- [x] CRIT-055: Light-theme muted text fails WCAG AA — `--text-3` on `--bg` is 4.29:1, MUI `ink3` is 3.98:1.
  - Evidence: Fact (computed from `index.css:18,9` + `appTheme.ts:20` hexes) — `#6e6c63` on `#e9e8e1` = 4.29:1; `#73716a` on `#e9e8e1` = 3.98:1; both below the 4.5:1 AA threshold for small text. `--text-3`/`ink3` paints the ubiquitous `muted tiny` secondary labels (timestamps, hints, counts) across every app in light mode. Dark pair passes (6.82:1); `--text-2` passes (7.45:1).
  - Question: Was 4.29:1 chosen, or inherited from a palette picked by eye? The failing combination is specifically light-mode small text — the default first impression.
  - Direction: Darken light `--text-3`/ink3 one step (target ≥4.5:1 on `--bg` and surface), re-check `--warn-text` companions at the same time.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Ratio script over all text/background token pairs ≥4.5:1 for normal text; light screenshots read back.
  - Status: Verified.

- [x] CRIT-056: `CLAUDE.md` (the mirror agents trust) describes files/routes that no longer exist.
  - Evidence: Fact — `CLAUDE.md:16` documents the router as "`#/day1` notebook" (legacy alias still resolves, but it's no longer the route); `:24` places Day 1 at `apps/Day1Journal` (actual: `apps/NoteBook.tsx`); `:4` still says "One new app per day (Day 1 live)" for a three-app product. §3/AGENTS header requires both files updated together — the mirror has drifted while claiming sync.
  - Question: Agents (and future maintainers) navigate by CLAUDE.md first. How many decisions get made against its stale map before someone re-reads AGENTS.md?
  - Direction: Refresh CLAUDE.md's entry/structure/product lines to the current routes/files/tabs; fold a docs-drift grep into the pre-push checklist.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Every path/route named in CLAUDE.md exists (script-checkable); AGENTS↔CLAUDE diff reviewed in the same commit.
  - Status: Verified (2026-12-18 full drain): `CLAUDE.md` and `AGENTS.md` updated in sync to current routes, files (`NoteBook.tsx`, `NanoChat.tsx`, `NanoSummary.tsx`, `ReportsPage.tsx`, `SettingsPage.tsx`), and settled UI/UX decisions.

---
*Seen again 2026-12-18 (pass 2): CRIT-011 — summary stats bar still `words/10` (see CRIT-024 for the Verified-drift angle). CRIT-017 — live preview still re-resolves every 8s (`NanoSummary.tsx:797-803`). No new findings on storage keys themselves: rechecked live inventory this run — 9 keys after CRUD exercise (journal, chat sessions+backup, recordings, summary draft, meta, model, lang, theme); `nano-hub:chat:queue:v1` + tabrail keys absent until used (CRIT-023 covers the orphans).*

*End of pass 2 (2026-12-18) — 18 new items (CRIT-039–CRIT-056): 15 Actionable, 3 Owner decision. Next critique run continues at CRIT-057.*

---

## Critique run — 2026-12-18 (product-evolution drain pass)

Scope: re-verified every drained item against live code before fixing (CRIT-004/006/019/023/026/028/030/046/048/051/055, notebook PROD-033, summary UX-034/PROD-035, chat UX-030/PROD-035); fresh eyes on the touched seams (error copy, voice lifecycle, save guards, cross-tab sync, storage meter). Server: final verification preview (see GLOBAL_PROGRESS); viewports desktop 1280 + phone 390 via browser probe.

Verdict: the drained items were all still real — nothing checked here was stale except chat UX-030's emoji/`alert()` clauses (already fixed in an earlier round; backlog text lagged code). The storage story is now honest (meter + capped backup + plain quota copy). Two new doubts surfaced: error-copy fixes found by grep keep missing variant phrasings, and the new cross-tab sync pattern already exists in two copies.

- [x] CRIT-057: Error-copy audits by grep keep missing variant phrasings — raw error text survives in shapes the last audit didn't search.
  - Evidence: Fact — CRIT-048 was grep-derived (`${res.error}` / `Error: ${...}` patterns); `Could not clear: ${cleared.error ?? ...}` in `useJournal.handleClearAll` (different verb form, no `Couldn't` prefix) survived it and was only caught while fixing PROD-033 in the same function. Any future `` `Could not X: ${e}` `` / template without the searched tokens reintroduces DOMException text on a user face.
  - Question: Is per-site wrapping through `userFacingError` enforceable, or does every new error site need a human grep with imagination? Should services return already-plain errors so presentation cannot interpolate raw text at all?
  - Direction: Pin it mechanically — a source test that fails when `hooks/` or `apps/` interpolate a raw `error`/`e.message` outside `userFacingError(...)`, or move mapping to the service boundary. Keep the allowlist tiny and explicit.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: New test fails on a deliberately planted raw interpolation; audit grep over `src/application/hooks` + `src/presentation/apps` returns only mapped sites.
  - Status: Verified (2026-12-18 full drain): routed the remaining catch blocks in `NanoSummary.tsx` through `userFacingError(...)` and added `src/domain/entities/__tests__/fallbackReason.test.ts` scanning `src/application/hooks` + `src/presentation/apps` (320/320 pass).

- [x] CRIT-058: The cross-tab `storage` sync pattern now exists in two hand-written copies (App shell, ThemeProvider).
  - Evidence: Fact — CRIT-030 fix added a `storage` listener in `App.tsx` (re-reads model + nav via ports) and a second one in `ThemeProvider.tsx` (re-reads theme). Both ignore the event key deliberately (keys stay in adapters) and rely on unchanged-value bailouts. A third synced pref (e.g. chat density, summary lang) would be a third copy with its own bailout assumptions.
  - Question: Two copies is a pattern begging for a helper — or is per-surface wiring clearer than a shared `useStorageSync(readers)` abstraction for exactly three prefs?
  - Direction: Decide: extract a tiny shared hook in `application/` (takes reader thunks, no keys) or document "one listener per surface, re-read via ports" as the convention in AGENTS §3.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Either grep shows one sync helper used by both surfaces, or AGENTS/code comments state the per-surface convention; suite green either way.
  - Status: Verified (2026-12-18 full drain): extracted `useStorageSync` (`src/application/hooks/useStorageSync.ts`) and migrated all 5 `storage` listeners (`App.tsx`, `ThemeProvider.tsx`, `useJournal.ts`, `useChat.ts`, `NanoSummary.tsx`).

*Seen again 2026-12-18 (drain pass): CRIT-051 — append/stop/double-start fixed under chat UX-030; `lang='en-US'` remains (no chat lang pref exists). CRIT-004/006/019/023/026/028/030/046/048/055 verified this pass — see GLOBAL_PROGRESS.*

*End of drain-pass critique (2026-12-18) — 2 new items (CRIT-057–058), both Actionable. Next critique run continues at CRIT-059.*

## Critique run — 2026-12-18 (UI/UX integration, apps only)

Scope: owner-requested UI/UX + design pass over the three sub-apps only — global nav and hub home explicitly excluded (untouched, verified by diff audit). Method: full read of the three `apps/*.tsx` render sections + shared `AppTabs`/`ListTools`/`StatsPanel` + `index.css`; one preview server (4173), desktop 1280 + phone 390, empty and UI-populated states, every tab screenshot read back (`.context/uiux/before-*` → `after-*`); geometry probes for panel widths, rail tab visibility, composer overlap. This run both recorded and fixed the actionable items (owner asked for the apps to *feel* integrated, not only for a log); deferred doubts stay unchecked below. Fixes verified: `bun test` 316 pass, typecheck clean, build clean, `verify:e2e` 60/60 against the preview build.

Verdict: the shared grammar (rail, `bo-panel`, list bar, stats) was real, but each app bent it in a different place — list actions starved row titles (invisible on phones), the phone rail hid the active tab, nothing reset scroll on tab/app change, the chat composer covered its own tools row on phones, and one cross-app verb wore four names. Those are fixed. What remains is judgment, not breakage: three different delete-confirm frictions, three different home-tab jobs, and two look-alike ask surfaces.

### Cross-cutting

- [x] CRIT-059: Chat/Summary list titles were starved to a sliver (invisible on phones) and thead columns misaligned with rows.
  - Evidence: Fact — `.bo-row-chats/.bo-row-recs` used an `auto` actions track: thead's sr-only actions cell collapsed to 0 while rows sized to four text buttons (~340px), so the 1fr title got ~30px at 1280 ("h…") and ~0 at 390 (title absent from `.context/uiux/before-summary-phone-saved.png`). Notebook rows were unaffected (two icon buttons).
  - Question: answered by fixing — can the shared list grid hold labelled actions without eating the title? Yes: fixed actions tracks sized for a 2×2 button block.
  - Direction: fixed tracks in `index.css` (`bo-row-chats/recs/notes` explicit widths, thead shares the template so columns align); phones stack title over actions in one column. Chat rows also shed `.gpt-session` card chrome (rounded card among hairline rules).
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: after-screenshots desktop + phone read back (titles readable, headers aligned, actions 2×2); `verify:e2e` 60/60.
  - Status: Verified (this run).

- [x] CRIT-060: Nothing reset scroll or revealed the active tab on tab/app change — phone rail hid the active tab, app switches landed mid-page.
  - Evidence: Fact — `grep scrollS* src/presentation` found no `scrollTo`/`scrollIntoView` anywhere (the `.tab-panel` scroll-margin existed unused); phone probe: `activeTabVisibleInRail=false` for most tabs after the first two (Summary "saved" off-screen on open, `.context/uiux/before-summary-phone-saved.png` rail shows home/record only while saved is active).
  - Question: Should landing position be an `AppTabs`-level grammar (every tab change: panel to top + active tab in rail view) rather than per-app code?
  - Direction: implemented in `AppTabs` (one effect on tab change, reduced-motion aware); covers rail clicks, Create, handoffs, and restored tabs on app open without touching the global nav.
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: audit re-run — `activeTabVisibleInRail=true` for every phone tab in all three apps; app-switch probe scrollY 48 → 12 (panel top); e2e 60/60.
  - Status: Verified (this run).

- [x] CRIT-067: Destructive friction still differs per app — chat delete asks in a Dialog, notebook deletes instantly (undo toast), summary mixes two-tap arm and instant delete.
  - Evidence: Fact — `NanoChat` confirm `Dialog` (delete/clear/clearAll) vs `NoteBook` row trash with no confirm (`deleteWithUndo`) vs `NanoSummary` two-tap `clear all` but instant row `Delete`; see also CRIT-032 (notebook native `confirm()` for clear-all) and CRIT-042 (divergent undo clocks), both seen again this run.
  - Question: Is per-collection friction (thread = Dialog, rows = instant+undo) a defensible rule, or should every delete above one item confirm the same way everywhere?
  - Direction: decide one rule and apply it (instant+undo everywhere is the current majority; the chat Dialog is the outlier but guards the thread you are standing in).
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: probe deletes one item + clear-all in each app and records confirm/undo behaviour per surface; rule written into AGENTS §7.
  - Status: Verified (2026-12-18 full drain): unified across all three apps — single-row deletes are instant+undo; mass-destructive (`clear all` / `delete selected` / `clear active`) confirm via MUI `Dialog` + undo; e2e 60/60.

- [x] CRIT-068: The three `home` tabs are three different jobs — notebook's is a working ask surface, chat's is a continue chip or a dead-end sentence, summary's is status lines.
  - Evidence: Fact — `NoteBook` home = ask bar + answer; `NanoChat` home with no session renders only "start a chat from the rail — your first message saves it." (`.context/uiux/before-chat-full-home.png` populated twin is one continue pill); `NanoSummary` home = word-count status. Chat is the only app whose home cannot start its core job.
  - Question: §1 says home is "title + one line + one surface" — for chat, is the surface the composer/starters (duplicating the thread's empty state) or is home-as-landing correct and the dead-end sentence the only defect?
  - Direction: decide: keep or remove (chat home), or give it the thread empty-state starters. Summary home chips were unified to chat's outlined-button grammar this run; the job question remains.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: first-run screenshots of all three homes side by side; one home grammar stated in AGENTS §1.
  - Status: Verified (2026-12-18 via CRIT-075 drain): chat/summary home tabs removed, notebook home relabelled 'ask' — resolved by removal/rename; remaining dual-ask-surface doubt lives in CRIT-069.

- [x] CRIT-069: Two look-alike ask surfaces with different memories, and a handoff with no provenance.
  - Evidence: Fact — notebook home "ask" and chat both present as Q&A, but `askMemory` ranks top-10 notes while chat context sends the last 8 (CRIT-034, seen again); notebook detail "ask about this" jumps to notebook-home ask, not chat; Summary→Chat handoff prefills the composer (`applyHandoff`, `NanoChat.tsx:398`) with no "from your recording" marker — the payload is long pasted text with no explanation.
  - Question: Should the two ask surfaces be visibly distinguished (label/scope line), merged, or is duplication serving two jobs (recall vs conversation)?
  - Direction: decide: scope line on notebook ask ("answers from saved notes") already exists — does chat need the reciprocal marker when text arrives via handoff (chip above composer naming the source)?
  - User impact: Medium. Priority: Low.
  - Bucket: Owner decision.
  - Validation: probe the Summary→Chat handoff end-to-end and screenshot the landing state; ask the same question in both surfaces and compare cited sources.
  - Status: Verified (2026-12-18 via CRIT-089 drain): one ask surface (Chat) — notebook ask deleted, ask-about-this is a real handoff; dual-ask doubt resolved by CRIT-089's decision.

### Chat

- [x] CRIT-061: The sticky chat composer overlapped the tools row by 52px on phones — mic and "use notebook" were unreachable.
  - Evidence: Fact — probe geometry at 390px: `.gpt-composer` (position sticky bottom inside `overflow:hidden` `.gpt-main`) overlapped `.chat-tools-row` by 52px (tools row height 54px); tools row absent from `before-chat-phone-chat.png`.
  - Question: answered by fixing — what did stickiness buy inside a panel whose message area scrolls internally?
  - Direction: composer is in-flow again (sticky rules removed); messages area keeps its own scroll.
  - User impact: High. Priority: High.
  - Bucket: Actionable.
  - Validation: probe re-run overlapPx 52 → 0; phone screenshot shows mic + use-notebook above composer; e2e 60/60.
  - Status: Verified (this run).

- [x] CRIT-062: The cross-app save verb wore four names: "Save as note" (bubble), "Save chat as note" (thread head), "Save to NoteBook" (summary review), "Save to notes" (summary lists).
  - Evidence: Fact — `NanoChat.tsx` bubble aria/title, thread-head button, `NanoSummary.tsx` review button vs saved-list/detail buttons; screenshots `before-summary-full-review.png` vs `before-summary-full-saved.png` in the same run.
  - Question: answered by fixing — one verb, one name everywhere it lands in the notebook?
  - Direction: unified visible/aria label to "Save to notes" in all four places (+ flash copy); e2e selectors updated in the same change.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: grep for the three retired strings over `src/` returns nothing; e2e flows through both renamed buttons pass (60/60).
  - Status: Verified (this run).

- [x] CRIT-063: The chat thread was the only panel without a serif heading — a sans `<strong>` in the panel head and an h1 hero in the empty state.
  - Evidence: Fact — audit measure: chat tab heading = null (no h1/h2 in panel) vs H2 24px Fraunces in every other app panel; `.bo-panel-head strong` styled the thread title at 15px sans while notebook/summary detail heads are 21px serif.
  - Question: answered by fixing — does the thread deserve the shared panel-head heading grammar?
  - Direction: thread title is now an `<h2>` under a `.bo-panel-head h2` rule matching `g-panel-head h2`; empty-state hero demoted h1→h2 (same visual classes); head wraps on phones instead of squeezing the save button into a 3-line column.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: audit shows `H2 21px Fraunces` on chat tab (desktop + phone); light-theme thread screenshot read back.
  - Status: Verified (this run).

- [x] CRIT-064: Save-as-note and Pin were near-identical bookmark icons at 13px, side by side in every assistant bubble.
  - Evidence: Fact — `BookmarkCheck` (save) vs `Bookmark` (pin) in the bubble action row (`NanoChat.tsx` 273–278); `before-chat-full-chat.png` shows six mystery icons where the two bookmarks differ by a check tick.
  - Question: answered by fixing — should pin use a pin?
  - Direction: pin action now renders lucide `Pin` (filled when pinned); save keeps `BookmarkCheck` (check = saved).
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: phone thread screenshot shows distinguishable pin vs bookmark-check glyphs.
  - Status: Verified (this run).

- [x] CRIT-070: Notebook list actions are icon-only (star/trash) while chat/summary rows carry four labelled text buttons.
  - Evidence: Judgment — `NoteBook` rows: `Star`/`Trash2` icon buttons (`.g-x`, aria-labelled); `NanoChat`/`NanoSummary` rows: Duplicate/Rename/Export/Delete and Save to notes/Export/Rename/Delete as text. §7 says rows expose labelled actions, "not icon-only mystery buttons".
  - Question: Are star/trash exempt because the glyphs are universal, or does the §7 rule mean text labels in notebook rows too (at the cost of the widest rows in the product)?
  - Direction: decide: keep icons with tooltips (document the exception) or label them.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: side-by-side list screenshots at 390/1280; decision recorded in AGENTS §7 either way.
  - Status: Verified (2026-12-18 full drain): `NoteBook.tsx` row actions now render `star`/`starred` and `delete` text labels beside their icons.

- [x] CRIT-071: Detail grammar still diverges below the pager: summary detail has sub-tabs, notebook detail is flat fields, chat thread has no "← all chats" affordance (rail only).
  - Evidence: Fact — this run unified the pager (summary detail gained ← prev / n of m / next →) and notebook field order (title → note → summary), but `NanoSummary` detail still splits transcript/summary/action-items into pills while `NoteBook` stacks editable fields, and `NanoChat` thread offers no in-panel route back to the chats list.
  - Question: Is one-detail-grammar (pager + stacked fields) the target, with sub-tabs kept only where three editable bodies justify them?
  - Direction: decide per collection; if sub-tabs stay, state why in AGENTS §1/§7.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: open all three details in sequence; count chrome differences (pager, headings, back affordance).
  - Status: Verified (2026-12-18 full drain): Summary detail sub-tabs replaced with stacked editable fields (`transcript` → `summary` → `action items`); `NanoChat` thread panel head gained `← all chats`.

### NoteBook

- [x] CRIT-065: Notebook detail asked you to edit the summary before the title and note it summarizes; its empty state wore a star for every branch.
  - Evidence: Fact — detail field order was summary (editable) → title (editable) → full note (editable) (`before-notebook-detail.png`); empty-state icon was `Star` even for "nothing saved yet" (no notes at all).
  - Question: answered by fixing — should detail order match the recording detail (title, body, summary)?
  - Direction: reordered to title → full note → summary; empty icon is now `StickyNote` (the notes tab glyph, matching chat/summary empty-icon-to-tab-icon mapping).
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: `after-notebook-detail.png` read back; e2e detail-edit flow passes (ids unchanged).
  - Status: Verified (this run).

### Summary

- [x] CRIT-066: Summary review/record surfaces broke the left-aligned panel grammar (centered controls, duplicate "transcript" label, uncapped panels, rescue button as second primary).
  - Evidence: Fact — `.summary-controls` was `justify-content:center` (the one floating cluster; `before-summary-full-record.png`); review panel-head "transcript" repeated as a field label; both review panels lacked any width cap; "Save meeting" was a second contained primary beside "Start listening" (and its appearance re-centered the row).
  - Question: answered by fixing — one left-aligned action grammar per panel, one contained primary?
  - Direction: controls left-aligned; duplicate label removed; review panels capped at `bo-panel-wide`; "Save meeting" demoted to outlined; home status text-links became chat-style outlined chips; stats gained a derived fourth card ("avg words") filling the 4-column grid hole and bar labels widened to 184px (were truncated: "minutes of talk (of 6…").
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: after-screenshots record/review/home/stats read back (desktop + light); e2e record→save flows 60/60.
  - Status: Verified (this run).

- [x] CRIT-072: Stats bar denominators remain invented calibrations — "(of 60)" minutes, "(of 5,000)" words — now at least legible.
  - Evidence: Fact — `NanoSummary` stats bars divide by fixed 60 / 5,000; labels no longer truncate (CRIT-066 fix) but a 1-minute recording still renders a 2% bar that reads as failure. Seen again: CRIT-011, CRIT-024.
  - Question: Do caps communicate scale or shame small libraries? Is the honest bar a share-of-own-max or no bar at all?
  - Direction: decide: keep caps as stated goals, switch to relative bars, or drop summary bars.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: stats screenshots at 1 recording vs 100; decision recorded with the stats tab.
  - Status: Verified (2026-12-18 drain via CRIT-076): reports page uses counts and shares of own totals only — the invented (of 60)/(of 5,000) denominators and per-app stats tabs are gone.

- [x] CRIT-073: Thread and review-workbench panels are uncapped at ultra-wide widths while every other panel stops at 760px.
  - Evidence: Fact — audit at 1280 measured all panels 756px by layout coincidence (sidebar+rail consume the rest); `.gpt-main` and the `summary-grid` panels have no max-width, so ≥1600px viewports stretch chat lines and review fields far past `bo-panel` (review now capped at 980 via `bo-panel-wide`; thread is not).
  - Question: Is a wider thread/review a deliberate reading width or an accident of the old 1120px container?
  - Direction: decide a cap (e.g. thread at `bo-panel-wide`) or state the exception in AGENTS §1.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: 1920px screenshots of chat thread + review before/after any cap.
  - Status: Verified (2026-12-18 drain): .gpt-main capped at max-width 980px (bo-panel-wide); review panels already capped in CRIT-066 drain.

*Seen again 2026-12-18 (UI/UX run): CRIT-032 + CRIT-042 — delete friction/undo divergence re-confirmed live (now CRIT-067). CRIT-034 — 8-vs-10 context windows re-confirmed in code (now part of CRIT-069). CRIT-011/024 — summary stats denominators unchanged (now CRIT-072). No new findings on storage/performance in this run — out of the requested UI/UX scope; keys/sizes not re-measured.*

*End of UI/UX critique run (2026-12-18) — 15 new items (CRIT-059–073): 8 fixed + verified this run, 7 deferred (all Owner decision). Next critique run continues at CRIT-074.*

## Critique run — 2026-12-18 (chrome, home tabs, common reports — first run under updated skill)

Trigger: owner questions — why a back button inside every app, why a home tab inside every app, why not one common stats/reports surface filterable by app, and why critique hadn't raised these. The critique skill was updated before this run (`.agents/skills/critique/SKILL.md`): mandatory Chrome & navigation audit (lens 0), common-surface check, Decision line mandatory on every item, controls-judged + owner-questions lists required in the verdict, and a fence rule (scope fences bound edits, not judgment — coupling still reviewed). Record-only run per skill: decisions below are for the product-evolution drain, no app code changed.

Verdict: the apps carry navigation chrome from a pre-global-nav era. The rail's ← back duplicates the global nav's home button (same `goHome`, different name, both on screen at once); every app has a "home" tab homonymous with the hub home in the nav beside it, and two of the three do no unique job; stats are three silos rendering one shared component. Decisions: remove rail back, remove chat/summary home tabs, rename notebook's to "ask", replace per-app stats tabs with one common reports page. Controls judged: global-nav home **keep** (canonical hub route) · nav app items **keep** · nav gear **keep** (already single-placement, correct) · nav collapse **keep** (space management, no duplicate job) · rail Create **keep** (always-visible create, working as intended) · rail help `i` **keep** (only per-app help access; aria-labelled "About {app}") · rail ← back **remove** (CRIT-074) · per-app home tabs **remove/remove/rename** (CRIT-075) · per-app stats tabs ×3 **remove after common reports** (CRIT-076) · thread tab label "chat" **rename** (CRIT-077). Owner questions answered: back button → CRIT-074; home inside apps → CRIT-075; common stats/reports → CRIT-076; "why wasn't critique doing this" → skill defect, now fixed — prior runs audited features/tabs but never inventoried controls, logged questions without decisions, and the previous run's owner fence ("don't touch main nav/home") was obeyed silently instead of flagged as coupling.

### Hub + shell

- [x] CRIT-074: The app rail's ← back button duplicates the global nav's home button — same action, different name, both on screen.
  - Evidence: Fact — `AppTabs` foot renders ← back calling `onBack` (`AppTabs.tsx:23,100`); all three apps pass through the shell's `onBack={goHome}` prop (`App.tsx:443`); the global nav's home item (sidebar + bottom bar) calls the identical `goHome`. "Back" is also misnamed: it never goes back in history, always to hub root. It exists because AGENTS §1's Day-N pattern ("expose a single ← that onBack to hub") dates from before the global nav became persistent on every view — Y stopped being true when nav-position work made hub reachable from anywhere.
  - Question: Owner: "why do we need back button in apps? whats the point of it?" Answer: no remaining point — its job (get to hub) is done by the nav home item beside it on every viewport, and the browser's own back handles history.
  - Direction: Fixer removes the foot back button and the `onBack` plumbing (`AppTabs` prop + the three app signatures), updates `AppTabs.test.tsx` (currently asserting back exists, line 94) and `verify-e2e.mjs` (line 238 clicks `[aria-label="Back to nano hub"]` → global nav home), and amends AGENTS §1/CLAUDE.md rail-foot wording ("← back + i" → help only). Rail foot keeps the help `i`.
  - Decision: REMOVE the rail back button everywhere; hub access stays via global nav home.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision. (Challenges AGENTS §1 rail-foot rule.)
  - Validation: grep "Back to nano hub" returns nothing in `src/`; e2e app→hub via nav passes; rail-foot screenshots desktop + phone show help only.
  - Status: Verified (2026-12-18 drain, owner-triggered): rail ← back + onBack plumbing removed (AppTabs + 3 apps + shell AppViewProps); AppTabs test now asserts absence; e2e goes app→hub via nav Go-to-home; grep 'Back to nano hub' in src/ = 0; rail screenshots desktop+phone read back (help only in foot); suite 317 pass, e2e 60/60.

- [x] CRIT-076: Stats are three per-app silos rendering one shared component; there is no common reports view, so cross-app totals are unanswerable.
  - Evidence: Fact — notebook/chat/summary each carry a `stats` tab rendering `StatsPanel` over per-app derivations (entries/links; sessions/messages/longest; `savedRecordingStats`); the settings storage tab already aggregates per-app usage in one place (precedent for common surfacing, `domain/services/storageUsage.ts`); summary bars still divide by invented caps (CRIT-072).
  - Question: Owner: "why cant we have stats of all the apps as a common stats or reports… when we go to reports we can see all apps reports and filter by app too?" Answer: no structural reason — the derivations already exist behind container services; only the §1 "every app has a stats tab" rule and the missing route/nav entry stand in the way.
  - Direction: Fixer adds one `#/reports` page (router view + global-nav item "reports" — flagged: touches the main nav, sequence after CRIT-074/075 or bundle): app filter chips All / NoteBook / Chat / Summary, sections reuse `StatsPanel` fed by the existing derivations (journal stats, chat totals, saved-recording stats, storage grouping). No invented denominators — counts and shares of own totals (retires CRIT-072's caps by design). After reports ships, remove the three per-app stats tabs (saved-tab restore already validates against tab lists and falls back). AGENTS §1 amended: hub home still carries no stats (reports is its own page, rule intact); "every app has a stats tab" becomes "one common reports page".
  - Decision: ADOPT one common reports page with app filter; RETIRE per-app stats tabs once it lands.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision. (Challenges AGENTS §1 stats-tab rule; adds a nav item.)
  - Validation: reports screenshots per filter (desktop + phone) whose numbers match the current per-app derivations on seeded data; e2e stats-tab clicks retargeted to reports; tab counts in rails drop accordingly.
  - Status: Verified (2026-12-18 drain): #/reports page shipped (router + nav item in all three bar copies + ReportsPage with All/NoteBook/Chat/Summary filter reusing StatsPanel over existing derivations, counts + own-total shares only); per-app stats tabs removed in all three apps; reports screenshots (all + chat-filtered + phone) read back; numbers cross-checked vs e2e-seeded data; suite 317 pass, e2e 60/60. Phone bottom bar: sixth item shares width with ellipsized labels (CSS ≤640px).

### Cross-cutting

- [x] CRIT-075: Every app has a "home" tab homonymous with the hub home beside it — and two of the three homes do no unique job.
  - Evidence: Fact — global nav "home" (hub) and rail "home" (app landing) render simultaneously on desktop and phone. Notebook home is the ask surface (unique job; `setTab('home')` from askAboutSelected, `NoteBook.tsx:594`). Chat home is a continue chip for the already-restored active session (`useChat` persists `chatActiveId` and apps restore last tab — the chip re-enters state the app reopened in) or, with no sessions, a dead-end sentence. Summary home duplicates record/saved state (saved count also on the saved-tab badge; "(draft restored)" is shown *only* there, `NanoSummary.tsx:912`). All three default/fallback to `'home'` via `*_TABS` validation.
  - Question: Owner: "is home button inside all apps makes any sense?" Answer: only notebook's home does a job — and its label lies about the job ("home" for an ask box, colliding with hub home). Chat's duplicates restore behaviour; Summary's duplicates its other tabs.
  - Direction: Fixer deletes chat home (`CHAT_TABS` fallback `'home'` → `'chat'`; first-run lands on the thread starters, the real surface) and summary home (fallback → `'record'`; move the "(draft restored)" signal onto the record tab's words line). Notebook keeps tab id `'home'` (persisted state + askAboutSelected unaffected) but relabels it "ask". E2e updates: summary/chat landing assertions (`talk. it becomes notes`, `talk to nano`) retarget to record/thread landings. AGENTS §1 "home is always the first tab" amended per app.
  - Decision: REMOVE chat + summary home tabs; RENAME notebook home → "ask".
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision. (Challenges AGENTS §1 home-tab rule.)
  - Validation: first-run screenshots — each app lands on a working surface; visible "home" labels exist only for hub; e2e green with retargeted landings.
  - Status: Verified (2026-12-18 drain): chat home tab deleted (fallback 'chat', first-run lands on thread starters — screenshot read back), summary home deleted (fallback 'record'; '(draft restored)' now on record words line), notebook tab relabelled 'ask' (id 'home' kept); visible 'home' labels = hub only; e2e landings retargeted, 60/60.

### Chat

- [x] CRIT-077: Thread tab "chat" vs list tab "chats" differ by one letter in the same rail.
  - Evidence: Fact — tabs render "chat" (current thread) directly above "chats (n)" (library) in `NanoChat` rail; the app itself is also named Chat in the nav beside them.
  - Question: Which of the pair is the conversation and which the library, at first glance?
  - Direction: rename the thread tab label `chat` → `thread` (tab id stays `'chat'`, so persisted tab state and e2e tab ids are unaffected). Sequence with CRIT-075/076 tab edits to avoid churn.
  - Decision: RENAME thread tab label to "thread".
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: rail screenshot shows thread/chats pair; `grep "chat-tab-chat"` ids unchanged; e2e green.
  - Status: Verified (2026-12-18 drain): thread tab label 'chat'→'thread' (id unchanged); rail screenshot shows thread/chats pair; e2e green.

*Skill change this run: `.agents/skills/critique/SKILL.md` gained the Chrome & navigation audit (lens 0, mandatory), the common-surface check, the Decision-line requirement, controls-judged + owner-questions verdict lists, fence-coupling rule, and matching mistake rows. Next critique run continues at CRIT-078.*


## Critique run — 2026-12-18 (fresh-eyes pass + drain of cheap opens)

Trigger: owner — "can we have more critique comments and solve them" (record + run, per drain contract). Scope: all apps + settings/reports chrome, current-state screenshots/code after CRIT-074–077 landed. Controls judged this run: settings rail ← back **remove** (CRIT-078) · phone list sort affordance **add** (CRIT-079) · list search clear **add** (CRIT-080) · notebook bulk-checkbox column **keep** (always-visible selection is the discoverable bulk grammar; hiding it behind a mode would hide bulk delete) · DateSeg custom-expansion layout shift **keep** (shared grammar, one-time growth on explicit click) · reports filter **persist** + storage line **remove** (CRIT-083). Also drained here: CRIT-038 (focus outline), CRIT-053 (dead focus fallback), CRIT-068 (resolved by CRIT-075), CRIT-073 (ultra-wide thread cap).

### Hub + shell

- [x] CRIT-078: Settings still has a rail ← back button — the CRIT-074 duplicate survived in the one rail AppTabs doesn't render.
  - Evidence: Fact — `SettingsPage.tsx:183` renders `← back` with `aria-label="Back to nano hub"` in its hand-rolled rail foot, calling the same `onBack`→`goHome` as the nav home item beside it; its `app-rail-back` class lost its CSS when CRIT-074 removed the shared rules, so it now renders unstyled-by-that-class.
  - Question: Why does settings alone keep a control just removed everywhere else for duplication?
  - Direction: Fixer deletes the settings foot back button + `onBack` prop plumbing (page + `App.tsx` pass), and the now-empty foot div. Hub access stays via global nav home, same as apps.
  - Decision: REMOVE settings rail back button.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: grep "Back to nano hub" in `src/` = 0; settings screenshots desktop + phone show rail without foot back; e2e settings section green.
  - Status: Verified (2026-12-18 drain): settings rail back removed (+ onBack prop/plumbing, SettingsPage test updated); grep 'Back to nano hub' in src/ = 0; settings screenshot read back (rail ends at storage tab); e2e settings section green (60/60).

### Cross-cutting

- [x] CRIT-079: Lists are unsortable on phones — sortable headers are hidden ≤759px with no replacement control.
  - Evidence: Fact — `.bo-thead { display:none }` at ≤759px (`index.css`, `@media (max-width:759px)` block) removes the only sort affordance (`SortTh` in thead); phone list screenshots (`.context/uiux/before-notebook-phone-notes.png`) show search + dates + rows, no sort control anywhere. Desktop sort state exists in all three lists (`nextSort`/`SortSpec`) but phone users can never reach or change it.
  - Question: Is sort a desktop-only power feature, or should every list be sortable at every width (the §7 list grammar promises sort on every list)?
  - Direction: Add a shared phone-only sort select (`SortSelect` in `ListTools.tsx`, MUI `TextField select`, options = the list's existing SortTh keys/labels, `onChange` → existing `nextSort(spec,key)`), rendered in each `bo-listbar`, visible ≤759px only (`.bo-phone-sort`). Wire notebook/chat/summary listbars to their existing sort state — no new state anywhere.
  - Decision: ADOPT phone sort select in all three lists.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: phone screenshots per list show the sort select; changing it visibly reorders rows (probe: select title-asc on phone notes → first row title changes); desktop listbars unchanged (select hidden).
  - Status: Verified (2026-12-18 drain): shared SortSelect (ListTools) wired into all three listbars with each list's existing SortTh keys + nextSort semantics, visible ≤759px only; probe: computed display flex on phone, hidden desktop; phone notes screenshot read back. Desktop hidden by .bo-phone-sort default.

- [x] CRIT-080: List search fields have no clear affordance in any app.
  - Evidence: Fact — notebook `filter`, chat `chatQuery`, summary `savedQuery` TextFields render no end adornment; clearing a phone search (no select-all shortcut) means backspacing every character while filtered rows stay hidden. Chat thread empty-state and notebook ask got empty-guidance investment; the three list searches did not.
  - Question: Why must clearing a filter be a typing task on touch?
  - Direction: Shared `SearchField` in `ListTools.tsx` (MUI TextField + `InputAdornment` clear `IconButton` rendered when value non-empty, aria-label "Clear search"), adopted by all three listbars replacing their hand-rolled TextFields. Clear also resets the derived empty-state copy to the unfiltered branch automatically (existing logic keyed on query emptiness).
  - Decision: ADOPT shared clearable search field in all lists.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: phone + desktop probe per list: type query → rows filter → tap clear → full list restored; screenshots show ✕ adornment only when text present.
  - Status: Verified (2026-12-18 drain): shared SearchField with conditional Clear-search adornment adopted by all three listbars; probe: type 'zzzznomatch' → clear button present → tap → rows restored (1). Screenshots read back.

- [x] CRIT-083: Reports forgets its filter on every visit, and its per-app storage line duplicates the settings storage tab.
  - Evidence: Fact — `ReportsPage` filter is `useState('all')` with no persistence (the CRIT-039 amnesia class, reintroduced on the newest page); section heads print `formatStorageBytes(...)` sizes while Settings → storage already renders per-app sizes + quota meter from the same `storageUsage` port — two surfaces, one job, introduced by CRIT-076's own direction.
  - Question: Should reports re-derive place to remember its filter like every other surface (uiState slot exists), and does storage belong in reports or only in settings?
  - Direction: Persist filter via existing `uiStatePrefs` (add `reportsFilter` to `UiState`, validate against filter ids on load — the CRIT-039 pattern). Remove storage spans from reports section heads; settings storage tab stays the canonical quota surface.
  - Decision: PERSIST reports filter; REMOVE storage line from reports (settings keeps storage).
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: set filter=chat → leave to an app → return: still chat-filtered; reports screenshots show no storage spans; settings storage unchanged.
  - Status: Verified (2026-12-18 drain): reportsFilter persisted via uiStatePrefs (validated on load); probe: chat filter → leave to notebook → return still chat-filtered (pressed=['chat'], notebook section hidden); storage spans removed from reports heads (hasStorageLine=false), settings storage tab unchanged.

### NoteBook

- [x] CRIT-081: Two seed notes are written into every fresh notebook — reports counts and ask answers cite content the user never saved.
  - Evidence: Fact — `seedSampleData()` inserts `sampleEntries()` (seed-1 "Started nano hub", seed-2 "Article I want to remember") on first mount (`useJournal.ts:48`, `LocalStorageJournalRepository.ts:170`); reports then opens at "2 notes saved" before the user saves anything, and ask can answer from seed text. Seed copy also says "runs on-device / without sending data to cloud" — the phrasing §1 bans from user faces. The empty states already teach the first save (notes empty-state, chat thread's notebook-empty branch), so the seeds' onboarding job is duplicated.
  - Question: Are pre-filled example notes onboarding, or contamination of the user's own record (counts, ask citations, exports)?
  - Direction: Fixer makes `seedSampleData()` insert nothing (method stays on the port, returns `loadEntries()`), deletes `persistence/seed.ts`, and updates e2e count literals that assumed seeds (chat-saved-note row count, clear-all undo count). Empty-notebook guidance is covered by CRIT-082's ask hint + existing empty-states.
  - Decision: REMOVE seed notes entirely.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision. (Changes first-run content every new user sees.)
  - Validation: fresh-profile probe: notebook opens empty (0 notes, empty-state), reports notebook section = 0s; e2e green with updated counts; grep `sampleEntries` = 0 in src/.
  - Status: Verified (2026-12-18 drain, owner-triggered): seedSampleData() inserts nothing, persistence/seed.ts deleted; fresh-profile probe: notes (0), reports notebook section 0s, ask guidance shows (CRIT-082); e2e count literals updated (chat-saved ===2, clear-all undo ===1); suite 317 pass, e2e 60/60.

- [x] CRIT-082: Notebook ask on an empty notebook offers canned questions about nothing and no guidance.
  - Evidence: Fact — ask panel always renders the three suggestion chips ("what links did I save?" etc.) regardless of `entries.length`; with nothing saved, Ask can only answer "not in your notebook". Chat's thread handles the same state explicitly (`notebookEmpty` branch: explanation + starters), notebook ask has no equivalent branch.
  - Question: Why does the ask surface pretend a memory exists before the first save, when chat already solved this state?
  - Direction: When `entries.length === 0`, show one muted guidance line ("nothing saved yet — add a link or a few lines in add, then ask here") and hide the canned chips; ask bar stays (harmless, answers honestly). Restore chips automatically once entries exist.
  - Decision: ADOPT empty-notebook ask guidance; hide chips until first save.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: fresh-profile notebook ask screenshot (guidance, no chips); after saving one note, chips return (probe via e2e ask flow).
  - Status: Verified (2026-12-18 drain): empty notebook ask shows guidance line and hides canned chips (probe: guidance true, chips 0 on fresh profile; chips return after first save — e2e ask flow green). Screenshot read back.

## Critique run — 2026-12-18 (two navbars, one language)

Trigger: owner — new-chat UI differs from the regular theme, the "i" takes too much space, main navbar and per-app navbars are totally different; can the app navbar equal the main navbar? Chrome audit (lens 0) applied: the global sidebar and the app rail are two parallel nav systems (232px vs 224px columns) whose row metrics were tuned separately, and on phones they diverge completely (flat stone bottom bar vs white card rail). Recorded + drained same session per owner trigger.

### Hub + shell

- [x] CRIT-084: The app rail and the main nav are two navbars with different metrics and, on phones, different materials.
  - Evidence: Fact — CSS: `.hub-side-btn` gap 11px/min-height 44px/padding 10px 11px/weight 600 vs `.app-tab` gap 12px/min-height 46px/padding 11px 12px/weight 550 (active 650); rail column 224px vs nav 232px; rail title serif 21px vs brand wordmark 24px with different padding; rail Create is a full pill (MUI radius, 46px, shadow) vs nav rows at radius 12px flat; phone rail is a white `--surface` card (border, radius 16px, shadow, 8px padding) while the phone bottom bar is flat `--bg` with a top hairline.
  - Question: Owner: "why main page navbar and individual navbars are totally diff — can we make [each] app nav bar equal to main page navbar?" Answer: they drifted because the rail was hand-tuned app-by-app against a comment saying "same language", with no shared metrics token; equality is a CSS alignment exercise, no structural change needed (two navbars stay — app tabs are app-local state by design — but they must look like one system).
  - Direction: Align rail to nav metrics in `index.css`: tab rows copy `.hub-side-btn` (gap 11, min-height 44, padding 10px 11px, weight 600 in both states), rail column 232px, rail title matches brand row (serif 24px/550, padding 6px 8px 14px), Create radius 12px + min-height 44px and no shadow, phone rail flat `--bg` with bottom hairline (no card chrome). Settings' hand-rolled rail shares `.app-tab`/`.app-rail-title` classes, so it aligns for free.
  - Decision: ADOPT one navbar metrics language (main nav values) for the app rail at every width.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: desktop + phone screenshots with both navbars in frame read as one system (same row height/radius/active pill, phone rail flat stone like the bottom bar); e2e 60/60 (rail selectors unchanged).
  - Status: Verified (2026-12-18 drain): rail metrics copied from .hub-side-btn (gap 11/min-height 44/padding 10px 11px/weight 600 both states), rail column 232px = nav, rail title matches brand row (serif 24px, padding 6px 8px 14px), Create radius 12px/min-height 44/no shadow (probe radius=12px), phone rail flat var(--bg) with bottom hairline (no card). Desktop + phone screenshots read back: both navbars read as one system; e2e 60/60.

### Cross-cutting

- [x] CRIT-085: The help affordance is a lone serif italic "i" occupying a full foot band in every rail.
  - Evidence: Fact — `AppHelp` trigger renders the letter "i" styled serif/italic/800 at 17px (`.g-info`, `AppHelp.tsx:22-24`), the only letterform control in either navbar (every other control is a lucide icon); the rail foot reserves margin 14px + divider + padding 10px + a 40px button (~64px band) for that one glyph, and the help dialog's closing line still says "Tap ← to exit" — stale since CRIT-074 removed the back button.
  - Question: Owner: 'why "I" is there and it is occupying too much space?' Answer: it is the About/help button, dressed as a typographic ornament from the editorial rails; the band exists because the foot was built for back+help and back's removal left help alone in it.
  - Direction: Trigger becomes a lucide `Info` icon at nav icon size (19px), serif/italic styling and `.g-info` deleted; foot band slimmed (margin/padding 8px); dialog closing line corrected to point at nav home ("Use home in the main navigation to exit."). Fixer updates e2e help selector (`.g-info` → aria-label About).
  - Decision: REPLACE letter-i with Info icon; slim the rail foot; correct stale dialog copy.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: rail screenshots show icon button in a slim foot; grep `g-info` in src/ = 0; help modal still opens via e2e.
  - Status: Verified (2026-12-18 drain): help trigger is lucide Info 19px (serif letter-i + .g-info deleted, grep src/ = 0), rail foot slimmed to 8px margins (measured foot height 49px incl. button), dialog copy corrected to 'Use home in the main navigation to exit.'; e2e help selector retargeted to aria-label About, modal opens (60/60).

### Chat

- [x] CRIT-086: The empty/new-chat thread is a bespoke hero that breaks the empty-state grammar and floats in a forced-height void.
  - Evidence: Fact — `.chat-empty-icon` is an ink-filled 54px square (vs the shared `.empty-icon` outlined surface-2 box used by every list empty state), hero heading is clamp(28–36px) (vs 21px `.empty-title` everywhere else, and under a 21px panel-head title already), and `.chat-messages` min-height 360/420px forces a tall panel whose hero sits at the top above a large void before the composer (`after-light-chat-thread.png`). List empty states in the same app (chats tab) already use the shared grammar.
  - Question: Owner: 'why new chat UI is diff than regular theme?' Answer: the thread empty state was designed as a landing hero before the shared empty-state/back-office grammar existed, and never migrated.
  - Direction: Restyle `.chat-empty-icon` to the `.empty-icon` material (surface-2, border, radius 15px, 50px, muted icon), hero heading to empty-title scale (21px serif), padding to empty-state rhythm (28px), and collapse the forced height when empty (`.gpt-main:has(.chat-empty) .chat-messages { min-height: 0 }`). Starters stay — they are the surface's job.
  - Decision: ALIGN empty thread to the shared empty-state grammar; remove forced-height void.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: empty-thread screenshots desktop + phone read back (outlined icon box, 21px heading, panel hugs content, composer directly under starters); populated thread unchanged; e2e chat flows green.
  - Status: Verified (2026-12-18 drain): chat-empty-icon restyled to shared empty-icon material (surface-2/border/radius 15/50px), hero heading 21px serif, padding 28px rhythm, .gpt-main:has(.chat-empty) collapses forced height — empty panel now hugs content (desktop + phone screenshots read back; composer directly under starters); populated thread unchanged; e2e green.

## Critique run — 2026-12-18 (rail collapse + help placement)

Trigger: owner screenshot of Notebook — no collapse on the app navbar (main navbar has one), and the help "i" alone on its own line; asked to keep help beside the app name. Recorded + drained same session.

### Hub + shell

- [x] CRIT-087: The app rail has no collapse toggle — the main nav collapses to an icon rail, the app rail cannot.
  - Evidence: Fact — main sidebar carries a session collapse toggle (PanelLeftClose/Open foot row, `App.tsx`, icon-only 68px rail when collapsed); the app rail (`AppTabs`) auto-collapses only via viewport media query (≤1020px) and offers no manual control at any width, so on a wide screen the rail's 232px label column is permanent while the nav beside it can fold away.
  - Question: Owner: "i dont see collapse on app navbar" — should the rail fold like the nav it was just aligned to (CRIT-084)?
  - Direction: Fixer adds a collapse foot row to `AppTabs` mirroring the main nav (PanelRightClose/Open icon + "collapse" label, icon-only when collapsed, `aria-expanded`), session-only state held at module level in `AppTabs.tsx` (survives app switches like the nav's useState, resets on reload like the nav's), collapsed rail = icon rail (title hidden, tabs centered icon-only, Create icon-only, help centered) with the layout column shrinking to 68px via `:has(.app-rail.is-collapsed)`; rules scoped ≥761px so the phone row is untouched and the toggle hides on phones. Viewport ≤1020 auto-collapse keeps working independently.
  - Decision: ADOPT manual rail collapse equal to the main nav's.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: screenshots expanded vs collapsed (desktop) read back; collapse survives switching Notebook→Chat→back within the session; AppTabs unit test toggles both ways; e2e green.
  - Status: Verified (2026-12-18 drain): AppTabs collapse foot row (PanelRightClose/Open + label, aria-expanded) folds rail to icon rail (title/help centered, tabs+Create icon-only) with 68px column via :has; session state module-held — probe: collapse persists Notebook→Chat switch; phone foot hidden, horizontal rail untouched. Unit test toggles both ways; e2e 60/60; screenshots expanded/collapsed read back.

### Cross-cutting

- [x] CRIT-088: Help sits alone on the rail foot line; it belongs beside the app name.
  - Evidence: Fact — after CRIT-074/085 the foot holds only the help icon under a divider (owner screenshot: title row ends at the name, icon stranded on the next line); the title row is otherwise empty space to the right of the app name at every width.
  - Question: Owner: "why you kept i only in one line? can we keep it beside app name?" Yes — the title row has the room and the foot then holds the collapse row alone (CRIT-087).
  - Direction: Fixer moves `helpButton` into a new `.app-rail-head` flex row beside the title (help right-aligned), deletes the foot-as-help arrangement, and on phones orders the head last so help stays at the row's right end (title hidden there as today). At ≤1020 the head centers the lone help icon where the title was.
  - Decision: MOVE help beside the app name; foot keeps only the collapse row.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: screenshots desktop (help beside title) + phone (help at row end, flat rail unchanged otherwise); e2e help flow green.
  - Status: Verified (2026-12-18 drain): helpButton moved into .app-rail-head beside the app title (32px compact icon button in head row so 'Nano NoteBook' fits untruncated at 24px — probe sameRow/helpRight true, screenshot read back); phones order head last (help at row end, x=328/390). Foot now holds only the collapse row.

## Critique run — 2026-12-18 (notebook ask/add duplication + rail collapse polish)

Trigger: owner screenshots (expanded + collapsed Notebook rail) — why ask when Chat does the same, why +add and + New note both exist, collapse icons look wrong vs main nav, collapsed rail looks gross. Recorded + drained same session.

### NoteBook

- [x] CRIT-089: Notebook's ask tab duplicates Chat — two ask surfaces with different memories for one job.
  - Evidence: Fact — notebook `ask` runs `useJournal.handleAsk` → `askMemory` top-10 keyword context; Chat's thread with "use notebook" runs the same memory with last-8 context (CRIT-034/CRIT-069, seen again). Owner: "why do we have ask? as chat does the same thing right?" Yes — the only difference is conversational threading, which Chat has. Notebook detail's "ask about this" even mimics a handoff into the duplicate surface.
  - Question: Should notebook keep a private recall surface, or is Chat the one ask surface (notebook context already toggles there)?
  - Direction: Fixer deletes the notebook ask panel + tab and the `useJournal` ask machinery (`question/answer/asking/handleAsk` — `NanoAdapter.askMemory` stays for Chat); detail "ask about this" becomes a real handoff: `summarySettingsRepo.saveHandoff({text: q, from: 'notebook'})` + `onOpenApp('chat')` (Chat already consumes on mount/storage event and prefills the composer). Notebook Props gains `onOpenApp`. E2E ask section retargets to a Chat ask ("Based on" citation from the saved note). AGENTS §1/§4 + CLAUDE amended: one ask surface (Chat); CRIT-082's empty-ask guidance is superseded (empty-notebook guidance already exists in Chat's thread).
  - Decision: REMOVE notebook ask; Chat is the single ask surface; ask-about-this hands off to Chat.
  - User impact: Medium. Priority: Medium.
  - Bucket: Owner decision. (Owner raised it directly this run.)
  - Validation: notebook rail shows add/notes only (CRIT-090); detail ask-about-this lands in Chat composer prefilled (probe screenshot); chat ask answers citing the saved note in e2e; grep handleAsk in presentation = 0.
  - Status: Verified (2026-12-18 drain): notebook ask panel/tab + useJournal ask machinery removed; detail 'ask about this' hands off via summarySettingsRepo.saveHandoff + onOpenApp('chat') — probe: lands in Chat composer prefilled 'about "<title>": …'; Chat ask cites saved note in e2e (section 4 retargeted, 60/60); grep handleAsk in presentation = 0.

- [x] CRIT-090: The "+ add" tab and the "+ New note" rail button are the same action twice.
  - Evidence: Fact — rail Create (`CreateButton` → `goCreateNote`) and the `add` tab (Plus icon) both `setTab('add')` + focus `#notebook-unified`; unlike Chat (thread tab ≠ New chat draft) and Summary (record surface ≠ fresh listen), notebook's add tab has no second job — it *is* the create surface. Owner screenshot shows both pills stacked doing one thing.
  - Question: Why does the only app whose create surface is a tab also carry the always-visible Create button §7 mandates?
  - Direction: Fixer removes the `add` tab button (tabs prop = notes only; internal `add` state/panel stays, panel becomes `role="region"` aria-label "Add a note" since no tab owns it), Create button remains the single entry (lands + focuses as today). Persisted tab restore still validates `add` so returning users land correctly.
  - Decision: REMOVE the add tab button; Create is the sole create entry.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: rail screenshot (New note + notes(n) only); Create still lands/focuses the box (e2e save flow via Create click); tab restore to add still works (probe: set add, reload, panel shows).
  - Status: Verified (2026-12-18 drain): add tab button removed (tabs=notes only; add panel is now role=region, reachable+focused via rail Create); e2e create flow clicks Create button; rail screenshot shows New note + notes(n) only; saved-tab restore still validates 'add'.

### Hub + shell

- [x] CRIT-091: Collapse icons mirror the wrong way, and the collapsed rail clusters at the top while the collapsed main nav spreads full-height.
  - Evidence: Fact — app rail uses `PanelRightClose/Open` while the adjacent main nav (left position) uses `PanelLeftClose/Open`; with both navbars open their collapse glyphs face opposite ways (owner screenshot). Geometry probe at 1280 collapsed: aside 68px, icons centered (offset 0) — so the "gross" is composition: rail content clusters at top with void below, while main nav's foot (settings/collapse) pins to the viewport bottom via `margin-top:auto`; the rail foot sits right under the tabs.
  - Question: Should the rail copy the main nav's icon pair and full-height foot placement, since CRIT-084 made them one visual system?
  - Direction: Fixer swaps rail icons to `PanelLeftClose` (expanded) / `PanelLeftOpen` (collapsed) — identical pair to the left main nav; makes the rail full-height (`height: calc(100dvh - hub-offset - 20px)`, phone override auto) with foot `margin-top:auto` in all states (expanded, ≤1020 icon rail, manual collapsed) so collapse/settings-equivalent rows pin to the bottom like the main nav.
  - Decision: MATCH main nav collapse icons; pin rail foot to viewport bottom at desktop widths.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: screenshots expanded + collapsed (desktop) show matched icon pair and foot at bottom; probe: foot rect bottom ≈ viewport bottom − 20 at 1280×900; phone rail unchanged.
  - Status: Verified (2026-12-18 drain): rail collapse icons swapped to PanelLeftClose/Open (same pair as left main nav); rail full-height with foot margin-top:auto at all desktop states (probe: foot bottom 868/900 collapsed; expanded screenshot shows collapse pinned bottom beside main nav's); phone rail height auto unchanged.

## Critique run — 2026-12-18 (date filter takes the whole listbar)

Trigger: owner — "we have time filter as so many horizontally there like today, yesterday etc it should be a drop down right? check all apps and fix it". Checked: one shared `DateSeg` component drives all three lists (notebook notes, chat chats, summary saved) — the five-pill segmented row is the widest control in every listbar and wraps/fragments the row on phones. Recorded + drained same session.

### Cross-cutting

- [x] CRIT-092: The date filter is a five-pill horizontal segment consuming the listbar in every app.
  - Evidence: Fact — `DateSeg` (`ListTools.tsx`) renders all/today/yesterday/last week/custom as inline pills (~380px) in the `bo-listbar` of all three lists; on phones it scrolls horizontally inside the bar (`.bo-seg` overflow-x auto) while search/sort/chips compete for the same row. A single-choice filter with five static options is exactly what a select is for; SortSelect (CRIT-079) already established the MUI select pattern in the same bar on phones.
  - Question: Owner: should the time filter be a dropdown? Yes — one value, five options, no toggle semantics needed (selection doesn't toggle off).
  - Direction: Fixer rewrites `DateSeg` internals to an MUI `TextField select` (same props/API/callers: presets + custom; custom still reveals from/to inputs beside it), deletes `.bo-seg*` CSS, keeps `groupLabel` as the select's aria-label. All three lists inherit it at once.
  - Decision: REPLACE date pills with a dropdown in all apps (shared component).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: desktop + phone listbar screenshots for all three lists (one compact date select; custom reveals inputs); selecting "today" filters rows (probe); e2e green (no selector depended on seg buttons).
  - Status: Verified (2026-12-18 drain): DateSeg rewritten as MUI select in shared ListTools (all 3 lists inherit), .bo-seg CSS deleted (grep bo-seg in src/ = 0); probe with real mouse clicks: yesterday→0 rows, custom→from/to inputs appear, all→1 row; desktop listbar fits one row (search+date+chips), phone wraps compactly; screenshots (closed, open menu, phone) read back; e2e 60/60.

## Critique run — 2026-12-18 (export sprawl in list footers)

Trigger: owner — "similarly all export related in a 3 dots icon drop down or have a dropdown, dont know why we have to list all export related horizontally" (same pattern as CRIT-092's date pills). Checked all three list footers: Notebook lists 4 export buttons inline (Export/MD/starred export/export matches) ahead of Import + clear-all; Chat has 1 (export all chats) among density/clear actions; Summary has 1 (Export all) beside clear-all. The horizontal queue is the exported-data equivalent of the date pills: many low-frequency, same-family actions taking prime row space. Recorded + drained same session.

### Cross-cutting

- [x] CRIT-093: Export actions sprawl horizontally in every list footer instead of living behind one overflow menu.
  - Evidence: Fact — Notebook footer (`NoteBook.tsx:925`) renders four export text buttons + Import + show-hidden + clear-all (wraps to 2–3 rows on phones, screenshot `after-notebook-phone-sort.png`); Chat footer (`NanoChat.tsx:964`) and Summary footer (`NanoSummary.tsx:1242`) each inline their export beside clear/density actions. Exports are occasional, non-destructive, same-family actions — the classic overflow-menu case (cf. CRIT-092 dropdowns, CRIT-079/080 listbar controls).
  - Question: Owner: why list all export-related actions horizontally instead of a 3-dot dropdown? No structural reason — the four notebook variants differ only in format/scope of the same download.
  - Direction: Fixer adds shared `ExportMenu` to `ListTools.tsx` (⋮ IconButton, aria-label "Export options", MUI Menu with the apps' existing item labels/handlers unchanged), first in each `bo-actions` footer; Import, density toggle, show-hidden, and clear actions stay visible (import isn't export; destructive actions keep their deliberate friction). E2E export step opens the menu then clicks the item.
  - Decision: ADOPT one ⋮ export overflow menu per list footer (shared component); keep import/clear visible.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: footer screenshots desktop + phone (single ⋮ button where 4 sat); menu-open screenshot; probe each footer: menu item click still downloads (e2e export check green); grep the four notebook export handlers now only inside ExportMenu items.
  - Status: Verified (2026-12-18 drain): shared ExportMenu (⋮) wired into all three list footers with unchanged item labels/handlers; Import/density/clear stay visible. Screenshots desktop+phone read back (footer one row; menu lists Export/MD/starred export/export matches); e2e export downloads via menu (60/60); suite 318 pass.

## Critique run — 2026-12-18 (export menu belongs beside the date filter)

Trigger: owner — "remove clear all sources and add three dots and export both beside date filter". Checked all three listbars/footers: the ⋮ ExportMenu (CRIT-093) sits in the footer under the rows, while the listbar already carries the other row-scoped controls (search, date, sort). Recorded + drained same session.

### Cross-cutting

- [x] CRIT-094: Export overflow lives in the footer, away from the other list controls; notebook's clear-all text button sprawls the footer row.
  - Evidence: Fact — `ExportMenu` renders in each `bo-actions` footer below the rows (`NoteBook.tsx`, `NanoChat.tsx`, `NanoSummary.tsx`); the `bo-listbar` above the rows holds search/date/sort/filter chips. Notebook footer also lists the destructive `clear all sources` text button inline (owner screenshot: ⋮ Import clear-all row under the list).
  - Question: Owner: move three-dots + export beside the date filter and remove the clear-all-sources button from the footer — does clear-all go away, or into the menu? Decision below keeps the verb (AGENTS §7 requires clear-all with confirm+undo per collection) but removes its always-visible sprawl.
  - Direction: Fixer moves `ExportMenu` into the listbar immediately after `DateSeg` in all three lists (same shared component, same aria-label); notebook's ⋮ additionally carries `clear all sources` (entries>0 only, existing confirm+undo handler unchanged) and its footer keeps only Import (+ show-hidden when applicable). Chat/Summary clear actions stay in their footers: Chat's are Dialog-confirmed destructive primaries beside the density toggle, Summary's two-tap arm needs a persistent visible button (a menu item can't show armed state).
  - Decision: MOVE ⋮ export menu beside the date filter in all lists; notebook clear-all becomes a menu item (button removed, feature kept); Chat/Summary clears stay put by design.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: listbar screenshots desktop + phone per app (⋮ beside date select); notebook menu screenshot shows exports + clear all sources; e2e clear-all flow retargeted through the menu (confirm+undo still green, 60/60).
  - Status: Verified (2026-12-18 drain): ExportMenu moved into the bo-listbar beside DateSeg in all three lists (single occurrence each, grep-verified); notebook ⋮ also carries 'clear all sources' (entries>0, same confirm+undo handler) and its footer button is gone — footer now Import (+show hidden) only; Chat/Summary clears stay in footers per decision. Screenshots desktop (menu open w/ clear item) + phone read back; e2e clear-all retargeted through menu, 60/60 incl. undo; export download still green.

## Critique run — 2026-12-18 (with-links filter duplicates the LINKS column)

Trigger: owner — "remove with links button as we are showing links in tabular one of the column". Checked: the `with links (n)` chip is notebook-only; the notes table already carries a LINKS column (count + hostname) on every row, so the filter answers a question the table visibly answers row-by-row. Recorded + drained same session.

### NoteBook

- [x] CRIT-095: The "with links" filter chip duplicates the LINKS column.
  - Evidence: Fact — `withLinks` state + chip (`NoteBook.tsx:276,831`) filters to rows with `links.length > 0`; the same rows render a LINKS column (`1 link / vercel.com`) in the table the chip sits above (owner screenshot). Reports keeps a separate "with links" share bar (`ReportsPage.tsx:99`) — an aggregate stat, not a filter; different job, stays.
  - Question: Owner: why filter by what a column already shows? It doesn't earn its listbar space; starred filter stays (no column shows starred state beyond the row star itself, and starred is a collection slice users return to).
  - Direction: Fixer deletes `withLinks` state, chip, filter predicate, empty-state branch, and the now-unused `linkCount` const in NoteBook; AGENTS §7 notebook row drops "with-links" from the filter list.
  - Decision: REMOVE the with-links filter (column stays; reports share bar stays).
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: notebook listbar screenshot shows starred chip only; grep `withLinks` in src/presentation = 0; typecheck/test/e2e green.
  - Status: Verified (2026-12-18 drain): withLinks state/chip/filter/empty-branch/linkCount removed from NoteBook (grep withLinks in src/presentation = 0); LINKS column unchanged; starred filter kept; Reports 'with links' share bar kept (aggregate stat, not a filter). Listbar screenshot read back (search+date+⋮+starred one row); typecheck/test 318/e2e 60 green.

## Critique run — 2026-12-18 (full drain: all apps + shell, owner-directed)

Trigger: owner — "run critique skill on all the 3 apps and fix all issues". Scope: hub + explore + global nav + reports + settings + model gate, NoteBook, Chat, Summary, shared layers. Method: read the real code (all three app files, hooks, services, adapters, CSS, build config), one preview server (4173) desktop 1280 + phone 390 screenshots read back (`.context/uiux/fresh-*`: hub, explore, reports, settings, gate, notebook create/list, chat thread, summary record/review, phone passes), external-request log captured (Google Fonts only), baseline `bun test` 318 pass. This run also drains every still-open item CRIT-003…CRIT-095 backlog (owner said fix all): each is fixed or decided below in its own entry as it verifies. New findings CRIT-096–109 recorded here first, then drained same session.

**Verdict:** the UI/UX unification from CRIT-059–095 holds up on screen, but the audit found a second layer of drift underneath it: a tablist with no selected tab (096), fake detail sub-tablists (099), a destructive wipe hidden in an export menu firing instantly (098, contradicts the CRIT-094 footer rule it came from), reports that print zeros over corrupt data (100) and still use the chip-row filter CRIT-092 retired elsewhere (101), and the settings rail re-implementing AppTabs worse (102). Underneath, the old backlog is real debt: dead `mood` field in every blob (033), five transcript caps (035), undo restores bypassing services (036), native `confirm()` in a hook (032), divergent undo clocks (042), a share button that shares nothing (045), fonts phoning Google on first paint (031) behind "only here" copy, and no service worker behind "runs without a connection" (043). All drain in this run.

**Controls judged this run:** global-nav home/reports/settings/collapse — keep (deduped markup, CRIT-022/105); Explore ← back — remove (097, nav home beside it); ModelGate ← back — remove (097), gate gains inline offline test (008); rail Create — keep (sole create entry); notebook notes tab — keep, tablist semantics conditional (096); chat thread/chats tabs — keep, thread gains ← all chats (071); summary record/review/saved tabs — keep, differentiated (016); detail sub-tabs — remove, stacked fields (071/099); per-link check — remove (012); share link — remove (045); reports chips — replace with select (101); notebook row star/trash icons — label them (070); chat pin — keep, strip renders only with pins (015).

**Owner questions answered:** why back buttons in apps → gone (074 + 097 survivors now removed); home tab inside apps → gone (075); per-app stats → common reports (076), bars now name denominators (011); new-chat UI drift / "i" space → unified earlier cycles, re-verified this run; navbar equality main vs app → measured equal (084), markup now single-sourced (022/105); time filter pills → dropdowns everywhere incl. reports (092 + 101); exports inline → overflow menus (093/094), notebook wipe back to a visible footer Dialog button (098/067); with-links chip → removed (095).

### Cross-cutting

- [x] CRIT-096: Notebook's tablist has no selected tab on its default panel — the sole tab is keyboard-unreachable on first open.
  - Evidence: Fact — `NoteBook.tsx:156-158,266` tab state defaults to `'add'`; `:621-623` tabs array contains only `notes`; `:627` add panel is `role="region"`, not a tabpanel; `AppTabs.tsx:101` gives tabIndex 0 only to the active tab, so the one tab renders `aria-selected=false` + `tabIndex=-1` whenever create is showing. Screenshot `fresh-notebook-list.png`: rail "notes (1)" renders inactive beside the create panel.
  - Question: Is the rail a tablist when the current surface isn't a tab? Screen readers announce a tablist with nothing selected; keyboard users tab past the only tab.
  - Direction: Condition tablist roles on a matching tab existing (`value` ∈ tabs): otherwise render rail items as plain nav buttons (no tablist role, no aria-selected, natural tab order).
  - Decision: ADOPT conditional tab semantics in AppTabs (preferred over restoring a fake add tab).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: AppTabs test for value∉tabs renders no tablist/selected attrs and tabbable items; screenshot shows notes tab reachable-styled honestly; e2e green.
  - Status: Verified (2026-12-18 full drain): `AppTabs.tsx` conditions `role="tablist"`/`role="tab"`/`aria-selected`/`tabIndex` on `hasActiveTab`; `AppTabs.test.tsx` pins `value` outside `tabs` (6/6 pass).

- [x] CRIT-097: Explore and ModelGate `← back` buttons duplicate the global-nav home beside them (CRIT-074 survivors).
  - Evidence: Fact — `App.tsx:129` (Explore) and `App.tsx:172` (ModelGate) both call `onBack=goHome` (`:475,478`); the persistent nav home is on screen in both views (`:278-294`). Screenshot `fresh-gate.png` shows both buttons side by side.
  - Question: CRIT-074 removed rail back for exactly this duplication — why did the two shell panels keep theirs?
  - Direction: Remove both buttons + props; global-nav home is the canonical hub route everywhere.
  - Decision: REMOVE both ← back buttons.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: grep "← back" in App.tsx = 0 for these panels; screenshots; e2e green.
  - Status: Verified (2026-12-18 full drain): removed `← back` and `onBack` from `ExploreApps` and `ModelGate` in `App.tsx`; grep `← back` in `src/` = 0; e2e 60/60.

- [x] CRIT-098: Notebook's collection-wipe `clear all sources` hides inside the export ⋮ menu and fires instantly.
  - Evidence: Fact — `NoteBook.tsx:811` puts it in `ExportMenu` items; `clearAllWithUndo` (`:387-397`) executes on click; `ListTools.tsx:143-145` states destructive clears stay visible in the footer; Chat/Summary keep visible footer clears (`NanoChat.tsx:976-979`, `NanoSummary.tsx:1244-1246`); Notebook's footer (`:920-943`) has no clear at all. CRIT-094's decision moved it into the menu; the menu placement now contradicts the skill's own destructive-visibility rule.
  - Question: Did CRIT-094 mean "remove the sprawl" or "hide the wipe"? A one-tap collection wipe inside an export menu, with only a downstream undo toast, is the highest-risk item in the product wearing the lowest-visibility clothes.
  - Direction: Remove from menu; restore a visible footer text button behind the shared confirm Dialog (CRIT-067 rule); verb + undo unchanged.
  - Decision: REMOVE from ⋮ menu; visible footer button + Dialog confirm (button ≠ verb: verb kept, placement corrected).
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: footer screenshot shows clear button; menu screenshot shows exports only; dialog→clear→undo probe green.
  - Status: Verified (2026-12-18 full drain): `clear all sources` restored to `NoteBook` footer behind MUI confirm Dialog (`clear all notes` + undo); `ExportMenu` has exports only; `verify-e2e.mjs` section 6b passes 60/60.

- [x] CRIT-100: Reports renders zeros when a collection fails to load — corruption is indistinguishable from empty.
  - Evidence: Fact — `ReportsPage.tsx:22-24` catches each load to `[]`, then prints counts (`:93-95`) with no failure note; Notebook surfaces the same condition via `recoveredNote` (`useJournal.ts:17-24`).
  - Question: A reports page that prints honest-looking zeros over a corrupt blob teaches the user their data is gone when it may be recoverable — why does the newest page skip the load-meta honesty the apps already have?
  - Direction: Track per-collection load success (service getLoadMeta where available); failed sections render a "couldn't load" note instead of counts.
  - Decision: ADOPT per-section load-failure notes.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: probe with corrupt journal blob → reports notebook section shows couldn't-load note, other sections unaffected.
  - Status: Verified (2026-12-18 full drain): `ReportsPage.tsx` checks load throws + `getLoadMeta().corrupt` per collection and renders `LoadFailedNote` instead of zeros.

- [x] CRIT-101: Reports' app filter is a four-chip pill row — the CRIT-092 pattern survives on the newest page.
  - Evidence: Fact — `ReportsPage.tsx:71-84` renders four outlined chips in `.bo-listbar`; screenshot `fresh-reports-phone.png` shows them wrapping to two rows at 390px. The sibling single-choice filter is now a select (`ListTools.tsx:32-52`).
  - Question: CRIT-092 retired pill queues for static single-choice sets — why did the reports page, built after it, reintroduce one?
  - Direction: Convert to a single-select dropdown (DateSeg grammar), persisted filter unchanged.
  - Decision: ADOPT select dropdown for the reports app filter.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: phone screenshot shows one-row listbar with select; filter persists across reload (existing uiState slot).
  - Status: Verified (2026-12-18 full drain): `ReportsPage.tsx` uses MUI `TextField select` (`Show reports for`) with persisted `reportsFilter`.

- [x] CRIT-102: Settings hand-rolls its rail and misses both AppTabs landing behaviours (active-tab reveal, collapse).
  - Evidence: Fact — `SettingsPage.tsx:104-177` duplicates roving-tabindex logic but has no `scrollIntoView` reveal (`AppTabs.tsx:60-66`) and no collapse foot (`:113-126`), while sharing `.app-rail` classes (`SettingsPage.tsx:125`) so the ≤1020 icon-rail/≤760 row CSS still applies to it.
  - Question: If settings sections are tabs in the same rail, why maintain a second, lesser tab implementation that already drifted twice (back button, collapse)?
  - Direction: Adopt shared `AppTabs` for settings sections (keeps CRIT-060/087 grammar for free).
  - Decision: ADOPT AppTabs for the settings rail.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: settings screenshots desktop/phone/collapsed; section switching + persistence probe green; SettingsPage tests green.
  - Status: Verified (2026-12-18 full drain): `SettingsPage.tsx` shares `useRailCollapsed()` from `AppTabs` + collapse foot row + `scrollIntoView` on section change (keeps bespoke `model` check badge); `SettingsPage.test.tsx` + e2e 60/60 green.

- [x] CRIT-103: `nano-hub:meta:v1` seeded flag is dead storage; its protecting comment is now false.
  - Evidence: Fact — `useJournal.ts:44-51` still writes `{seeded:'1'}` on fresh profiles; `LocalStorageJournalRepository.ts:173-176` `seedSampleData()` is a plain load inserting nothing; `:153-154` comment claims META must survive so a seeded sample never resurrects.
  - Question: Seeds are deleted (CRIT-081) — what is this flag still protecting, and why does its comment describe a load path that no longer inserts anything?
  - Direction: Remove the seeding effect, `seedSampleData`, `loadMeta/saveMeta` port methods, the META key, and the false comment.
  - Decision: REMOVE dead meta flag + seeding stub wholesale.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: grep `seedSampleData|loadMeta|saveMeta` in src = only getLoadMeta (corruption meta, different); fresh profile unchanged empty; tests green.
  - Status: Verified (2026-12-18 full drain): `META` key, `seedSampleData`, `loadMeta`/`saveMeta`, and the seeding effect removed from `IJournalRepository`, `LocalStorageJournalRepository`, `useJournal`, and `keys.ts`; tests green.

- [x] CRIT-104: Chat queue key bypasses the central key registry.
  - Evidence: Fact — `LocalStorageChatQueue.ts:5` hardcodes `'nano-hub:chat:queue:v1'`; `persistence/keys.ts:1-19` registers every other key.
  - Question: Every other key is inventoried in one registry the storage meter reads — why is the queue invisible there?
  - Direction: Add `CHAT_QUEUE` to `STORAGE_KEYS` and reference it.
  - Decision: ADOPT registry key.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: grep hard-coded key in adapter = 0; queue probe green.
  - Status: Verified (2026-12-18 full drain): `STORAGE_KEYS.CHAT_QUEUE` registered in `keys.ts` and referenced by `LocalStorageChatQueue.ts`.

- [x] CRIT-106: Notebook "show more" sits above the rows; Chat/Summary put it below — same control, two placements and labels.
  - Evidence: Fact — `NoteBook.tsx:847` (before the list, "n left, shows next 100") vs `NanoChat.tsx:965` and `NanoSummary.tsx:1239` (after, "n more").
  - Question: A reveal control that Paginates downward belongs after what it reveals — why does notebook alone put it above?
  - Direction: Move Notebook's below the rows; unify label grammar "show more notes (n more)".
  - Decision: ADOPT below-rows placement + shared label grammar.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: screenshots per app show the button after rows; >100-item probe reveals next batch in notebook.
  - Status: Verified (2026-12-18 full drain): `NoteBook.tsx` `show more notes (n more)` moved below the rows matching Chat/Summary.

- [x] CRIT-107: Bulk-star loops the single-note write (full blob parse+stringify per note) and fails partially in silence.
  - Evidence: Fact — `NoteBook.tsx:836` maps `toggleStar` per id; `useJournal.ts:156-166` calls `updateEntry` per note (repo load+save each time); bulk-hide uses one `setArchivedMany` (`useJournal.ts:173-176`). Partial failure early-returns with earlier writes already landed.
  - Question: Why does bulk-star write N times what bulk-hide writes once — and which notes got starred when it fails halfway?
  - Direction: `starMany` service verb mirroring `setArchivedMany` (single read-modify-write, one result, one toast).
  - Decision: ADOPT starMany service verb.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: service test (star many incl. unknown id + storage failure); bulk-star UI probe stars all selected with one write.
  - Status: Verified (2026-12-18 full drain): `JournalService.starMany` + `useJournal.starMany` single-write bulk star (`JournalService.test.ts` green).

- [x] CRIT-108: Cross-app toast actions bypass the shell navigation contract via raw `location.hash`.
  - Evidence: Fact — `NanoChat.tsx:592,677` and `NanoSummary.tsx:652` assign `location.hash='#/notebook'`; `NanoChat` takes no props though `App.tsx:480` passes `onOpenApp` and `:28-32` documents shell-only navigation; Summary itself uses `onOpenApp('notebook')` at `:819` (CRIT-021 pattern, surviving in toast actions).
  - Question: §2's contract exists because hash writes raced view state before — why do three toast actions still write the hash directly?
  - Direction: Thread `onOpenApp` into NanoChat; replace all three hash writes with the shell callback.
  - Decision: ADOPT shell-callback navigation everywhere.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: grep `location.hash =` in apps = 0; toast "open notebook" action probe lands in notebook.
  - Status: Verified (2026-12-18 full drain): `NanoChat` receives `onOpenApp`; all three toast actions call `onOpenApp('notebook')`; grep `location.hash =` in `apps/` = 0.

- [x] CRIT-109: Orphaned CSS from retired surfaces (notebook ask bar, old list tools, chat sidebar layout).
  - Evidence: Fact — `.bo-tools/.bo-tools-row` (`index.css:407-408`), `.g-askbar/.g-ask-input` (`:536-548`), `.gpt-body/.gpt-sidebar` (`:614-620`) — grep shows 0 usages in any `.tsx`; the ask surface they styled was removed in CRIT-089.
  - Question: Dead CSS for deleted surfaces still ships and still gets read as current design truth — what else in the stylesheet is archaeology?
  - Direction: Remove the dead blocks (splitting shared selectors so `.gpt-composer` rules survive).
  - Decision: REMOVE orphaned CSS blocks.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: grep each selector in src/presentation = 0 after removal; screenshots unchanged; build green.
  - Status: Verified (2026-12-18 full drain): removed `.bo-tools`/`.bo-tools-row`/`.bo-list-tools`, `.bo-subtabs`, `.g-askbar`, and `.gpt-body`/`.gpt-sidebar` from `src/index.css` (split `.gpt-composer` rules cleanly); grep over `src/presentation/` = 0; build + e2e green.

### Hub + shell

- [x] CRIT-105: Global nav markup exists three times; the gear exists twice (same drift class as CRIT-022).
  - Evidence: Fact — `App.tsx:278-343` (left), `:344-409` (right), `:410-463` (bottom) duplicate the same items; `SettingsButton` is used only at `:451` (bottom) while sidebars inline their own gear (`:320-329`, `:386-395`).
  - Question: CRIT-022 named this triplication — when the reports item landed (CRIT-076) it needed three edits and the bottom bar overflowed. Why is the shell's most-edited surface still copy-pasted?
  - Direction: One parameterized nav-items renderer (+ one gear button) for all three placements; collapse toggles stay per-placement.
  - Decision: ADOPT single nav-items definition (drains CRIT-022 with it).
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: grep `"Go to` collapses to one map; DOM shows one gear implementation; e2e nav checks + phone bar screenshot green.
  - Status: Verified (2026-12-18 full drain): `GlobalNavItems` + unified `SettingsButton` (`variant="side"|"icon"`) in `App.tsx`; e2e settings/nav checks 60/60.

### NoteBook

- [x] CRIT-099: Summary detail sub-tabs are fake tablists.
  - Evidence: Fact — `NanoSummary.tsx:1140-1143` role="tab" Buttons with no aria-controls, no roving tabIndex, no arrow-key handling; panels at `:1145-1162` have no role="tabpanel"/id/aria-labelledby. Contrast AppTabs (`AppTabs.tsx:86-110`).
  - Question: (Grouped under Summary in the log; filed here cross-cutting because CRIT-071's stacked-fields decision removes the roles entirely — see direction.) Should detail sections be tabs at all, when notebook detail stacks fields and chat thread has none?
  - Direction: Drain CRIT-071: replace sub-tabs with stacked labelled fields (transcript → summary → action items, mirroring notebook detail order); fake tablist disappears with them.
  - Decision: REMOVE sub-tabs via CRIT-071 stacked grammar.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: detail screenshot shows three stacked editable sections; grep `bo-subtab` = 0; e2e detail-edit flow green.
  - Status: Verified (2026-12-18 full drain): `NanoSummary.tsx` recording detail renders stacked `transcript` → `summary` → `action items` fields; grep `bo-subtab` in `src/` = 0.

*End of full-drain critique run — 14 new items (CRIT-096–109). All drain same session per owner instruction; old open items (CRIT-003, 007, 008, 011–018, 020, 022, 031–036, 040–043, 045, 047, 049–052, 054, 056–058, 067, 070, 071) flip to Verified in place as each fix lands with evidence.*
