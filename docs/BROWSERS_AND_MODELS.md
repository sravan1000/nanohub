# Browsers & models

nano hub thinks with a model **you** pick. Nothing is preselected: the apps
stay behind a “first, choose your model” gate until a model passes a real
test **on your device** (Settings → model → Select). A failed test keeps any
previously selected model untouched and selects nothing. The selected
model's tile becomes a disabled status marker — it never re-tests, so a
transient failure can't strand a working setup.

![Settings → model, showing the catalog with a recommended badge for this browser](screenshots/settings-model.png)

This page is the ground truth for what runs where. The catalog lives in
[`src/domain/entities/Models.ts`](../src/domain/entities/Models.ts),
browser detection in
[`src/domain/services/browserDetect.ts`](../src/domain/services/browserDetect.ts),
and probing/execution in
[`NanoAdapter`](../src/infrastructure/adapters/NanoAdapter.ts) — the only
file that touches `window.LanguageModel`, `window.Summarizer`, or
Transformers.js.

## Model catalog

| id | Title in settings | Runs where | Download | How it's tested before selection |
| --- | --- | --- | --- | --- |
| `gemini-nano` | gemini nano | Chrome desktop builds exposing the Prompt API (`window.LanguageModel`) | Browser-managed | `availability()` → session create → sanity `prompt()` reply |
| `edge-phi` | phi-4-mini (edge) | Microsoft Edge desktop (same Prompt API shape) | Browser-managed | Same Prompt API probe, labelled Phi-4-mini |
| `firefox-ai` | firefox built-in ai | Firefox builds exposing a LanguageModel API or the `browser.trial.ml` engine check | Browser/extension-managed | Availability check; if neither surface exists the probe fails honestly with “pick smollm2 mini or qwen mini…” and selects nothing |
| `smollm2-360m` | smollm2 mini | Any browser — Transformers.js `onnx-community/SmolLM2-360M-Instruct` | ~250 MB once, then offline | Real pipeline load (first test downloads weights; progress % shows on the tile) + generation sanity check |
| `qwen2.5-0.5b` | qwen mini | Any browser — `onnx-community/Qwen2.5-0.5B-Instruct` | ~380 MB once, then offline | Same pipeline probe |
| `qwen2.5-1.5b` | qwen | Any browser, desktop preferred — `onnx-community/Qwen2.5-1.5B-Instruct` | ~950 MB once, then offline | Same pipeline probe |
| `offline-basics` | offline basics | Everywhere, instantly | None | Real keyword engine run over sample notes |

Downloadable-model loading tries, in order: WebGPU `q4f16` → WebGPU `q4` →
WASM `q4` (WASM-only when `navigator.gpu` is absent). Inference calls race a
timeout (default 120 s, load/download excluded) and always settle into the
keyword/excerpt fallbacks on failure — a slow device degrades to offline
basics behavior, never to a hang or an error wall. With a Transformers.js
model selected, summaries go through the prompt path, **never** Chrome's
Summarizer API; the Summarizer is only used for summary text when a built-in
model is selected, and action-item extraction always goes through `prompt()`.

## Per-browser matrix

Recommendations come from `detectBrowserProfile()` (user-agent based) and
are shown on Settings → model as a note plus a “recommended” badge.

| Browser | Built-in AI exposed to pages | Recommended order | Notes |
| --- | --- | --- | --- |
| Chrome desktop | Gemini Nano Prompt API (when enabled, see below) + Summarizer API | `gemini-nano`, `qwen2.5-1.5b` | Also the reference for live speech recognition. |
| Edge desktop | Phi-4-mini via Prompt API | `edge-phi`, `smollm2-360m` | Probe labels itself Phi-4-mini when the profile is Edge. |
| Chrome mobile (Android/iOS) | No Gemini Nano for web pages yet | `smollm2-360m`, `qwen2.5-0.5b` | Keep the tab open during the one-time download; then fully offline. |
| Edge mobile | No built-in model exposed yet | `smollm2-360m`, `qwen2.5-0.5b` | Same download-once flow as Chrome mobile. |
| Firefox desktop | Built-in ML not exposed to regular pages in stable builds | `smollm2-360m`, `qwen2.5-0.5b`, `qwen2.5-1.5b` | `firefox-ai` probe checks LM/`browser.trial.ml` and fails honestly otherwise. |
| Firefox mobile (incl. FxiOS) | Same as desktop | `smollm2-360m`, `qwen2.5-0.5b` | WebGPU/WASM path in-page. |
| Safari desktop | No Prompt API | `smollm2-360m`, `qwen2.5-0.5b` | Runs via Transformers.js (WebGPU where available, else WASM). |
| Safari mobile | No Prompt API | `smollm2-360m`, `offline-basics` | Offline basics is the zero-download safe pick. |
| Other / in-app webviews | Unknown | `smollm2-360m`, then `qwen2.5-1.5b` (desktop) | Falls back to recommendations by device class. |

