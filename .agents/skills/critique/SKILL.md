---
name: critique
description: Use when asked to critique, audit, or question nano hub and all of its apps (hub, NoteBook, Chat, Summary, Export, settings, reports) from a product and quality-review angle — bad choices, bad UI/UX, navigation chrome (back/home/help/gear/tab controls), common-vs-per-app surfaces, storage, performance, correctness — and record every finding, question, and doubt in AUTONOMOUS_PRODUCT_EVOLUTION/CRITIQUE.md for the product-evolution agent to work through, each with a Decision (adopt/remove/rename/keep). Trigger phrases include "run critique", "critique all apps", "question our choices", "quality review", "product critique", "why do we need this button/tab", "should this be one common surface", "should be a dropdown", "remove this button", "put it in a 3-dot menu", "check all apps".
---

# Critique — Product + Quality Review (all apps)

## What this skill is

An **adversarial review pass over the whole product**. Its job is to question
everything — product choices, UX, storage, performance, code quality —
**evidence it from the real code and the running app**, and write every finding
down as an unchecked backlog item the `product-evolution` agent can later drain.

This skill **never implements fixes**. It never edits app code, never checks a
box, never marks anything verified. Review and record only. (Fixing is
`product-evolution`'s loop; this skill feeds it.)

Core principle: **questioning a current choice is the deliverable** — including
choices codified in `AGENTS.md`/`CLAUDE.md`. Product-evolution filters ideas
*against* those rules; critique is where a rule itself gets challenged. Flag
such items `Bucket: Owner decision` instead of silently writing around them.

**Decide, don't just ask.** Every item carries a `Decision:` line — the
critique's own verdict (adopt / remove / rename / keep, with the preferred
option named), not only an open question for someone else. Owner questions
("why do we need X?", "why can't Y be one common surface?") are first-class
inputs: each becomes a numbered item answered with a decision, the evidence
for it, and a drainable direction the fixing agent can execute without
re-deciding. A run that ends with questions nobody answered has not finished.

**Decode owner shorthand — don't make them repeat themselves.** The
owner's terse UI complaints are critique triggers with implied scope:
"why do we have X" → a lens-0 verdict on X (keep/remove/rename);
"X should be a dropdown / in a 3-dot menu" → apply to *every* usage of
the shared component behind X (grep callers, fix once, name the count);
"remove the X button" → check the verb contract first (below), don't
blindly delete a CRUD verb; "check all apps" → sibling surfaces are in
scope even if only one was screenshotted. Owner screenshots are
evidence: reproduce that exact state/viewport before judging.

## Scope — every app, plus the shell they sit in

Review all of it, every run:

- **Hub + shell** — `src/presentation/App.tsx` (home, explore, global nav,
  model gate), `SettingsPage.tsx`, `ReportsPage.tsx` (common reports),
  theme/nav/model preferences.
- **NoteBook** — `src/presentation/apps/NoteBook.tsx` (notes tab; add
  surface via rail Create; asking lives in Chat)
- **Chat** — `src/presentation/apps/NanoChat.tsx` (`thread/chats`)
- **Summary** — `src/presentation/apps/NanoSummary.tsx`
  (`record/review/saved`)
- **Export** — `src/presentation/apps/NanoExport.tsx`
  (`board` kanban + wizard via rail Create)
- **Shared layers** — `domain/` services/entities, `application/` hooks +
  container, `infrastructure/adapters/` (every localStorage key, every
  browser-API adapter), `index.css` design system, build/deploy shape.
