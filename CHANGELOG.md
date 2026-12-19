# Changelog

All notable changes to nano hub are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Open-source release prep: MIT `LICENSE`, rewritten `README.md`,
  `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, issue/PR templates,
  and GitHub Actions CI (typecheck + unit tests + build, plus a Playwright
  browser matrix).
- Cross-browser test suite (`tests/browser/`, `playwright.config.ts`):
  Chromium, mobile Chromium, Firefox, and WebKit projects proving per-engine
  model usage — the Gemini Nano probe path with a stubbed Prompt API, honest
  probe failure where the API is absent, per-browser recommendations, and
  offline-basics selection lifting the model gate in every engine.
  Run with `bun run test:browser`.
- Documentation: `docs/BROWSERS_AND_MODELS.md` (per-browser capability and
  model matrix), `docs/ARCHITECTURE.md`, `docs/TESTING.md`, `.env.example`,
  and README screenshots under `docs/screenshots/`.
- `bun run build:plain` script (Vite build without deploy obfuscation).
- Security hardening: Content-Security-Policy and security headers in
  `vercel.json`, Dependabot + CodeQL workflows, SHA-pinned CI actions,
  `--ignore-scripts` installs, a `bun audit` CI gate, `overrides` pinning
  transitive minimatch/zod advisories to fixed versions (audit clean), and
  a threat model in `docs/SECURITY_MODEL.md`.

### Fixed

- Stored-link href safety: the storage-load migration now applies the
  http(s) allowlist (`safeImportLinks`) to legacy and stored links, and the
  note detail view renders any non-http(s) entry as plain text instead of
  a clickable href (no link-check fetch either). PPTX export strips
  XML-1.0-forbidden control characters instead of emitting raw bytes that
  make decks unreadable.
- Legacy e2e harness (`scripts/verify-e2e.mjs`): create-flow expectations now
  match the current lands-on-notes-list contract; the note-detail open step
  scopes its selector to the row (a global `Open …` match hit the hidden
  mobile-nav drawer trigger); Chrome path is overridable via `CHROME_PATH`
  for non-macOS machines. Harness passes 77/77.

## [1.0.0]

- Initial release: NoteBook, Chat, Summary, and Export apps with on-device
  model selection (Gemini Nano, Edge Phi-4-mini, Firefox built-in AI probe,
  downloadable SmolLM2/Qwen models, offline basics), full CRUD with undo on
  every collection, PWA shell, and light/dark themes.
