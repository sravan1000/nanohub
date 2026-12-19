---
name: product-evolution
description: Use when asked to find or work through product/UX/engineering/test/accessibility/performance improvements for Nano Hub, run a "product evolution" cycle, continue the improvement backlog, or audit any of the sub-apps (NoteBook, Chat, Summary, Export) for gaps — maintains AUTONOMOUS_PRODUCT_EVOLUTION/ as a permanent, append-only backlog and keeps draining every unchecked task in every file (one task per commit, never halting after a single task), then researching all categories again and appending fresh tasks whenever the backlog empties, repeating until explicitly stopped.
---

# Product Evolution

## Overview

A structured way to keep discovering and implementing improvements to Nano Hub without scope-creeping past this project's own rules. This is a standing loop, not a single task: research every category for all three sub-apps, then drain the backlog completely — implement one task, verify it, check the box, commit, push, and immediately pick the next unchecked task in the same turn — until every unchecked task in every file under `AUTONOMOUS_PRODUCT_EVOLUTION/` is verified. "One at a time" governs commit granularity only (one task per commit, never batched) — it never means do one task and stop. Once every task in every file is verified, research all categories again, append whatever's newly found, and drain those too. Repeat for as long as you're running; an empty backlog is a refill trigger, never a done signal.

**Core principle:** the backlog is a permanent historical record (never delete/uncheck/regenerate), but every idea added to it must already satisfy this project's CLAUDE.md/AGENTS.md rules — don't backlog something you'd have to revert later.

## Scope: four sub-apps, not a multi-repo workspace

This is one repo, one deploy, one hexagonal core — not several independent products. It ships four distinct user-facing sub-apps under `src/presentation/apps/`, each with its own tabs, jobs, and users. Track them **separately** (the original three backlog directories already exist; add `export/` only when seeding Export tasks):

- `notebook` — `NoteBook.tsx` (`notes` tab; add surface via rail Create)
- `chat` — `NanoChat.tsx` (`thread/chats`)
- `summary` — `NanoSummary.tsx` (`record/review/saved`)
- `export` — `NanoExport.tsx` (`board` kanban + wizard via rail Create)

Shared hexagonal code (`domain/`, `application/`, infrastructure adapters) and hub-level product surface (`App.tsx`, home, explore) are cross-cutting — file improvements to them under whichever sub-app they most affect, or add a `shared/` directory alongside the three if a task genuinely spans all of them. Don't invent a 4th "app" for the hub shell.

## Directory structure

```
AUTONOMOUS_PRODUCT_EVOLUTION/
  MASTER_INDEX.md       # what this is, links to each sub-app dir
  GLOBAL_PROGRESS.md    # cycle log: date, what was added, what was implemented
  GLOBAL_DISCOVERY.md   # cross-cutting findings that don't belong to one sub-app
  APP_REGISTRY.md       # the three sub-apps, one line each, with their source path

  notebook/
    PRODUCT_IMPROVEMENTS.md
    UX_IMPROVEMENTS.md
    ENGINEERING_IMPROVEMENTS.md
    TEST_IMPROVEMENTS.md
    ACCESSIBILITY_IMPROVEMENTS.md
    PERFORMANCE_IMPROVEMENTS.md
    FEATURE_DISCOVERY.md
    APP_PROGRESS.md
  chat/        (same 8 files)
  summary/     (same 8 files)
```

If `AUTONOMOUS_PRODUCT_EVOLUTION/` doesn't exist yet, create it and seed every file above before doing anything else — this is the first-run audit. If it exists, skip straight to **Running the loop**.

### First-run audit

For each of the three sub-apps, read its actual code (`src/presentation/apps/*.tsx`, the ports/services it uses, its existing tests) and generate at least 5 genuinely specific improvements per category (Product, UX, Engineering, Test, Accessibility, Performance, Feature Discovery — 35+ per sub-app). Every task needs: what, why, which user problem, what to implement, how to validate, what could regress. Generic tasks ("improve performance") are not acceptable — tie each one to a real file, function, or observed behavior.

## The CLAUDE.md filter — apply before adding any task

Before a new idea goes into any checklist, check it against `CLAUDE.md`/`AGENTS.md`. If it contradicts a hard rule, either **skip it** or **reframe it** so it no longer does. This project's rules that most often collide with generic "improvement" instincts:

