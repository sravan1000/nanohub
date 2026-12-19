# Contributing to nano hub

Thanks for helping. nano hub is a local-first, on-device AI app hub
(TypeScript + React 19 + MUI 9, Bun + Vite, hexagonal architecture). This
file covers setup and the shipping bar; [`AGENTS.md`](./AGENTS.md) is the
full product/architecture contract and wins on any conflict.

## Setup

```bash
git clone https://github.com/sravan1000/autopost.git
cd autopost
bun install --frozen-lockfile
bun run dev            # http://127.0.0.1:5173
```

Prerequisites: Bun 1.3.9+ (pinned via `packageManager`). No `.env` values
are required to run the app — see [`.env.example`](./.env.example). Never
commit secrets; `.env*` is gitignored.

For the browser tests, download the engines once:

```bash
bun run test:browser:install   # playwright install chromium firefox webkit
```

## The shipping bar

Every change must keep these green (CI runs all of them):

```bash
bun run typecheck      # tsc --noEmit, strict — no new `any` escapes in domain/
bun test               # unit + service + component tests
bun run build:plain    # production build compiles
bun run test:browser   # Playwright across Chromium/Firefox/WebKit/mobile
```

`bun run build` additionally obfuscates `dist/` for the Vercel deploy — a
casual-copying deterrent only, not protection. Use `build:plain` locally.

## Rules that matter most

From `AGENTS.md` — read the whole file before your first PR:

- **Layers:** `src/domain/` is pure TypeScript and imports nothing from
  `application/`, `infrastructure/`, or `presentation/`. Presentation reaches
  data only through ports via `getContainer()`. Browser APIs
  (`window.LanguageModel`, `localStorage`, speech, clipboard…) live only in
  `infrastructure/adapters/`.
- **CRUD consistency (§7):** every user-owned collection ships create, read,
  update, and delete through port → service → hook → UI with the same verb
  names. Every write returns `{ ok, error }`, announces itself with a toast
  (`created` / `updated` / `deleted` + Undo / `restored` / `error`), and
  every delete is undoable. A missing verb is a bug, not a simplification.
- **One CREATE button:** the app rail (`CreateButton`) carries the single
  labelled create entry on every tab; don't duplicate create buttons in
  page heads or empty states.
- **Router:** one `hashchange` listener, actions set view + hash
  synchronously. Never add a second effect that syncs view → hash.
- **UI primitives:** MUI components only — no hand-rolled button/input/dialog
  CSS. Mind the two burned-once traps in `AGENTS.md` §3 (sx `borderRadius`
  multiplies; `aria-label` on `TextField` goes in `slotProps.input`).
- **Microcopy:** calm, lowercase, plain-language, no dev jargon on hub/app
  surfaces, no emoji as icons.
- **Tests:** service-level `bun test` coverage per verb (target-only writes,
  unknown-id, storage failure) plus a browser probe through the real UI for
  new user flows. A service test alone never proves a UI verb exists.
- **Docs:** if you add or change behavior, update `AGENTS.md` (+ `CLAUDE.md`)
  and the relevant file in `docs/` in the same PR. Add a row to the §7 table
  when you add a collection.

## Pull requests

1. Branch from `main`: `feat/<short-name>` or `fix/<short-name>`.
2. Keep the diff focused; name files explicitly when committing
   (`git add <files>`, never `git add .` blindly).
3. Commit style follows history: `feat(scope): summary`,
   `fix(scope): summary` (conventional, lowercase summary).
4. Fill in the PR template: what changed, per-browser/model impact if any,
   and the exact verification you ran (commands + results, screenshots for
   visual changes).
5. CI must be green — unit, typecheck, build, and the Playwright matrix.

## Reporting bugs

Use the bug template. Include: browser + version, selected model, steps to
reproduce, and (for model issues) what the Settings → model test said.
Headless/CI note: when Gemini Nano is unavailable the app intentionally
falls back to offline basics — that's expected behavior, not a bug.

## Code of conduct & security

Be kind — see [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). For security
issues, follow [SECURITY.md](./SECURITY.md) instead of opening a public issue.
