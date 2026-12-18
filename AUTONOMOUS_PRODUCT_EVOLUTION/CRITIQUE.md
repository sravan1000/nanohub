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

- [ ] CRIT-003: App files open with ~120 autonomous-round marker comments each; the archaeology now costs more than it explains.
  - Evidence: Fact — `grep -c "slice$"` = 119–120 per app file (`// FEAT-027 — slice`, `// GLOBAL-031 — prune5 bell`, …); NoteBook.tsx is 1,058 lines of which ~135 are these markers before the first import.
  - Question: These comments record that rounds happened, not why code exists. Does anyone still navigate by them, or do they just bury the real file for the next reader (human or agent)?
  - Direction: Delete the marker blocks (the backlog files are the historical record) and keep only comments that explain non-obvious behavior.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Marker count → 0; typecheck/tests/e2e unchanged; no behavior diff.
  - Status: Identified.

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

- [ ] CRIT-020: The obfuscator doubles the shipped JS (809 KB → 1.67 MB) for casual-copy deterrence.
  - Evidence: Fact — production build: `dist/assets/index-*.js` 809.08 kB minified (vite output), 1,670,882 bytes after `scripts/obfuscate.mjs` (`stringArrayThreshold: 0.75`); the script's own header admits browser code "can always be read via DevTools" and the repo is the real exposure.
  - Question: Why does every first visit download twice the bytes so a casual viewer can't easily read source — for a private-memory product whose threat model is the user's own device? What does the 2× cost buy?
  - Direction: Decide: drop the obfuscator (ship the 809 KB minified chunk) or keep it with the cost written down as accepted. Do not keep it by inertia.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Build both ways; byte sizes + first-paint probe recorded; decision in `vercel.json`/build docs either way.
  - Status: Identified.

- [x] CRIT-021: Summary handoffs navigate by `pushState` + synthetic `hashchange`, bypassing the §2 router contract.
  - Evidence: Fact — `sendToChat` (`NanoSummary.tsx:729`) and `openInNotebook` (`:761`) call `window.history.pushState(...); window.dispatchEvent(new HashChangeEvent('hashchange'))` instead of `App.tsx`'s atomic `setView` + `location.hash` (`goHome`/`openApp`, `App.tsx:176-191`). `goHome` itself uses `pushState` with no event — the two hacks are also inconsistent with each other.
  - Question: §2 exists because a stale-hash race made Explore look dead. How many more synthetic-event shortcuts before back-button/hash state desyncs again — and why does cross-app navigation not go through the shell that owns routing?
  - Direction: Route handoffs through `App.tsx` callbacks (pass an `onOpenApp`-style prop) so one code path owns `setView` + hash; delete both synthetic dispatches.
  - User impact: Medium. Priority: High.
  - Bucket: Actionable.
  - Validation: Probe: Summary save → Improve in Nano Chat → chat opens with handoff text, browser Back returns sensibly, hash and view agree; `grep pushState src/presentation/apps` empty.
  - Status: Verified. `AppViewProps` gained `onOpenApp` (shell `openApp`: atomic `setView` + hash) and both Summary handoffs (`sendToChat`, `openInNotebook`) now call it — `grep pushState|HashChangeEvent src/presentation/apps` empty (only the shell-owned `goHome` pushState remains in `App.tsx`, where `setView('home')` is applied synchronously first). Verified: suite 292/292 + typecheck + build; probe `.context/tmp/verify-crit021.mjs` PASS (Save to NoteBook → Improve in Nano Chat → `#/chat` with handoff text in composer → browser Back returns to Summary; screenshot `.context/critique-run2/39-handoff-chat.png` read back).

- [ ] CRIT-022: The global nav markup is triplicated (left sidebar, right sidebar, bottom bar) in `App.tsx`.
  - Evidence: Fact — `App.tsx:238-293` (left), `:294-349` (right, near-verbatim copy), `:350-393` (bottom, unconditionally mounted). Probe at desktop 1280 with pos-left: 8 "Go to …" buttons in DOM (sidebar 4 + bottom 4 hidden only by CSS `display:none`, `index.css:771-778`), 1 sidebar + 1 bottom nav present. `SettingsButton` exists only in the bottom copy (`App.tsx:381`) — the three copies have already drifted.
  - Question: GLOBAL-001 extracted a shared `AppShell` to kill triplicated appbar JSX, then the shell nav re-triplicated itself. When the next nav item/behavior lands, which copies get missed?
  - Direction: One nav-items definition rendered into the three placements (or render only the active placement + phone variant), so a nav change is one edit.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: DOM probe shows only the active placement's buttons (+ phone bottom bar per CSS media); `grep -c "Go to" src/presentation/App.tsx` collapses to one map; e2e nav checks pass.
  - Status: Identified.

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