- No stats, benefit cards, or `NanoStatus` on the hub (`#/`) or explore (`#/apps`) screens — counts live on the common `#/reports` page (per-app stats tabs were retired by CRIT-076/101).
- No gamification anywhere (streaks, badges, points, levels).
- Product-facing copy stays user-perspective only — no dev jargon (`On-device`, `Bun + TS`, `Hexagonal`, model/API names) in anything a user reads. That rule does not apply to code comments, docs, or internal error logs.
- `domain/` never imports `application/`, `infrastructure/`, `presentation/`, or `react`; adapters are the only place touching `localStorage`/`window.LanguageModel`.
- Every user-owned collection ships full CRUD (create/read/update/delete, delete always undoable, AGENTS.md §7) — a backlog task that adds a collection, screen, or entity without all four verbs in scope fails the filter; reframe it until they are. Drafts/working slots (notebook draft, summary draft, chat queue) are the documented exception, not a loophole for collections.
- **Back-office visibility is part of every CRUD verb** (AGENTS.md §7): a labelled CREATE button in the sticky app bar, visible on every tab and landing on the fully-visible create form, plus a global toast per outcome (`created`/`updated`/`deleted`+Undo/`restored`/`error` via `components/Toast.tsx`). A task that confirms a save with only a tab-local flash (invisible from other tabs), buries create inside a single tab/rail icon, or adds a verb without its toast fails the filter; reframe it until both are in scope and the Validation line probes them through the UI.
- Day N apps are separate files under `presentation/apps/DayN.tsx` — don't cram new sub-apps into existing ones.
- Whatever behavior change you make, keep `AGENTS.md` + `CLAUDE.md` in sync in the same commit.

If you're unsure whether an idea collides with a rule not listed here, re-read the current CLAUDE.md/AGENTS.md rather than guessing — they're short and this list isn't exhaustive.

## Checklist format

Every improvement is a Markdown checkbox with a sequential, category-prefixed ID. Continue numbering from the highest existing ID in that file — never reuse or renumber.

```markdown
- [ ] PROD-001: Explain why an answer came from keyword search, not Nano.
  - Problem: when Nano is unavailable, `askMemory` silently falls back and the
    UI only shows "From your notes" — users with Nano available don't know
    why a fallback happened.
  - Solution: surface `status.message` in the fallback label on hover/tap.
  - User impact: Medium. Priority: Medium.
  - Validation: force `state: 'unavailable'` and confirm the reason is visible.
  - Status: Identified.
```

ID prefixes: `PROD-`, `UX-`, `ENG-`, `TEST-`, `A11Y-`, `PERF-`, `FEAT-`. Status values: Identified, In Progress, Implemented, Testing, Verified, Deferred, Blocked. Only flip `[ ]` → `[x]` once Status is Verified — writing code is not enough.

**Never:** delete a task, remove a completed one, regenerate a file from scratch, uncheck something, renumber IDs, or silently change an existing task's scope. Always append.

## Running the loop

This is two nested loops: a **research round** (all 7 categories × all 3 sub-apps) that refills the backlog, and a **work loop** that drains it completely — one task per commit, but never halting after one task; keep picking the next unchecked task in the same turn until zero unchecked tasks remain across every `.md` file. When the backlog is empty, run another research round, append what it finds, and drain again. Keep alternating for as long as you're running — an empty backlog is a refill trigger, not a stop condition — and stop only when explicitly told to stop or when you have truly run out of context (stopping right after a commit+push).

### Research round — run this first, and again every time the backlog empties

For **each** of the three sub-apps, and **each** of the 7 categories (Product, UX, Engineering, Test, Accessibility, Performance, Feature Discovery):

1. Read that category's `.md` file for the sub-app, plus its code (`src/presentation/apps/*.tsx`, the ports/services it calls, its existing tests) — code moves faster than docs, so re-derive from the real thing, not just what's already written down.
2. Find genuinely new, specific improvements not already tracked (same bar as first-run: tied to a real file/function/behavior, not generic filler). Run each one through the **CLAUDE.md filter** below before it gets written down.
3. Append the new ones to that category's `.md` file, continuing the ID sequence. Never touch an existing entry.
4. If a category has genuinely run out of new ideas for that sub-app this round, say so inline (`<!-- exhausted as of YYYY-MM-DD: ... -->`) instead of inventing filler — move on to the next category/sub-app.

Log the round in `GLOBAL_PROGRESS.md` (date, how many tasks added per sub-app) before moving to the work loop.

### Work loop — drain every unchecked task in every file (one task per commit, never halting after one)

Repeat until there is no unchecked task left in any file under `AUTONOMOUS_PRODUCT_EVOLUTION/` — every file in `notebook/`, `chat/`, `summary/`, `GLOBAL_DISCOVERY.md`, and any `shared/` dir. Do not stop after one task; "one at a time" is about commit granularity only:

**Strict drain — no cherry-picking, no ease-bias, no skipping.** Order is deterministic and known up front, and every unchecked task must be drained in this order, one by one, with no re-ranking mid-run:

