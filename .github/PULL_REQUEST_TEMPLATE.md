## What changed

<!-- One focused change. Link the issue if there is one. -->

## Why

<!-- The problem or opportunity, in plain language. -->

## Verification

<!-- Paste the exact commands you ran and their results. CI must be green. -->

- [ ] `bun run typecheck`
- [ ] `bun test`
- [ ] `bun run build:plain` (or `bun run build`)
- [ ] `bun run test:browser` — required for model/browser/settings changes
- [ ] Screenshots attached for visual changes (light + dark where relevant)

## Per-browser / model impact

<!-- Which browsers and models does this touch? Any fallback changes?
     Write "none" if it doesn't. See docs/BROWSERS_AND_MODELS.md. -->

## Contract checklist

<!-- From AGENTS.md — delete lines that genuinely don't apply. -->

- [ ] CRUD verbs (create/read/update/delete) present at port → service → hook → UI, deletes undoable
- [ ] Every write announces itself (toast) and reports `{ ok, error }`
- [ ] No new `window`/`localStorage` access outside `infrastructure/adapters/`
- [ ] Docs updated (`AGENTS.md` / `docs/`) in this PR if behavior changed
