# Nano Hub — Autonomous Product Evolution

Permanent, append-only backlog for product/UX/engineering/test/accessibility/performance/feature improvements.

**One repo, one deploy, three sub-apps.** The hub shell (`App.tsx`, home/explore) is cross-cutting and is tracked under whichever sub-app it most affects; there is no 4th directory for it.

## Sub-apps

| Sub-app | Directory | Source | Tabs |
|---------|-----------|--------|------|
| notebook | `notebook/` | `src/presentation/apps/NoteBook.tsx` | home / add / notes / stats |
| chat | `chat/` | `src/presentation/apps/NanoChat.tsx` | home / chat / chats / stats |
| summary | `summary/` | `src/presentation/apps/NanoSummary.tsx` | home / record / review / stats |

## Files

- `GLOBAL_PROGRESS.md` — cycle log: date, what was added, what was implemented.
- `GLOBAL_DISCOVERY.md` — cross-cutting findings that don't belong to one sub-app.
- `APP_REGISTRY.md` — the three sub-apps, one line each, with source path.
- Per sub-app (×3):
  - `PRODUCT_IMPROVEMENTS.md`
  - `UX_IMPROVEMENTS.md`
  - `ENGINEERING_IMPROVEMENTS.md`
  - `TEST_IMPROVEMENTS.md`
  - `ACCESSIBILITY_IMPROVEMENTS.md`
  - `PERFORMANCE_IMPROVEMENTS.md`
  - `FEATURE_DISCOVERY.md`
  - `APP_PROGRESS.md`

## How the loop works

1. Research round: for each sub-app × each of 7 categories, re-read the real code and append genuinely new, filter-passed tasks continuing ID sequences.
2. Work loop: pick the single highest-priority feasible unchecked task across all three, implement scoped, verify (`bun test && bun run typecheck && bun run build` + manual UX), mark Verified, commit + push one task per commit.
3. Alternate research ↔ work until told to stop. Always stop after a commit+push, never mid-task.

Every idea must satisfy AGENTS.md/CLAUDE.md before it enters a checklist (no stats/benefit cards/NanoStatus on hub/explore, no gamification, user-perspective copy only, `domain/` purity, Day N = separate files, keep AGENTS.md+CLAUDE.md in sync).

## History

Backlog is append-only forever: never delete, uncheck, regenerate, renumber, or silently change scope. Only flip `[ ]` → `[x]` once Status is Verified.