- **Tier order:** `Priority: High` → `Medium` → `Low`.
- **Within a tier:** `User impact: High` → `Medium` → `Low`.
- **Within a (priority, impact) slice:** file order `notebook` → `chat` → `summary` → `GLOBAL_DISCOVERY.md`, then file name alphabetical, then numeric ID ascending (e.g. `PROD-001` before `PROD-003`).

Pick the next unchecked task in that order. Once the High tier is empty, the very next task must be the first Medium in that deterministic order — not another easy test pin, not a re-weighted "feasible" choice. "Feasible" does **not** license skipping a larger `FEAT`/`PERF`/`UX` task because it is risky or long. A task is only skippable if it truly needs an unavailable environment (no usable browser, no SpeechRecognition runtime, firewalled network) — then mark `Blocked` with the exact reason and move on. Otherwise split the task into the smallest viable slice, ship it, and continue. A run is done only when zero `[ ]` remain in every file.

1. At run start, list the full queue (all `[ ]` grouped by High → Medium → Low in deterministic order) and print it so progress is visible. Then pick the first item in that list. After each commit, remove it from the list and take the new first item.
2. Implement it. Keep the change scoped to that one task — no bundled "while I'm here" cleanup. If the task is large (`FEAT`, cross-file refactor), ship the smallest complete slice that satisfies its Validation line; do not merge two checklist items into one commit to save time.
3. Verify at the tier the task needs — no more, no less (see **Verification tiers** below): a full browser probe for behavior changes, a DOM probe for attribute/structure changes, the suite alone for test-only or pure-logic changes. Time-box: median ≤15 min per task; at most 2 probe iterations before fixing the product bug or marking `Blocked`. Do not burn 30+ minutes writing a bespoke harness for a 10-line fix.
4. Update that task's Status to Verified and check its box. Append a one-line entry to `GLOBAL_PROGRESS.md` (date, task ID, what changed).
5. Commit everything from this task (code + the backlog/doc files you touched) in one commit, formatted as below. Push it.
6. Go back to step 1 and pick the next task **immediately, in this same run**. Do not batch multiple tasks into one commit, do not wait to push until several are done, and do not end your turn here while unchecked tasks remain anywhere. If you have shipped 3 commits from the same category or the same app, the next pick must come from the next untouched category/app in the queue (anti-starvation round-robin).

#### Verification tiers (match cost to the change)

- **Test-only or pure-logic** (new/updated tests, domain math, copy-only): `bun test && bun run typecheck && bun run build` only. No browser.
- **Structure/attribute-only UI** (roles, focus, live regions, copy): suite + one DOM probe asserting the attribute/state in a real browser. Skip the screenshot read — assert pixels via DOM only when the task changes layout.
- **Behavior UI** (new control, flow, state transition): suite + one browser probe exercising the public path + one screenshot read back.
- Probes are first-pass: write the probe assuming the fix works, assert, and iterate at most twice on probe bugs before treating it as a product bug. One preview server for the whole run (`--strictPort` on one fixed port); never start/stop it per task. Reuse the harness across tasks in the same app (one verify script per app, extended) instead of writing a fresh `/tmp/verify-*.mjs` per task. A task whose verification needs an environment you don't have is marked **Blocked** with the reason and the run moves on to the next task — it must not burn the rest of the run. `Blocked` requires an environment reason (`no Chrome`, `no mic`, `network blocked`), not "looks risky" or "needs more thought."
- **Cherry-pick ban:** never skip a higher-tier unchecked task because a lower-tier one is easier, smaller-diff, or faster to verify. If the next item in the queue is a `FEAT` that needs 150 lines, do that `FEAT` now — do not drain three `TEST`/`A11Y` pins first. The queue is the contract; ease is not a re-ranking signal.

#### Commit message format — Conventional Commits, always

Every commit from this loop uses [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<sub-app>): <task-id> <imperative summary>`, then a body with the why.

- `type` — pick the one that matches what actually changed, not the task's ID prefix: `fix` (bug/correctness/data-loss), `feat` (new capability), `refactor` (no behavior change), `test`, `perf`, `a11y`, `docs`, `style`, `chore`.
- `scope` — one of `notebook`, `chat`, `summary`, or `shared` for cross-cutting changes.
- subject — one line, imperative mood ("stop", "add", not "stops"/"added"), under ~72 chars, includes the task ID.
- body — what was broken/missing and why this fixes it (the "why", not a restated diff); reference the file/function if it clarifies.

```
fix(chat): ENG-001 stop clearActive wiping other sessions on save failure