- [ ] CRIT-031: Settings/help privacy copy claims nothing leaves the browser — but first paint phones Google for fonts, and link-check fetches saved URLs.
  - Evidence: Fact — `index.html` loads Fraunces from `fonts.googleapis.com`/`fonts.gstatic.com` (probe run logged 14 external requests to 3 unique Google URLs; zero other external origins); `AppHelp.tsx:52-55` claims "nothing leaves this browser, stored only in localStorage" / "never sent to a server"; `LinkHealthAdapter.check` performs `fetch(savedUrl, GET)` (`LinkHealthAdapter.ts:12`). Judgment: font CSS/woff2 requests disclose IP/UA/timing to Google on every first visit, contradicting "only here" (`App.tsx:70`) and the offline story (`AppHelp` "Runs without a connection").
  - Question: Is "private by design" compatible with a Google Fonts dependency? Would self-hosting the one font family (or system-serif fallback) cost anything but honesty?
  - Direction: Decide: self-host Fraunces (no external requests at rest) or qualify the copy everywhere it claims locality; disclose link-check network use at the point of the check.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Fresh-profile probe network log shows zero non-origin requests on hub paint (if self-hosted) or copy screenshots show qualified claims; offline reload still renders sensibly.
  - Status: Identified.

### NoteBook

- [ ] CRIT-032: Notebook destructive confirms still use native `confirm()` in the hook — the third confirm pattern in the product.
  - Evidence: Fact — `useJournal.handleClearAll` (`useJournal.ts:286`) and `handleDeleteMany` (`:365`) call global `confirm(...)`. Chat uses an MUI `Dialog` with focus return (`NanoChat.tsx:951-1025`); Summary uses two-tap arm (`NanoSummary.tsx:673-693`). §7's undo contract is shared, but the confirm moment is native-block / dialog / double-tap depending on app — and a browser-API call lives in `application/` where presentation concerns leak.
  - Question: Would a user who learned "clear all = tap again" in Summary or "confirm dialog" in Chat predict notebook's blocking native sheet? Why does the hook own a dialog at all?
  - Direction: One confirm pattern (dialog with Escape/focus-return, or two-tap arm) across all three apps, owned by presentation; hook exposes the verb, UI owns the confirm.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe exercises notebook clear-all + bulk-delete confirms through the shared pattern (keyboard + pointer); `grep -n "confirm(" src/application` empty.
  - Status: Identified.

- [ ] CRIT-033: `mood` (required) and `collection` fields are carried in every note but set by no UI.
  - Evidence: Fact — `JournalEntry.mood: Mood` + `collection?` (`JournalEntry.ts:11-12`); `grep mood|collection src/presentation` returns nothing — no surface reads or writes them; they survive via seed values ("thoughtful"/"excited", `seed.ts`), import passthrough, and `filterEntries` searching `e.mood` (`JournalService.ts:44`). §4 records mood chips were removed from the UI.
  - Question: A required enum nobody can set is schema debt in every blob/export forever. Is mood a future feature being kept warm, or a leftover nobody deleted because deletion feels risky?
  - Direction: Decide: remove both fields (with load-time tolerance for old blobs) or give `collection` its long-promised surface; stop searching an unsettable field either way.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Decision recorded; if removed, old-blob probe still loads notes and exports no longer carry dead fields.
  - Status: Identified.

### Chat

