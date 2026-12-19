# Testing

Three tiers, all exercised in CI (`.github/workflows/ci.yml`). Run what you
touched; ship only when all three are green.

## 1. Unit / service / component tests — `bun test`

554 tests across 48 files (Bun's built-in runner + happy-dom). Coverage by
layer:

- **Domain services** (`src/domain/services/__tests__/`): CRUD verbs per
  service (target-only writes, unknown-id, storage-failure), model
  test-before-select (`ModelService`), browser detection, date ranges,
  storage usage, theme resolution, summary helpers, context ranking.
- **Infrastructure adapters** (`.../adapters/__tests__/`): localStorage
  repositories (including migrations), chat queue, `NanoAdapter` probe and
  fallback shapes, clipboard/speech/link-health adapters, renderers.
- **Application** (`src/application/__tests__/`, `hooks/__tests__/`): the
  router contract (home / `#/apps` / `#/day1` / unknown → home / round-trip),
  hooks, speech state machines.
- **Presentation** (`src/presentation/__tests__/`, `components/__tests__/`,
  `theme/__tests__/`): home/notebook/settings rendering, toasts, AppTabs,
  nav, error boundary, and the CSS↔MUI token sync test.

```bash
bun install --frozen-lockfile
bun test
bun run typecheck
```

## 2. Cross-browser tests — `bun run test:browser` (Playwright)

[`tests/browser/`](../tests/browser) + [`playwright.config.ts`](../playwright.config.ts).
Four projects, one spec suite with per-engine expectations:

| Project | Engine | Model-usage coverage |
| --- | --- | --- |
| `chromium` | Chromium desktop | Gemini Nano probe **fails honestly** with no Prompt API; **passes and selects** with `window.LanguageModel` stubbed (availability → create → prompt); selection persists to `nano-hub:model:v1` |
| `chromium-mobile` | Chromium, Pixel 7 | Settings note says Gemini Nano is unavailable on mobile Chrome; mobile recommendations (SmolLM2/Qwen mini) badged |
| `firefox` | Firefox desktop | Firefox recommendation note; built-in probe fails honestly (selects nothing); offline basics passes and lifts the gate |
| `webkit` | WebKit (Safari engine) | Safari recommendation note; offline basics passes and lifts the gate |

Plus an all-engines smoke test: home renders, Explore lists the apps, and with
offline basics seeded a note can be created, found by search, deleted, and
restored via the toast's Undo — through the real UI, no mocks on the app side.

```bash
bun run test:browser:install   # one-time: downloads chromium/firefox/webkit
bun run test:browser           # full matrix (starts the Vite dev server)
bunx playwright test --project=firefox   # just one engine
```

Notes:

- Tests never download real models. The Chromium Nano success path stubs
  `window.LanguageModel` via `addInitScript` (same shape as the legacy
  harness); every other engine exercises the real absence of the API.
- The gate-lift assertions navigate to `#/notebook` and check the app —
  not the “choose your model” screen — renders.

## 3. Legacy full-CRUD harness — `bun run verify:e2e`

[`scripts/verify-e2e.mjs`](../scripts/verify-e2e.mjs) (puppeteer-core) walks
every app's create → edit → delete → undo, export downloads, settings
persistence across reload, and legacy-hash aliases against a running dev
server, with `LanguageModel` and `SpeechRecognition` stubbed. It predates
Playwright and remains the deepest single-browser regression suite; the Playwright
suite is the cross-browser gate.

```bash
bun run dev                    # terminal 1 (or: E2E_BASE=http://127.0.0.1:4173 bun run preview)
bun run verify:e2e             # terminal 2
# Non-macOS / non-default Chrome:
CHROME_PATH=/usr/bin/google-chrome bun run verify:e2e
```

Screenshots land in `.context/verify/` (gitignored).

## CI

`.github/workflows/ci.yml` runs on every push/PR to `main`:

- **unit** job: `bun install --frozen-lockfile --ignore-scripts`,
  `bun audit` (must be clean — pin fixes via `overrides` in `package.json`),
  `bun run typecheck`, `bun test`, `bun run build`.
- **CodeQL** (`.github/workflows/codeql.yml`): JavaScript/TypeScript
  security scan on pushes/PRs to `main` and weekly (extractor-only, no
  build). Dependabot opens weekly Bun + GitHub Actions update PRs.
  See [SECURITY_MODEL.md](./SECURITY_MODEL.md) for the full posture.
- **browser** job: matrix over the four Playwright projects above
  (`playwright install --with-deps <engine>`), with traces/screenshots
  uploaded on failure.

## Writing tests for new behavior

- New collection verb → service test (target-only write, unknown-id,
  storage failure) **and** a browser/UI probe through the real UI. A service
  test alone never proves a UI verb exists.
- New model or browser behavior → extend `tests/browser/model-gate.browser.ts`
  expectations per project and the matrix in
  [BROWSERS_AND_MODELS.md](./BROWSERS_AND_MODELS.md).
- Probe must assert the **visible toast** per verb (created / updated /
  deleted / restored; delete toasts carry a working Undo).
