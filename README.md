# nano hub

[![CI](https://github.com/sravan1000/nanohub/actions/workflows/ci.yml/badge.svg)](https://github.com/sravan1000/nanohub/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Bun](https://img.shields.io/badge/bun-1.3.9-fbf0df?logo=bun)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)

**your private memory that quietly grows with you.**

nano hub is a local-first app hub that runs entirely in your browser. Save
links and notes, ask your own notebook questions, turn meetings into tidy
summaries, and export notes as video, slides, or a podcast episode — all
with AI that runs **on this device**. No account, no server, no sync: your
data lives in `localStorage`, and the model you pick downloads once to your
device (or uses your browser's built-in AI) and then answers offline.

![nano hub home](docs/screenshots/home.png)

## The apps

| App | What it does |
| --- | --- |
| **NoteBook** | One unified box — paste a link or a few lines, it keeps every URL, titles the note for you, and keeps a readable summary and action items up to date in the background. Search, star, sort, import/export (JSON/Markdown). |
| **Chat** | Ask your saved notes. Answers cite your own notes and links; every message is editable or deletable, sessions rename, and anything worth keeping saves straight back to the notebook. |
| **Summary** | Talk or paste a meeting transcript. A live transcript builds as you speak, then summaries and action items are filled in for you — saved recordings stay searchable and editable. |
| **Export** | Turn saved notes into a real artifact: an encoded video file, a hand-built `.pptx` deck, or a podcast episode package with timed subtitles — through a scripting → approval → generation → ready board. |

Every collection follows the same back-office contract: full
create/read/update/delete, search/sort/date filtering, a visible toast for
every outcome, and undo on every delete. See [AGENTS.md](./AGENTS.md) §7 for
the per-app verb map.

## Quick start

Prerequisites: [Bun](https://bun.sh) 1.3.9+ (the package manager and test
runner). No environment variables are needed — see [.env.example](./.env.example).

```bash
git clone https://github.com/sravan1000/nanohub.git
cd nanohub
bun install --frozen-lockfile
bun run dev        # http://127.0.0.1:5173
```

Then open the app, go to **Settings → model**, and test a model once. Only a
passing test selects it — see [Browsers & models](#browsers--models) below.

```bash
bun run typecheck  # tsc --noEmit (strict)
bun test           # 554 unit/service/component tests (happy-dom)
bun run build      # vite build + deploy obfuscation → dist/
bun run build:plain  # vite build only, no obfuscation
bun run preview    # serve the production build
```

## Browsers & models

Nothing is preselected. The first time you open an app it asks you to choose
a model, and a model is saved **only after its test passes** on your device
(a failed test keeps any previous selection). The settings page adapts its
recommendation to your browser:

| Browser | Recommended first pick | Also works |
| --- | --- | --- |
| Chrome desktop | Gemini Nano (built-in) or Qwen 1.5B | SmolLM2 mini, Qwen mini, offline basics |
| Edge desktop | Phi-4-mini (built-in prompt API) | SmolLM2 mini, Qwen mini/1.5B, offline basics |
| Chrome / Edge mobile | SmolLM2 mini (~250 MB) | Qwen mini (~380 MB), offline basics |
| Firefox desktop & mobile | SmolLM2 mini | Qwen mini / 1.5B, offline basics |
| Safari desktop & mobile | SmolLM2 mini / offline basics | Qwen mini, offline basics |
| Any other browser | SmolLM2 mini or offline basics | Qwen 1.5B (desktop) |

- **Built-in models** (Gemini Nano in Chrome, Phi-4-mini in Edge) use the
  browser Prompt API when the browser exposes it — zero download beyond what
  the browser already fetched.
- **Downloadable models** (SmolLM2-360M, Qwen2.5-0.5B, Qwen2.5-1.5B via
  Transformers.js/WASM/WebGPU) run anywhere, download once to the browser
  cache, then work offline.
- **Offline basics** needs no download at all: keyword matching over your own
  notes. It's the honest fallback in every browser, including headless CI.

Enabling Gemini Nano in Chrome: `chrome://flags/#optimization-guide-on-device-model`
→ enable *BypassPerfRequirement* and *Enable* → restart, then verify at
`chrome://on-device-internals/`. Mobile Chrome doesn't expose it yet — the
app recommends SmolLM2/Qwen there instead.

Full per-browser matrix, feature support (speech recognition, PWA install),
and model-probe details: **[docs/BROWSERS_AND_MODELS.md](./docs/BROWSERS_AND_MODELS.md)**.

## Architecture

TypeScript + React 19 + MUI 9, organized hexagonal (ports & adapters) so the
domain stays pure and every adapter is swappable:

```
src/
  domain/          pure TS — entities, ports, services. imports nothing outward.
  application/     DI container, React hooks, pure hash router.
  infrastructure/  adapters — localStorage repositories, NanoAdapter (the only
                   place window.LanguageModel / transformers.js live), browser APIs.
  presentation/    MUI components, the four apps, global nav, toasts, theming.
```

Key rules (the full contract is [AGENTS.md](./AGENTS.md)): `domain/` never
imports other layers; presentation only reaches ports via the container;
every write returns `{ ok, error }` and announces itself; deletes are always
undoable. Details and the storage-key map: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**.

## Testing

Three tiers, all in CI:

```bash
bun test               # unit + service + component tests (554, happy-dom)
bun run test:browser   # Playwright: Chromium, Firefox, WebKit, mobile Chromium
bun run verify:e2e     # legacy full-CRUD puppeteer harness (macOS Chrome or $CHROME_PATH)
```

The browser tier proves model usage **per browser engine**: the model gate,
an honestly failing Gemini probe where the Prompt API is absent, a passing
stubbed-Nano probe in Chromium, offline-basics selection everywhere, and a
notebook create → search → delete → undo smoke test through the real UI.
The first run requires downloading the browsers:
`bun run test:browser:install`. More in **[docs/TESTING.md](./docs/TESTING.md)**.

## Deploy

Vercel-ready via the committed [vercel.json](./vercel.json)
(framework: Vite, install: `bun install`, build: `bun run build`,
output: `dist`). Push to GitHub and import the repo, or run `vercel --prod`.
Any static host works too — it's a single-page app with hash routing and a
service-worker app shell for offline reloads (`public/sw.js`).

## Privacy

- No account, no analytics, no network calls for your notes — everything is
  stored in this browser's `localStorage` (single-blob keys per collection;
  the Settings → storage tab shows sizes against the ~5 MB browser quota).
- Downloadable models are fetched once from Hugging Face into the browser
  cache and then run locally; inference never leaves the device.
- Clear-all, delete, and undo cover every collection — deleting in
  the app deletes it here, completely.

- Threat model, CSP/security-header rationale, and supply-chain posture
  (lockfile, `bun audit`, Dependabot, CodeQL): [docs/SECURITY_MODEL.md](./docs/SECURITY_MODEL.md).

## Contributing

Setup, conventions, and the test bar live in [CONTRIBUTING.md](./CONTRIBUTING.md);
[AGENTS.md](./AGENTS.md) is the detailed product/architecture contract every
change follows. Please read both before opening a PR, and check
[CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md). Security reports:
[SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © 2026 sravan1000.
