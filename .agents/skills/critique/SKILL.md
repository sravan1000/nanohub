---
name: critique
description: Use when asked to critique, audit, or question Nano Hub and all of its apps (hub, NoteBook, Chat, Summary, settings) from a product and quality-review angle — bad choices, bad UI/UX, storage, performance, correctness — and record every finding, question, and doubt in AUTONOMOUS_PRODUCT_EVOLUTION/CRITIQUE.md for the product-evolution agent to work through. Trigger phrases include "run critique", "critique all apps", "question our choices", "quality review", and "product critique".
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

## Scope — every app, plus the shell they sit in

Review all of it, every run:

- **Hub + shell** — `src/presentation/App.tsx` (home, explore, global nav,
  model gate), `SettingsPage.tsx`, theme/nav/model preferences.
- **NoteBook** — `src/presentation/apps/NoteBook.tsx` (`home/add/notes/stats`)
- **Chat** — `src/presentation/apps/NanoChat.tsx` (`home/chat/chats/stats`)
- **Summary** — `src/presentation/apps/NanoSummary.tsx`
  (`home/record/review/saved/stats`)
- **Shared layers** — `domain/` services/entities, `application/` hooks +
  container, `infrastructure/adapters/` (every localStorage key, every
  browser-API adapter), `index.css` design system, build/deploy shape.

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
- Inspect actual `localStorage` keys and their sizes after seeding realistic
  data. Storage claims in copy ("private", "only here") must be checked
  against what keys exist and what leaves the device (none should).

### 4. Question through six lenses

For every app and the shell, ask — out loud, in the entry — :

1. **Product** — Is this tab/job earning its place? Does the UI copy claim
   something the code doesn't do? What would a user lose if this feature/tab/
   button vanished tomorrow? Is duplication (hub index vs explore, home
   surface vs the app's main tab) serving the user or the taxonomy?
2. **UX** — Friction, dead ends, inconsistent buttons/labels across apps,
   empty/loading/error states, mobile shape, anything that looks broken the
   way Settings once did (a component styled by a class that no longer
   exists). Would a first-time user find create, find their stuff, and undo a
   mistake — in every app, the same way?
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
- Every run ends by telling the user: how many items, the top 5, and that the
  `product-evolution` agent picks them up from `CRITIQUE.md` (its drain scans
  every `.md` in the folder, CRIT items included, in Priority → Impact order).

## Common mistakes

| Mistake | Why it's wrong |
|---|---|
| Fixing findings mid-critique | Turns review into unreviewed change; the fixing agent needs the untouched queue and its own verification. Log it, move on. |
| Filtering findings against AGENTS.md before writing | That's product-evolution's filter. Critique that silently obeys the rules can never question them — bucket honest rule-challenges as `Owner decision` instead. |
| Restating code you didn't open | Every item needs Evidence from a file you read or a screen you saw. Search output locates candidates; only opened code/screens count as evidence. |
| Duplicating backlog items from the per-app files | Reference the existing ID (`see notebook/UX-0NN`) and add only the product/quality *doubt* the backlog item doesn't carry. |
| Critiquing only the three sub-apps | The shell (hub, gate, nav, settings, storage shape) is where cross-app inconsistency breeds — it gets its own section every run. |
| Checking boxes or editing old entries | CRITIQUE.md is append-only history, same as the rest of the folder. Only the fixing agent flips `[ ]` → `[x]`, at Verified. |