In every browser, `offline-basics` is selectable and lifts the model gate:
the model paths step aside and callers land on keyword matching over your
own notes/links (Chat answers cite your notes; Notebook/Summary use
excerpt/keyword fallbacks). This is also exactly what headless CI exercises.

## Feature support by browser

| Capability | Chrome/Edge desktop | Chrome/Edge mobile | Firefox | Safari |
| --- | --- | --- | --- | --- |
| Built-in Prompt API | ✅ (version/flag dependent) | ❌ | ⚠️ probe-only, usually absent | ❌ |
| Transformers.js models (SmolLM2/Qwen) | ✅ WebGPU → WASM | ✅ | ✅ | ✅ |
| Summarizer API (summary text only) | ✅ Chromium | ❌ | ❌ | ❌ |
| Live speech recognition (`SpeechRecognition`/`webkitSpeechRecognition`) | ✅ | ✅ (Android Chrome best) | ❌ — paste text instead | ⚠️ prefixed API where present; paste always works |
| Text-to-speech (podcast playback) | ✅ | ✅ | ✅ | ✅ |
| PWA install + offline reload (service worker shell) | ✅ | ✅ | ✅ desktop/Android | ✅ “Add to Home Screen” |
| Wake lock / media session (long listens) | ✅ | ✅ | ⚠️ partial | ⚠️ partial |

Speech note: the Summary record surface needs live recognition only for
hands-free listening; pasting or typing a transcript works identically in
every browser (the insights worker, saving, and export don't care how the
text arrived).

## Enabling Gemini Nano (Chrome desktop)

1. Open `chrome://flags/#optimization-guide-on-device-model`.
2. Enable **BypassPerfRequirement** and **Enable**, then restart Chrome.
3. Verify at `chrome://on-device-internals/` that the model is present.
4. In nano hub: Settings → model → **Select** on *gemini nano*. The probe
   runs a real availability + create + prompt round-trip before anything is
   saved (key `nano-hub:model:v1`).

If the probe fails — flagged off, low-end hardware, headless CI — nothing is
selected and the tile shows the failure reason. Pick *offline basics* to use
the apps immediately, or a downloadable model for generative answers anywhere.

## How selection persists

- Storage key `nano-hub:model:v1` via `IModelPreferences` →
  `LocalStorageModelPrefs`. Unknown stored ids fail closed to “no model”
  (`normalizeModelId`).
- Only `ModelService.testAndSelect` writes it, and only after a passing probe.
- Switching models re-tests the new one first; your notes/chats/recordings
  are model-independent and survive every switch.

## Testing this matrix

`bun run test:browser` (Playwright) covers each engine in
[`tests/browser/`](../tests/browser):

- **Chromium desktop** — with `window.LanguageModel` stubbed, the Gemini
  Nano tile passes its probe, selects, and persists; without the stub, the
  same tile fails honestly and selects nothing.
- **Firefox / WebKit** — no Prompt API exists, so the suite asserts the
  honest-failure path, the per-browser recommendation note, list rendering,
  and a passing *offline basics* selection that lifts the gate.
- **Mobile Chromium (Pixel)** — asserts the “Gemini Nano is not available on
  mobile Chrome yet” guidance and mobile-first recommendations.
- **All engines** — notebook create → search → delete → undo smoke with
  offline basics seeded.

Run them locally: `bun run test:browser:install` once, then
`bun run test:browser`. See [TESTING.md](./TESTING.md).
