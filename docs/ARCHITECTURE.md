# Architecture

nano hub is a TypeScript + React 19 + MUI 9 single-page app (Bun + Vite),
organized **hexagonal** (ports & adapters). The domain is pure and knows
nothing about React, the DOM, or storage; every browser capability sits
behind a port with an adapter in `infrastructure/`. [`AGENTS.md`](../AGENTS.md)
is the full contract — this page is the map.

## Layers

```
src/
  domain/            Pure TS. Entities, ports, services. Imports nothing outward.
    entities/        JournalEntry, ChatSession/Message, SummaryRecording,
                     VideoProject, ModelOption, NanoTypes, AppConfig …
    ports/           IJournalRepository, IChatRepository, INanoService,
                     IModelProbe, IModelPreferences, ISpeechRecognizer, …
    services/        JournalService, ChatService, SummaryService,
                     VideoService, ModelService + pure helpers
                     (dateRange, browserDetect, storageUsage, theme …)
  application/       Composition and React-facing glue.
    container.ts     DI composition root (`getContainer()`)
    router.ts        Pure hash → view mapping (the one-router contract)
    hooks/           useJournal, useChat, useVideos, speech/media hooks
  infrastructure/    Adapters implementing ports.
    adapters/        LocalStorage* repositories, NanoAdapter (Prompt API /
                     Summarizer / Transformers.js), SpeechRecognizer,
                     BrowserClipboard, LinkHealthAdapter, renderers …
    persistence/     Storage keys (`keys.ts`)
  presentation/      MUI components and the four apps.
    App.tsx          Hash shell; global nav; model gate; toast host
    apps/            NoteBook, NanoChat, NanoSummary, NanoExport
    components/      AppTabs rail, CreateButton, Toast, ConfirmDialog …
    theme/           appTheme.ts (THEME_TOKENS + createAppTheme)
  main.tsx           Entry; registers the service worker
```

Dependency rule: `domain/` never imports `application/`, `infrastructure/`,
or `presentation/`. Presentation and application hooks reach data only
through ports from `getContainer()` — never repositories directly, never
`window`/`localStorage` directly.

## The model layer

`NanoAdapter` (`INanoService` + `IModelProbe`) is the **only** caller of
`window.LanguageModel` / `window.Summarizer` and the only loader of
Transformers.js pipelines. Session creation is Chrome-shape tolerant
(full options → systemPrompt-only → bare) and streaming replies are read via
`getReader()` with plain `prompt()` fallback, because Chromes without
ReadableStream async iteration otherwise sink every call. Full behavior —
catalog, probes, per-browser matrix — is in
[BROWSERS_AND_MODELS.md](./BROWSERS_AND_MODELS.md).

## Routing

Hash routing with a single source of truth in
[`src/application/router.ts`](../src/application/router.ts):
`resolveViewFromHash` / `viewToHash` cover
`home · apps · reports · settings · notebook · chat · summary · export`
(`#/day1`, `#/day2`, `#/video` are legacy aliases). `App.tsx` initializes
from the hash, has exactly one `hashchange` listener, and every navigation
action sets view **and** hash synchronously. This contract exists because
two racing effects once made the Explore button look dead — see AGENTS.md §2.

## Storage

Single-blob `localStorage` keys per collection (deliberate ceiling decision,
CRIT-006 in AGENTS.md §7), defined in
[`src/infrastructure/persistence/keys.ts`](../src/infrastructure/persistence/keys.ts):

| Key | Contents |
| --- | --- |
| `nano-hub:journal:v1` (+ `:backup:v1`) | Notebook notes |
| `nano-hub:chat:sessions:v1` (+ backup, queue, prefs) | Chat sessions/messages, offline queue |
| `nano-hub:summary:recordings:v1`, `…:drafts:v1` | Summary recordings + working drafts (cap 4) |
| `nano-hub:video:v1` | Export projects (video/ppt/podcast) |
| `nano-hub:model:v1` | Selected model id — written only by a passing probe |
| `nano-hub:theme:v1`, `nano-hub:nav:v1`, `nano-hub:ui:v1` | Appearance, nav position, per-app UI state |

Apps hand off via `nano-hub:handoff:v1` (e.g. Summary → Chat, Chat → Notebook).
Every write returns `{ ok, error }`; quota failures surface as plain-language
errors and never as fake success. Settings → storage meters each collection
against the ~5 MB browser quota.

## CRUD contract

Every user-owned collection ships the same four verbs through the same
layers — port `load/create/update/delete/clearAll`, matching service/hook
names, labelled UI actions, a CREATE button in the sticky app rail,
search/sort/date-range lists, toasts per verb, and undo on every delete.
The per-collection verb map is the table in AGENTS.md §7; adding a
collection means adding its row there in the same change.

## Theming & PWA

Appearance (light/dark/system, default dark) resolves in pure
`domain/services/theme.ts`, persists via `IThemePreferences`, and stamps
`data-theme` on `<html>`; `index.html` carries a pre-paint boot script so
there's no flash. MUI tokens in `presentation/theme/appTheme.ts` mirror the
CSS custom properties (kept in sync by `contrast.test.ts`).

`public/sw.js` (cache `nano-hub-shell-v6`) caches the app shell and hashed
assets so offline reloads boot cleanly; bump the cache name whenever the
shell changes. The web app manifest (`public/manifest.webmanifest`) makes
the hub installable on desktop and mobile.

## Build & deploy

- `bun run build` = `vite build` + `scripts/obfuscate.mjs` (deploy-only
  deterrent; `build:plain` skips it). No source maps in production.
- [`vercel.json`](../vercel.json) is the deploy config: Vite framework,
  `bun install`, `bun run build`, output `dist`. Any static host works —
  hash routing needs no rewrites.
- `@/` aliases to `src/` in `vite.config.ts`; Transformers.js is excluded
  from dev pre-bundling so Vite doesn't try to optimize its WASM runtime.