- **Chrome & navigation** — every persistent control, inventoried one by
  one: global-nav items, app-rail title/Create/foot (back, help), per-app
  tabs, gear, collapse. Controls are where duplication and homonyms breed
  (two buttons doing one job under different names; one label meaning two
  jobs). If the owner fences a surface out of scope (e.g. "don't touch the
  main nav"), still review its coupling to in-scope surfaces and record
  the fence + coupling in the run — never silently skip the controls.

Cross-cutting findings go under **Cross-cutting** in the critique log, not
forced into a sub-app.

## How to run a critique

### 1. Ground rules first

- Read `AGENTS.md` and `CLAUDE.md` (the rules you are questioning live there).
- Read `AUTONOMOUS_PRODUCT_EVOLUTION/CRITIQUE.md` if it exists — continue its
  `CRIT-###` numbering, and do not re-raise an item that is already there
  (append `Seen again YYYY-MM-DD` to it instead of duplicating).
- Skim `AUTONOMOUS_PRODUCT_EVOLUTION/MASTER_INDEX.md` and `GLOBAL_DISCOVERY.md`
  so critique items complement, not duplicate, the product-evolution backlog.
  If a finding already exists there, reference its ID in the critique entry
  rather than restating it.

### 2. Read the real code — every app, every layer

Per sub-app: the `apps/*.tsx` file, the hooks/services it calls, its storage
adapter(s), and its tests. Look specifically for:

- Whole-collection single-key `localStorage` blobs (parse/stringify rescaling,
  quota failure modes, backup-key growth), orphaned keys, dead adapters/ports
  still wired in `container.ts`, migrations that assume old shapes.
- Render throws with no error boundary; swallowed errors (`catch {}`) on
  write paths; optimistic UI that can diverge from storage.
- Bundle shape (one chunk? knowable from `dist/`), list rendering without
  bounds at realistic data sizes, animation on every row/render, storage
  reads on hot paths.
- Dead code and comment archaeology (per-round marker comments, unreachable
  branches, unused exports that look load-bearing).
- Test coverage asymmetry — which user-visible behaviors have *no* automated
  probe (presentation components are usually the gap).

### 3. Run the app and judge it as a user

- Start **one** dev/preview server (`--strictPort`, one fixed port for the
  whole run). Never per-screenshot servers.
- Screenshot desktop (~1280) and phone (~390) for: hub, explore, settings
  (both sections), and every tab of every app. Read the PNGs back.
- Exercise the core job of each app through the real UI (create → find →
  edit → delete → undo; first-run gated state with no model selected).
- Inventory the chrome from the screenshots: list every persistent
  control visible in every state (nav, rail, foot, tabs, bottom bar) with
  its label and what it actually does, and flag every label that appears
  twice with different jobs or every job reachable by two differently
  named controls. This inventory feeds the Chrome audit in step 4 — a run
  without it has not looked at navigation.
- Inspect actual `localStorage` keys and their sizes after seeding realistic
  data. Storage claims in copy ("private", "only here") must be checked
  against what keys exist and what leaves the device (none should).

### 4. Question through six lenses

For every app and the shell, ask — out loud, in the entry — :

0. **Chrome & navigation (mandatory, every run)** — For each persistent
   control from the inventory: what job does it do, where else can the
   user do that job, and what breaks if this control vanished tomorrow?
   A control whose job is reachable elsewhere under another name is a
   removal candidate (name the replacement); a label used for two jobs
   (or two labels for one job) is a rename candidate. Codified chrome
   ("§1 says every app has X") gets no exemption — state which rule the
   decision challenges and bucket it `Owner decision`. The run verdict
   lists every control judged, including keeps, so silence never reads
   as approval. **Measure, don't eyeball** (every one of these burned a
   run that trusted §1's "same language" claim):
   - *Duplicate-job trace:* follow each control's handler to its target
     state/action. Two controls landing on the same state are one
     control too many (rail Create vs an "add" tab; rail back vs nav
     home). Also trace *labels* to jobs: same word/different jobs
     (home ×2, chat vs chats) and same job/different words (save ×4
     names) are both defects — inventory aria-labels, not just text.
   - *Parallel-navbar equality:* when two navbars sit side by side,
     diff their CSS numerically (row height, radius, padding, gap,
     weight, column width, phone material). "Same language" in a
     comment is not evidence; the values are.
   - *Affordance parity:* if one navbar/surface has collapse, search,
     clear, sort, or a gear, check the sibling has it too — and check
     icon direction semantics against position (PanelLeft vs Right
     pairs must match the nav they sit beside, state for state).
     Collapsed states must mirror too: foot pinned to the viewport
     bottom at full height, same icon pair — a collapsed rail that
     clusters at the top with a void below reads broken beside a
     collapsed nav that spreads.
   - *Reserved-space audit:* a lone icon in its own band (foot row,
     divider + padding + 40px button for one glyph) usually belongs
     beside a title/label that has room. Measure the band's height
     against the control's importance; letterform glyphs ("i") among
     icon controls are a smell — every other control should be an
     icon from the same set.
   - *Stale references:* after any removal this run or a prior one,
     grep user copy and comments for the removed thing ("Tap ← to
     exit" outlived its button by a full cycle). Removals aren't done
     until copy, tests, and probes stop naming them.
1. **Product** — Is this tab/job earning its place? Does the UI copy claim
   something the code doesn't do? What would a user lose if this feature/tab/
   button vanished tomorrow? Is duplication (hub index vs explore, home
   surface vs the app's main tab) serving the user or the taxonomy?
   **Common-surface check:** for every surface repeated per app (stats,
   lists, import/export, settings sections), ask whether one common
   surface with an app filter serves the user better than N silos — and
   decide, naming where the common surface lives and what the per-app
   copies become. "Each app has its own" is a choice that needs a reason
   (different data shape? different job?), not a default.
   **Duplicate-surface trace:** before calling two surfaces duplicates
   (or distinct), compare what data/context each actually sends (ask
   surfaces differing only in context window size are one surface;
   differing in job — recall vs conversation — must say so in copy).
   **First-run content audit:** fresh-profile counts must be the user's
   own — seed/demo rows pollute reports totals, ask citations, and
   exports, and seed copy often violates the product's own voice rules.
   Check what an out-of-box profile shows before judging empty states.
   **Filter-vs-column redundancy:** before keeping a filter chip/toggle,
   check whether a table column already shows that attribute on every
   row (a "with links" filter beside a LINKS column is duplication).
   Filters earn their place for attributes rows don't display (a
   starred collection) or cross-row slices — name which kind it is.
   **Remove-button ≠ remove-verb:** when the owner says remove a
   button, check the verb contract (AGENTS §7 CRUD table) before
   deleting anything: usually the control relocates (into an overflow
   menu, beside its sibling controls) while the verb — confirm + undo
   included — survives. State the reading in the Decision line so the
   owner can veto it; only delete the verb when the decision says so
   explicitly. Exceptions that must stay visible: destructive actions
   whose safety pattern needs a persistent button (two-tap arm can't
   live in a menu — it can't show armed state).
2. **UX** — Friction, dead ends, inconsistent buttons/labels across apps,
   empty/loading/error states, mobile shape, anything that looks broken the
   way Settings once did (a component styled by a class that no longer
   exists). Would a first-time user find create, find their stuff, and undo a
   mistake — in every app, the same way?
   - *Phone-hidden control audit:* every control the desktop shows must
     either exist on phones or have a named replacement. Media queries
     that hide thead/sort, foot rows, or headers silently delete
     features (sort, collapse) — grep the ≤759/≤1020 blocks for
     `display:none` on controls and demand the phone replacement.
   - *Horizontal budget:* count the listbar's controls and their pixel
     widths at 390px. Five static-option pills for one single-choice
     filter belong in a dropdown; a control that wraps others to the
     next line hasn't earned its row. Single-choice option sets are
     selects; segments are for inline toggles users flip constantly.
   - *Same-family overflow:* low-frequency actions of one family
     (every export format/scope variant) belong behind one ⋮ overflow
     menu, not an inline queue — one hit target, labels unchanged
     inside. Exceptions stay visible: import (not an export),
     density/view toggles used constantly, and destructives (above).
     A one-item menu is still right when consistency across apps is
     the point — name that as the reason.
   - *Placement by scope:* row-scoped controls (search, date, sort,
     export-of-visible) live in the listbar beside their siblings, at
     every width; footers below the rows hold import/collection
     actions only. A control stranded under the rows while its
     siblings sit above them will be moved by the owner eventually —
     move it in the item.
   - *Place-keeping audit:* every surface that holds place (tab,
     thread, draft, filter, collapse) must restore it via the shared
     uiState slot like its siblings — new pages reintroduce amnesia
     (CRIT-039 class) unless the run checks persistence explicitly.
   - *Geometry over vibes:* measure overlaps (sticky elements over
     siblings, px), active-tab visibility in scrollable rails (rect
     inside rail rect), grid title-column width at panel/phone widths
     (action tracks sized `auto` starve titles — fixed tracks or
     stacked actions are the fixes), and forced min-height voids in
     empty panels. Screenshot first, then measure the suspect.
   - *Empty-state grammar:* compare every empty state element by
     element (icon-box material/size, heading scale, padding rhythm)
     — a bespoke hero (ink-filled icon, oversized heading, tall void)
     beside shared empty-states reads as a different product. Also
     check canned suggestions/chips against the empty data they query.
3. **Storage & data** — Quota behavior, corruption tolerance, migration
   safety, growth over months of real use, export/import round-trip fidelity,
   what happens on the 1000th note/chat/recording.
4. **Performance** — Bundle size and splitting, first paint, list/scroll
   behavior at scale, per-keystroke work, animation cost, storage parse cost
   on launch/route change.
5. **Quality (QR)** — Error boundaries, failure-path honesty (no silent
   success dressing), dead code, test gaps on visible behavior, type/lint
   escapes, dependency risk, deploy shape (obfuscation, single chunk).
6. **Accessibility & trust** — Keyboard paths, focus visibility, contrast in
   both themes, screen-reader announcements for async outcomes, and whether
   privacy/offline claims hold up in the network and storage reality.

### 5. Write it down — append-only, drainable

Append to `AUTONOMOUS_PRODUCT_EVOLUTION/CRITIQUE.md` (create it if missing):

- One `## Critique run — YYYY-MM-DD` heading per run: scope covered, server +
  viewports used, and a 3–5 line **verdict** (the top risks in plain words).
  The verdict is what the user reads first — write it plainly.
- One checkbox per finding, grouped by area (`Cross-cutting`, `Hub + shell`,
  `Settings`, `NoteBook`, `Chat`, `Summary`, `Storage`, `Performance`), in
  the house format so `product-evolution` can drain them like any other task:

```markdown
- [ ] CRIT-###: One-line claim naming the bad choice or risk.
  - Evidence: file/function or observed behavior (screenshot/viewport, storage key + size, bundle bytes). Label it Fact, Question, or Judgment.
  - Question: the challenged assumption, stated as a question.
  - Direction: what to try instead, or "decide: keep or remove".
  - Decision: the critique's verdict — adopt/remove/rename/keep + the
    preferred option and why, in one line. Mandatory on every item;
    an item with only a Question is unfinished. (Status: Verified items
    from a same-run fix still carry the decision that drove the fix.)
  - User impact: High/Medium/Low. Priority: High/Medium/Low.
  - Bucket: Actionable | Owner decision.   (Owner decision = it challenges an AGENTS.md/CLAUDE.md rule or a settled product choice)
  - Validation: how the fixing agent proves it (probe, screenshot, measurement).
  - Status: Identified.
```

- IDs continue from the highest existing `CRIT-###`. Never reuse, renumber,
  delete, uncheck, or rewrite an existing entry — append `Seen again` notes
  only.
- Keep `MASTER_INDEX.md` honest: add `CRITIQUE.md` to its file list if absent
  and update its status line with the run's counts.
- **Do not implement anything.** If a fix is a one-liner, it still goes in the
  log first. The report to the user is the verdict + counts + the top 5 items,
  not a diff.

### Quality bar for entries

- Genuinely specific or it doesn't ship: tied to a real file, function,
  storage key, measurement, or observed screen. No generic filler ("improve
  performance", "make UX better") — ever.
- If a lens genuinely finds nothing new this run for an area, say so in the
  run heading (`No new findings: Storage — rechecked keys/sizes YYYY-MM-DD`)
  instead of inventing items.
- Prefer fewer, sharper items (10–25 strong ones beat 60 vague ones). A bad
  choice named precisely ("X exists because Y, but Y stopped being true when
  Z") is worth more than a category checklist.
- Every run ends with two explicit lists in the verdict: (a) **controls
  judged** — each persistent control with keep/remove/rename, keeps
  included; (b) **owner questions answered** — each question the owner
  asked, with its decision. If either list is empty, the Chrome audit or
  the intake didn't happen.
- Removal/merge candidates are stated as decisions with replacements
  ("remove X; its job is done by Y"), never as bare doubts — the fixing
  agent drains decisions, not vibes.
- Every run ends by telling the user: how many items, the top 5, and that the
  `product-evolution` agent picks them up from `CRITIQUE.md` (its drain scans
  every `.md` in the folder, CRIT items included, in Priority → Impact order).

## Running on critique (the drain contract)

Critique items are a **runnable queue, not a reading list**. This skill
defaults to record-only, but the owner (or a product-evolution cycle) can
say "run on the critique" — then the fixing agent drains `CRITIQUE.md`
items like any other backlog file:

- Pick unchecked items in Priority → Impact order (owner questions and
  `Decision:` lines are the spec — implement the decision as written,
  don't re-litigate it; if new evidence overturns a decision, record
  that in the item instead of silently diverging).
- One item (or one bundled decision group, e.g. a tab-set change)
  per verification round: implement → `bun test && bun run typecheck &&
  bun run build` + the item's `Validation:` probe/screenshots → flip
  `[ ]` → `[x]` and set `Status: Verified` with the evidence. Never
  flip without evidence; never reuse an ID.
- `Bucket: Owner decision` items drain only when the owner has approved
  the decision (their question, or an explicit "run it", counts);
  `Actionable` items drain freely.
- A same-run fix (record + verify in one pass, as in CRIT-059–066) is
  this contract applied immediately — it does not suspend the skill's
  record-first default for ordinary critique runs.

## Common mistakes

| Mistake | Why it's wrong |
|---|---|
| Fixing findings mid-critique | Turns review into unreviewed change; the fixing agent needs the untouched queue and its own verification. Log it, move on. |
| Filtering findings against AGENTS.md before writing | That's product-evolution's filter. Critique that silently obeys the rules can never question them — bucket honest rule-challenges as `Owner decision` instead. |
| Restating code you didn't open | Every item needs Evidence from a file you read or a screen you saw. Search output locates candidates; only opened code/screens count as evidence. |
| Duplicating backlog items from the per-app files | Reference the existing ID (`see notebook/UX-0NN`) and add only the product/quality *doubt* the backlog item doesn't carry. |
| Critiquing only the sub-apps | The shell (hub, gate, nav, settings, storage shape) is where cross-app inconsistency breeds — it gets its own section every run. |
| Auditing features but not controls | Tabs and panels get reviewed while the buttons around them (rail back, per-app home, duplicate gear/help affordances) inherit §1 unquestioned for years. Inventory the chrome and judge each control, keeps included. |
| Logging a question with no decision | "Should X exist?" with no verdict hands the fixing agent a riddle, not a task. Every item states Decision + preferred option; owner questions especially. |
| Siloed answers to repeated surfaces | Three per-app stats tabs (or lists, or settings) reviewed separately never raises the common-surface-with-filter option. Run the common-surface check on every repeated surface. |
| Obeying a scope fence silently | "Don't touch the nav" bounds edits, not judgment: record the fence, review the coupling (rail back vs nav home), and let the decision land as an item for later. |
| Trusting "same language" comments | Two navbars praised as identical in comments while row metrics, materials, and icon directions diverged in CSS. Diff the values; measure the geometry. |
| Fixing the shared component, missing the hand-rolled sibling | Settings' rail is bespoke markup sharing classes — it escaped the back-button removal and the collapse addition twice. Every shared-class change gets a grep for sibling markup with the old pattern. |
| Renaming labels without the selector sweep | A renamed tab ("ask") collided with the Ask submit button in text-match probes; dialog buttons render lowercase in this theme. After any rename/removal, grep e2e + probes for text/aria selectors naming it, and grep copy/comments for the stale term. |
| Judging first-run from a seeded profile | Seed rows made counts/empty-states look populated and hid empty-state defects. Always capture one truly fresh profile (cleared storage) per run. |
| Deleting a verb when the owner said remove a button | "Remove clear-all[-sources]" meant the *button* — the verb (confirm + undo, §7 contract) belongs in the overflow menu. Relocate by default, delete only by explicit decision, and state the reading so the owner can veto. |
| Keeping a filter a column already answers | A "with links" chip beside a LINKS column, a starred filter with no slice behind it — check per-row display before defending any filter. |
| Fixing one caller, missing the shared component's other callers | DateSeg/ExportMenu/SearchField/AppTabs each drive 2–3 surfaces; an item scoped to the screenshotted app re-creates the same finding in the siblings next run. Grep callers, fix the component once, name the count in the entry. |
| Checking boxes or editing old entries | CRITIQUE.md is append-only history, same as the rest of the folder. Only the fixing agent flips `[ ]` → `[x]`, at Verified. |