clearActive called clearAll() before saveSessions(), so a single failed
write during one session's clear silently deleted every other saved
session. Now does one saveSessions() call that preserves the rest;
storage errors surface via setError instead of being swallowed.
```

A subject like `chat ENG-001: fix clearActive data-loss (single saveSessions, no clearAll pre-wipe)` is **not acceptable** — no `type(scope):` prefix, and the parenthetical crams the "why" into the subject instead of the body. If you catch yourself writing a subject without a `type(scope):` prefix, stop and reformat before committing.

When step 1 finds nothing left to pick, the backlog is fully drained — that is a refill trigger, not a done signal: go back to **Research round** immediately and refill it. If a research round genuinely finds nothing new, re-read the real code and research again (code moves faster than docs) rather than declaring anything done; never invent filler, and never declare the backlog permanently finished. There is no final stop condition: keep alternating research ↔ work loop until you are explicitly told to stop or you have truly run out of context. If you must stop mid-loop, stop right after a commit+push (never mid-task, never with uncommitted work sitting around), so the repo is always in a clean, deployable state and the next invocation can pick up straight from the backlog.

### Never defer to "the next run"

Do not let a scheduler, a wakeup interval, or an empty backlog decide when you stop. If any unchecked task remains anywhere when you finish one, you are not done: continue to step 1 now, in this same turn. If none remain, run another research round and keep draining.

This applies even if you were invoked via a recurring trigger (`/loop`, a cron wakeup, a scheduled run). That cadence is a safety net for resuming after a genuine stop (out of context, told to stop, crash) — it is not the intended rhythm of the work loop, and finishing exactly one task per invocation is not a feature of this skill. Do not end a turn on any of these, with unchecked tasks still pending:

- "Next scheduled run will pick up the next task."
- "That's a full cycle for this invocation."
- "I'll let the next wakeup handle the rest."

Any sentence shaped like those, written while `[ ]` tasks remain, is the failure this section exists to prevent — stop writing it and go implement the next task instead. The only valid reasons to end a turn are: (a) you were explicitly told to stop, or (b) you have truly run out of context — and even then, stop right after a commit+push, never after a status summary. An empty backlog is never a reason to end: it is the trigger to run another research round and append fresh tasks, then keep draining. If a research round finds nothing new, re-read the code and research again.

## Common mistakes

| Mistake | Why it's wrong |
|---|---|
| Treating the hub shell as a 4th app, or the repo as "one app" | Loses per-sub-app tracking the backlog depends on; use the three directories above. |
| Stopping after one task "since that's a full cycle" | This is a standing loop — keep picking the next unchecked task until the backlog is empty, then research again. |
| Reading 'one task at a time' as 'verify one task, then halt' | 'One at a time' governs commit granularity (one task per commit, never batched), not loop length. Drain every unchecked task in every file, then research and append again, until explicitly stopped. |
| Ending the turn with "next scheduled run / next `/loop` wakeup will pick up the next task" while tasks are still unchecked | Only an explicit stop or true context exhaustion ends a run — not a scheduler, not a wakeup interval. A recurring trigger is a resume-after-interruption safety net, not a one-task-per-invocation cadence — see **Never defer to "the next run."** |
| Giving every task the full browser-probe-plus-screenshot treatment | Test-only, pure-logic, and attribute-only tasks verify cheaply (suite alone, or one DOM probe). Over-verifying small tasks is what throttles a run to a few tasks per hour — match cost to the change per **Verification tiers**. |
| Skipping a `FEAT`/`PERF`/`UX` task because it is large or risky, then doing three small `TEST`/`A11Y` pins instead | The queue is deterministic: `High → Medium → Low`, then `Impact High → Medium → Low`, then file/ID. Ease never re-ranks. A large task ships as a smallest complete slice now; `Blocked` requires an environment reason, not effort. |
| Commit subject without a `type(scope):` prefix, or cramming the "why" into a parenthetical instead of the body | Not a Conventional Commit — breaks changelog tooling and makes history unscannable. Use the format in **Commit message format** every time. |
| Leaving a verified task uncommitted, or batching several tasks into one commit | Every single task gets its own commit and push immediately, before picking the next one — don't let work pile up unpushed. |
| Deleting, unchecking, or rewriting a completed task once marked `[x]` | Completed tasks are permanent history — never touch them again, even across many research rounds. |
| Adding "add a stats card to the home screen" or any streak/badge idea | Hard CLAUDE.md violation — filter it out before it reaches a checklist. |
| Burying CREATE inside one tab (or behind the collapsed rail) and confirming writes with a tab-local flash | The user can't find create and can't tell a write landed from other tabs — app-bar `CreateButton` + global toast per verb is the standard (AGENTS.md §7); a toast Undo must call the latest handler via ref, never a stale closure. |
| Checking a box because the code was written | Status must reach Verified (tests + manual UX check) first. |
| Rewriting a checklist file to "clean it up" | Destroys history — always append, never regenerate. |
| Declaring the backlog permanently "done" when it empties | Empty just means it's time for the next research round, not that the sub-app is finished. |