- [ ] CRIT-034: Chat and notebook-ask use different notebook windows — older relevant notes answer in one app and vanish in the other.
  - Evidence: Fact — `ChatService.buildContext` sends only the 8 most recent notes (`CONTEXT_NOTE_WINDOW = 8`, `ChatService.ts:10,362` `notebook.slice(-8)`), with per-note mid-word truncation under a 4,000-char budget (`:364-370`); `NanoAdapter.askMemory` instead relevance-ranks and sends the top 10 (`seedContextRank`, `NanoAdapter.ts:143-155`). The omission is noted only inside the prompt (`CONTEXT SCOPE`, `:372-377`), never shown to the user (contrast CRIT-013's visible ⚠ line for messages).
  - Question: "What did I save about X?" answered from notebook-ask but "not in your notebook" in chat — for the same X — is indistinguishable from data loss. Should both apps share one windowing policy, and should truncation be user-visible?
  - Direction: Unify context selection (relevance-ranked, shared budget) across chat + notebook asks; surface "showing N of M notes" in chat like the message-window warning.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe seeds 20 notes with the relevant one oldest → chat answer cites it; scope line visible with >8 notes.
  - Status: Identified.

### Summary

- [ ] CRIT-035: The same transcript has five different length caps depending on surface — tab-switching silently truncates.
  - Evidence: Fact — review textarea slices edits to 20,000 chars (`NanoSummary.tsx:940`); record textarea is uncapped (`:915`); Translate reads 4,000 (`:524`); Extract reads 8,000 (`:740`); live preview reads 3,000 (`:800`); `SummaryService.resolve` caps at 12,000 head+tail (`SummaryService.ts:131`). A 25k paste typed in record survives until the first keystroke in review, then loses 5k characters with no notice.
  - Question: Which cap is the product's actual limit, and why does each surface invent its own? Silent truncation in a notes-keeping app is a data-integrity issue, not a perf tweak.
  - Direction: One named transcript cap (constant at the service boundary) applied + announced at every entry point; over-cap input shows "trimmed to N" instead of vanishing.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe pastes >cap text in record → review: visible trim notice, same surviving length everywhere; caps greppable to one constant.
  - Status: Identified.

- [ ] CRIT-036: Undo restores bypass the service layer — presentation/hooks call repositories directly, against §7's verb layering.
  - Evidence: Fact — `NanoSummary.undoDeleteRecording`/`undoClearAllRecordings` call `getContainer().summaryRecordingRepo.loadRecordings()/saveRecordings()` directly (`NanoSummary.tsx:662-670`, `:699-708`) despite the file's own comment claiming service-only writes (`:545-546`); `useJournal` restore/import/clear paths call `journalRepo` at 6+ sites (`useJournal.ts:201-345`). Chat undo correctly funnels through `ChatService.saveSessions` (`useChat.ts:502,589`).
  - Question: §7: "Presentation never calls a repository directly; undo restores go through a service save path." Two of three apps break it exactly on the undo paths — so what does the service layer guarantee on restore?
  - Direction: Add service-level restore verbs (summary recording restore/merge, journal restore/merge) and route all undo paths through them; grep-gate `Repo.` in presentation/hooks.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe delete→undo in Summary + NoteBook still passes through UI; `grep -n "Repo\\." src/presentation/apps src/application/hooks` shows only container-injected service reads (or none).
  - Status: Identified.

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

- [ ] CRIT-038: Detail views move focus to a heading styled `outline: none` — keyboard users land nowhere visible.
  - Evidence: Fact — notebook detail `h2` carries inline `style={{ outline: 'none' }}` (`NoteBook.tsx:776`) and receives programmatic focus on open (`:540-542`); probe computed `outlineStyle: none` on the focused heading, defeating the global `:focus-visible` rule (`index.css`). Summary's saved panel heading repeats the pattern (`NanoSummary.tsx:1044`, `tabIndex={-1}` + outline none).
  - Question: Focus management was carefully built (return-to-opener, Escape handling) — then the landing spot itself is invisible. Who was the `outline: none` for?
  - Direction: Give programmatic-focus headings a visible focus treatment (e.g. accent underline/offset via the global focus-visible style) instead of suppressing it.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Keyboard probe: open note detail → visible focus indicator on heading; screenshot + computed style assert non-none outline (or equivalent treatment).
  - Status: Identified.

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

- [ ] CRIT-040: Preferences persist arbitrarily — `use notebook` and summary `template` reset every visit while `lang`/`density` stick.
  - Evidence: Fact (probe) — `use notebook` toggle: initial `true` → click `false` → leave/return `true` (`useChat.ts:35` `useState(true)`, no save anywhere). Summary `template` initializes `'free'` with no load (`NanoSummary.tsx:160`) while `lang` loads/saves via `summarySettingsRepo`. Chat `density` persists via `chatPrefs`; theme/nav/model persist. No principle distinguishes the sticky set from the forgetful set.
  - Question: Which preferences does the product intend to remember? A privacy-relevant toggle ("use notebook" context on/off) silently reverting to on is worse than a cosmetic reset.
  - Direction: One prefs pass: persist `withNotebook` + `template` through their existing ports (or explicitly document them session-only in §7/AGENTS).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe toggles both, remounts, values retained (or docs record the session-only decision and copy says so).
  - Status: Identified.

- [ ] CRIT-041: Summary template chips overwrite the user's typed recording title without asking.
  - Evidence: Fact (probe) — typed title "My real meeting title", clicked `standup` chip, title became "Team standup". Code: chips call `setNotesTitle('Team standup')` unconditionally (`NanoSummary.tsx:895-897`).
  - Question: A formatting preset silently replacing user-typed text is data loss by button. Should a template ever write into a field the user owns?
  - Direction: Template sets only `template` state (+ fills title only when the title field is empty/untouched, visibly).
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe: type title → click each template → title preserved; empty title still gets the template suggestion.
  - Status: Identified.

- [ ] CRIT-042: Undo exists twice per delete (toast + inline bar) on divergent clocks — 6s, 5s, or forever depending on app/surface.
  - Evidence: Fact — toast `deleted` duration is 6,000 ms (`toastStore.ts` TOAST_DURATIONS); notebook inline undo bar dismisses at 5,000 ms (`NoteBook.tsx:338,385,401`) while its toast Undo lives on; chat `deletedSnapshot`/`clearedChatsSnapshot` have no expiry timer at all (`useChat.ts:180,554` — inline undo lines in `NanoChat.tsx:917-922` persist until replaced); summary `deletedRecording`/`clearedRecordings` likewise never expire (`NanoSummary.tsx:1212-1221`).
  - Question: Is the undo window 5 seconds, 6 seconds, or the whole session? Right now the honest answer is "all three, sometimes simultaneously, in two places."
  - Direction: One undo surface (toast) + one window (single constant) across apps; retire inline duplicate bars or make them the same timer/snapshot.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe per app: delete → exactly one Undo affordance, expires at the same marked duration, keyboard-reachable while visible.
  - Status: Identified.

- [ ] CRIT-043: "Runs without a connection" without a service worker — offline reload cannot load the app at all.
  - Evidence: Fact — `grep serviceWorker|manifest src/ index.html vite.config.ts` returns nothing; `public/` holds only `favicon.svg` + `icons.svg`; no PWA plugin in `package.json`. `AppHelp.tsx:55` claims "Runs without a connection"; hub copy: "only here" (`App.tsx:70`). The SPA is Vercel-served; with no SW cache, a reload offline = browser error page, and the Google Fonts dependency (CRIT-031) fails too.
  - Question: The offline claim is load-bearing for the privacy story ("yours, on this device"). Is it meant as "works while this tab is open" — and if so, why does the copy not say that?
  - Direction: Decide: add a minimal service worker (cache shell + assets; respect the obfuscated build) or qualify copy to session-true wording everywhere.
  - User impact: High. Priority: Medium.
  - Bucket: Owner decision.
  - Validation: Probe: load app, go offline (throttle/block origin), reload → app boots from cache with data intact (or copy screenshots show qualified claims and decision recorded).
  - Status: Identified.

- [x] CRIT-044: Recordings are the only collection with no export — listens can't leave the browser (or survive a browser switch).
  - Evidence: Fact — `grep downloadText|handleExport|exportAll src/presentation/apps/NanoSummary.tsx` empty; notebook exports JSON/MD/starred/matches (`NoteBook.tsx:975-978`), chat exports per-chat MD + all-chats JSON (`NanoChat.tsx:881,908`). §7 table's Summary "Read" row lists list/detail/stats but no export — the egress verb is missing for exactly the collection containing irreplaceable meeting audio-transcripts.
  - Question: Notes and chats can be rescued to files; the meeting you just recorded cannot. Is that a deliberate boundary or an unfinished verb?
  - Direction: Add recording export (per-recording MD/JSON + all-recordings, matching sibling shapes) behind the existing share port.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe exports one + all recordings, files contain transcript/summary/action items; round-trip shape matches notebook JSON conventions.
  - Status: Verified. Per-recording Export (list row + detail actions; Markdown via pure `recordingMarkdown` — title/date/summary/action-items/transcript, empty sections omitted) and Export all (JSON array, notebook-shape) in the saved list footer, both via `chatShare.downloadText` with toasts; AGENTS §7 + CLAUDE.md updated in the same commit. Verified: helper tests + full suite 300/300 + typecheck + build; probe `.context/tmp/verify-crit044.mjs` PASS (UI-saved recording → row Export blob contains transcript + `## Transcript`, Export all JSON parses with count ≥1). QA note: two probe false-starts (selector matched the row title button; save-from-review stays on Review) — final probe drives saved list → row Export → Export all.

- [ ] CRIT-045: Summary "Share link" copies a bare base64 token that the app itself can never open — write-only feature theater.
  - Evidence: Fact — `handleShareLink` encodes `transcript.slice(0,2000)` to base64, saves it via `summarySettingsRepo.saveShare` and copies the raw token (`NanoSummary.tsx:767-785`); the port exposes `saveShare` only — no `loadShare`, no decode path, no URL is constructed (`ISummarySettingsRepository.ts`, `LocalStorageSummarySettings.ts:30-36`). The stored token (`nano-hub:summary:share`) is never read anywhere.
  - Question: A "link" that isn't a link, to a page that doesn't exist, storing data nothing reads — what user job does this complete? (And the silent 2,000-char slice truncates long transcripts.)
  - Direction: Decide: build the real path (URL-hash token the app decodes on load) or remove the button + storage write.
  - User impact: Low. Priority: Low.
  - Bucket: Owner decision.
  - Validation: Either probe: copy token → open fresh profile with it → transcript restored; or button/storage gone and transcript cap honesty preserved elsewhere.
  - Status: Identified.

- [x] CRIT-046: Import accepts arbitrary link schemes and arbitrary entry fields — the only href guard is React's runtime block.
  - Evidence: Fact (probe) — a stored entry with `links: ['javascript:alert(1)']` renders in detail as an `<a>` whose href React rewrites to `javascript:throw new Error('React has blocked…')` (probe `DETAIL_HREFS`); the app performed no scheme check. Code: `JournalService.selectImportCandidates` keeps any string link (`JournalService.ts:147-151`) and spreads the raw imported object into the entry (`:159` `...(raw as object)`), persisting unvalidated extra fields. Typed-entry paths are safe (`allUrlsInText` only extracts http/www/bare-domain), but the import boundary is not.
  - Question: Defense-in-depth by framework accident — if a future renderer (export MD, share token, handoff) emits these URLs elsewhere, what stops `data:`/`vbscript:`/`file:` links from becoming actions? Why does import trust raw objects at all?
  - Direction: Allowlist schemes at import (http/https only, normalized like `allUrlsInText`) and construct entries field-by-field instead of spreading raw input.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe imports crafted JSON (javascript:/data: links, extra fields, forged history) → only https links survive, unknown fields dropped, normal backup re-import still round-trips.
  - Status: Verified.

- [ ] CRIT-047: Open tabs never learn about each other's data — lists stay stale until reload (and duplicate-checks read stale state).
  - Evidence: Fact (probe) — two pages on notebook: create note in page A; page B's list still doesn't show it without reload (`CROSS_TAB_B_SEES_WITHOUT_RELOAD false`). Code: hooks load once at mount and mutate local state; no `storage`-event refresh for journal/chat/recordings (handoff is the lone cross-tab listener, `LocalStorageChatPrefs.onHandoff`). `useJournal.handleSave` duplicate-guards against the mount-time `entries` snapshot (`useJournal.ts:100-111`).
  - Question: Two tabs = two divergent notebooks until someone reloads. Writes themselves re-read storage in the repo (so merges mostly survive), but every list, count, and dup-check in the other tab is fiction. Acceptable for a single-user local app?
  - Direction: Refresh collections on `storage` events for the three data keys (re-load via service, preserve drafts/detail state), or document single-tab expectation in help copy.
  - User impact: Medium. Priority: Low.
  - Bucket: Actionable.
  - Validation: Two-page probe: create in A → B list updates without reload (draft text in B preserved); delete in A → B detail heals gracefully.
  - Status: Identified.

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

- [ ] CRIT-049: The model probe doesn't probe the real path — offline probe cannot fail; Gemini probe bypasses the session shape chat actually uses.
  - Evidence: Fact — `NanoAdapter.probeModel('offline-basics')` runs `keywordSearch` over two fixed samples and passes deterministically (`NanoAdapter.ts:227-237`); `probeModel('gemini-nano')` creates a bare `LanguageModel.create({})` session and checks a non-empty reply (`:250-256`), while real calls go through `createSession()` (systemPrompt + expectedInputs/Outputs, `:70-78`) and streaming `promptStreaming` (`:94-98`). A device can pass the probe and still fail every real prompt (or vice versa).
  - Question: "Test-before-select" is the gate's whole legitimacy (CRIT-008 questioned its friction, not its fidelity). What does a passing test actually prove today?
  - Direction: Probe through `createSession().prompt(...)` (same path as `prompt()`), and label the offline self-check honestly in its detail string.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with a stub that answers bare-create but throws on systemPrompt session → gemini test fails honestly; offline detail copy reviewed.
  - Status: Identified.

### NoteBook

- [ ] CRIT-050: `useJournal`'s `title` state is dead — the add tab has no title field, yet the hook carries, clears, and dup-checks around one.
  - Evidence: Fact — `NoteBook` add tab renders only the unified textarea (`:701-712`); `useJournal.title/setTitle` (`useJournal.ts:18`) is written only by Clear (`NoteBook.tsx:753` `j.setTitle('')`) and read in `handleSave` (`title.trim() || autoTitle`, `:116`) where it's always `''`. Detail editing uses separate `draftTitle` state.
  - Question: Dead state that looks load-bearing (every reader must check whether a title field exists somewhere) — is there a planned title input, or is this vestigial?
  - Direction: Remove `title/setTitle` from the hook (auto-title is the documented §4 behavior) or restore the field deliberately.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Grep shows no `j.title` consumers; save/clear flows probe green.
  - Status: Identified.

### Chat

- [ ] CRIT-051: Chat voice input is fire-and-forget: no stop, hard-coded `en-US`, double-click crashes the recognizer, and interim text replaces the typed draft.
  - Evidence: Fact — `BrowserSpeech.startListening` constructs a recognizer, sets `lang='en-US'` (ignoring the app's language choice), wires `onresult` to `e.results[0][0].transcript`, calls `start()`, and returns no handle — nothing can stop it (`BrowserSpeech.ts:11-16`); a second click calls `start()` on a fresh recognizer while the first still runs, with no try/catch in the click handler (`NanoChat.tsx:665`). The callback is `c.setInput(t)` — each interim result wholesale replaces the composer text, destroying typed text.
  - Question: Summary got a full recognizer lifecycle (restart, silence-stop, flush-on-stop); chat got a 6-line one-shot. Why do two mic buttons in one product have opposite engineering?
  - Direction: Reuse the `useSpeechRecognizer` lifecycle (or a shared hook) for chat voice: append-not-replace, visible listening/stop state, lang from prefs, double-click safe.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Probe with fake SR: dictation appends to existing draft, second click stops (no throw), lang follows selection.
  - Status: Identified.
  - Seen again 2026-12-18: append-not-replace, tap-to-stop, double-start safety, and onEnd state reset shipped under chat UX-030 (BrowserSpeech lifecycle tests). Remaining: `lang='en-US'` still hardcoded — chat has no language pref to follow; needs a prefs decision before that clause can verify.

- [ ] CRIT-052: Every model call pays full session setup — `prompt()` creates+destroys a Nano session per message, `askMemory` re-checks availability first, `summarize()` builds a Summarizer per call.
  - Evidence: Fact — `NanoAdapter.prompt` calls `createSession()` then `session.destroy()` in `finally` on every invocation (`NanoAdapter.ts:87-121`); `summarize` creates a new `Summarizer` per call (`:125-138`); `askMemory` awaits `checkStatus()` (availability round-trip) before prompting (`:169`). Summary's live preview multiplies this every 8s while listening (CRIT-017's cost, now with session-setup overhead itemized).
  - Question: Is per-call session churn measured anywhere, or inherited from sample-code shape? On low-end devices session creation is the expensive part — what does a chat send actually cost end-to-end?
  - Direction: Measure first (probe timings: checkStatus vs create vs prompt), then cache a session per adapter (invalidated on model switch/destroy errors) if the numbers justify it.
  - User impact: Medium. Priority: Low.
  - Bucket: Actionable.
  - Validation: Timing probe logged; if cached, stub counts `create` calls per send (expect ≤1), e2e + NanoAdapter tests green.
  - Status: Identified.

### Summary

- [ ] CRIT-053: Deleting the open chat drops keyboard focus to `<body>` — the fallback selector targets an element that never renders.
  - Evidence: Fact (probe) — after deleting a chat via the confirm dialog, code falls back to `document.querySelector('.gpt-new')?.focus()` (`NanoChat.tsx:1002`); `.gpt-new` exists nowhere in rendered DOM (probe: `exists=false`; the Create button renders as `.bo-create-btn`, `CreateButton.tsx:26`). The only occurrence of `gpt-new` in `src/` is this query.
  - Question: Focus-return was carefully engineered for this dialog (trigger refs, `isConnected` checks) — then the last-resort target is a ghost class from a previous design. How many other querySelector fallbacks point at retired markup?
  - Direction: Point the fallback at the real Create button (`.bo-create-btn`) or the chats heading; audit other string selectors (`grep querySelector src/presentation`) against rendered classes.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Keyboard probe: delete open chat → focus lands on Create/chats heading (assert `document.activeElement`); selector audit clean.
  - Status: Identified.

### Performance

- [ ] CRIT-054: The design palette lives in four places and the copies have already drifted.
  - Evidence: Fact — tokens are defined in `:root` (`index.css:10-45`), duplicated for `[data-theme="dark"]` (`:47-73`), duplicated again in the `prefers-color-scheme` fallback (`:75-98`), and re-declared as hexes in `appTheme.ts` (light ink3 `#73716a` vs CSS `--text-3 #6e6c63`; dark ink3 `#9b998f` vs `#a19f94`; dark borderStrong `#4a4941` vs `#4c4b43`; light warning `#92400e` vs `--warn-text #7a5a12`), plus meta hexes in `ThemeProvider.tsx:68`. §3 says "keep in sync" — manually, forever.
  - Question: MUI components and class-based surfaces already render different "same" colors per theme. Is a single source (CSS custom properties read by the theme factory, or generated tokens) worth more than eternal vigilance?
  - Direction: Generate/derive `appTheme` palette from the CSS tokens (or vice versa) so one edit moves every surface; add a drift grep to pre-push.
  - User impact: Low. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Token diff script shows zero drift; light/dark screenshots unchanged except where drift was wrong.
  - Status: Identified.

### Accessibility & trust

- [x] CRIT-055: Light-theme muted text fails WCAG AA — `--text-3` on `--bg` is 4.29:1, MUI `ink3` is 3.98:1.
  - Evidence: Fact (computed from `index.css:18,9` + `appTheme.ts:20` hexes) — `#6e6c63` on `#e9e8e1` = 4.29:1; `#73716a` on `#e9e8e1` = 3.98:1; both below the 4.5:1 AA threshold for small text. `--text-3`/`ink3` paints the ubiquitous `muted tiny` secondary labels (timestamps, hints, counts) across every app in light mode. Dark pair passes (6.82:1); `--text-2` passes (7.45:1).
  - Question: Was 4.29:1 chosen, or inherited from a palette picked by eye? The failing combination is specifically light-mode small text — the default first impression.
  - Direction: Darken light `--text-3`/ink3 one step (target ≥4.5:1 on `--bg` and surface), re-check `--warn-text` companions at the same time.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: Ratio script over all text/background token pairs ≥4.5:1 for normal text; light screenshots read back.
  - Status: Verified.

- [ ] CRIT-056: `CLAUDE.md` (the mirror agents trust) describes files/routes that no longer exist.
  - Evidence: Fact — `CLAUDE.md:16` documents the router as "`#/day1` notebook" (legacy alias still resolves, but it's no longer the route); `:24` places Day 1 at `apps/Day1Journal` (actual: `apps/NoteBook.tsx`); `:4` still says "One new app per day (Day 1 live)" for a three-app product. §3/AGENTS header requires both files updated together — the mirror has drifted while claiming sync.
  - Question: Agents (and future maintainers) navigate by CLAUDE.md first. How many decisions get made against its stale map before someone re-reads AGENTS.md?
  - Direction: Refresh CLAUDE.md's entry/structure/product lines to the current routes/files/tabs; fold a docs-drift grep into the pre-push checklist.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Every path/route named in CLAUDE.md exists (script-checkable); AGENTS↔CLAUDE diff reviewed in the same commit.
  - Status: Identified.

---
*Seen again 2026-12-18 (pass 2): CRIT-011 — summary stats bar still `words/10` (see CRIT-024 for the Verified-drift angle). CRIT-017 — live preview still re-resolves every 8s (`NanoSummary.tsx:797-803`). No new findings on storage keys themselves: rechecked live inventory this run — 9 keys after CRUD exercise (journal, chat sessions+backup, recordings, summary draft, meta, model, lang, theme); `nano-hub:chat:queue:v1` + tabrail keys absent until used (CRIT-023 covers the orphans).*

*End of pass 2 (2026-12-18) — 18 new items (CRIT-039–CRIT-056): 15 Actionable, 3 Owner decision. Next critique run continues at CRIT-057.*

---

## Critique run — 2026-12-18 (product-evolution drain pass)

Scope: re-verified every drained item against live code before fixing (CRIT-004/006/019/023/026/028/030/046/048/051/055, notebook PROD-033, summary UX-034/PROD-035, chat UX-030/PROD-035); fresh eyes on the touched seams (error copy, voice lifecycle, save guards, cross-tab sync, storage meter). Server: final verification preview (see GLOBAL_PROGRESS); viewports desktop 1280 + phone 390 via browser probe.

Verdict: the drained items were all still real — nothing checked here was stale except chat UX-030's emoji/`alert()` clauses (already fixed in an earlier round; backlog text lagged code). The storage story is now honest (meter + capped backup + plain quota copy). Two new doubts surfaced: error-copy fixes found by grep keep missing variant phrasings, and the new cross-tab sync pattern already exists in two copies.

- [ ] CRIT-057: Error-copy audits by grep keep missing variant phrasings — raw error text survives in shapes the last audit didn't search.
  - Evidence: Fact — CRIT-048 was grep-derived (`${res.error}` / `Error: ${...}` patterns); `Could not clear: ${cleared.error ?? ...}` in `useJournal.handleClearAll` (different verb form, no `Couldn't` prefix) survived it and was only caught while fixing PROD-033 in the same function. Any future `` `Could not X: ${e}` `` / template without the searched tokens reintroduces DOMException text on a user face.
  - Question: Is per-site wrapping through `userFacingError` enforceable, or does every new error site need a human grep with imagination? Should services return already-plain errors so presentation cannot interpolate raw text at all?
  - Direction: Pin it mechanically — a source test that fails when `hooks/` or `apps/` interpolate a raw `error`/`e.message` outside `userFacingError(...)`, or move mapping to the service boundary. Keep the allowlist tiny and explicit.
  - User impact: Medium. Priority: Medium.
  - Bucket: Actionable.
  - Validation: New test fails on a deliberately planted raw interpolation; audit grep over `src/application/hooks` + `src/presentation/apps` returns only mapped sites.
  - Status: Identified.

- [ ] CRIT-058: The cross-tab `storage` sync pattern now exists in two hand-written copies (App shell, ThemeProvider).
  - Evidence: Fact — CRIT-030 fix added a `storage` listener in `App.tsx` (re-reads model + nav via ports) and a second one in `ThemeProvider.tsx` (re-reads theme). Both ignore the event key deliberately (keys stay in adapters) and rely on unchanged-value bailouts. A third synced pref (e.g. chat density, summary lang) would be a third copy with its own bailout assumptions.
  - Question: Two copies is a pattern begging for a helper — or is per-surface wiring clearer than a shared `useStorageSync(readers)` abstraction for exactly three prefs?
  - Direction: Decide: extract a tiny shared hook in `application/` (takes reader thunks, no keys) or document "one listener per surface, re-read via ports" as the convention in AGENTS §3.
  - User impact: Low. Priority: Low.
  - Bucket: Actionable.
  - Validation: Either grep shows one sync helper used by both surfaces, or AGENTS/code comments state the per-surface convention; suite green either way.
  - Status: Identified.

*Seen again 2026-12-18 (drain pass): CRIT-051 — append/stop/double-start fixed under chat UX-030; `lang='en-US'` remains (no chat lang pref exists). CRIT-004/006/019/023/026/028/030/046/048/055 verified this pass — see GLOBAL_PROGRESS.*

*End of drain-pass critique (2026-12-18) — 2 new items (CRIT-057–058), both Actionable. Next critique run continues at CRIT-059.*
