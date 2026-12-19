# Security model & threat model

nano hub is a local-first static app: no server, no accounts, no analytics.
Your notes, chats, recordings, and exports live in this browser's
`localStorage`; AI runs on-device (browser built-in model or a downloadable
Transformers.js model). That shape removes whole classes of bugs (no auth,
no API, no server-side data) and concentrates risk in a few places — this
page names them and the defenses in place. For reporting a vulnerability,
see [SECURITY.md](../SECURITY.md).

## Assets & trust boundaries

| Asset | Where it lives | Who can reach it |
| --- | --- | --- |
| Notes, chats, recordings, exports | `localStorage` single-blob keys (browser profile) | Any script running in the page; anyone with device/profile access |
| Microphone (meeting listen) | Browser permission prompt | SpeechRecognition only while recording |
| Downloadable model weights | Browser cache, fetched once from Hugging Face over HTTPS | Hugging Face CDN (integrity rests on TLS + the model repo) |
| Outbound requests you trigger | Link-check HEAD fetches; model downloads | The linked host learns your IP/UA and that you checked that URL |

Untrusted input crosses into the app as: pasted/typed text, imported
notebook JSON, uploaded/pasted transcripts, and files written by older app
versions already in `localStorage`. All of it is treated as hostile until
rendered or exported safely.

## Threats & defenses

**Stored XSS (highest priority — any script in the page can read all local data).**

- All user text renders as React text nodes. There are no
  `dangerouslySetInnerHTML` / `innerHTML` sinks in `src/` (only same-origin
  service-worker `postMessage` for update prompts).
- Content Security Policy (below) locks `script-src` to `'self'` plus the
  hashed inline theme-boot script, so even a hypothetical markup-injection
  bug can't execute script.
- `frame-ancestors 'none'` + `X-Frame-Options: DENY` prevent clickjacking
  embeds of the app.

**Dangerous URL schemes becoming clickable hrefs.**

- Link derivation from text only keeps http(s) URLs (`allUrlsInText`).
- The import boundary allowlists http(s) (`safeImportLinks`, CRIT-046):
  `javascript:`, `data:`, `file:`, and protocol-relative entries are dropped.
- The storage-load migration applies the same allowlist, and the detail
  view re-checks at render time — a non-http(s) stored "link" renders as
  plain text with no href and no link-check fetch. Covered by unit tests in
  `LocalStorageJournalRepository.test.ts`.

**Injection into generated files (`.pptx`, video HTML, downloads).**

- PPTX slide XML escapes `& < > " '` and strips C0 control characters that
  XML 1.0 forbids (a raw one makes PowerPoint offer a "repair" — the deck
  is treated as corrupt). See `Pptx.ts` `esc()` and its tests.
- The downloadable HyperFrames composition escapes every user string
  (`escapeHtml`) before interpolation; scene ids are generated `[a-z0-9]`.
- Filenames derive from slugs/internal builders (`downloadAnchor.ts`),
  never raw user paths.

**Supply chain.**

- `bun.lock` is committed; CI installs with `--frozen-lockfile
  --ignore-scripts` (no dependency in this tree needs an install script —
  verified — so CI executes no third-party lifecycle scripts).
- `bun audit` runs in CI and is currently clean. Transitive advisories are
  pinned off via `overrides` in `package.json` (minimatch, zod) rather than
  waiting on parent packages. Run `bun audit` locally before submitting.
- Dependabot (`.github/dependabot.yml`) opens weekly update PRs for Bun
  packages and GitHub Actions; workflow actions are pinned by commit SHA
  with the version tag in a trailing comment.
- CodeQL (`.github/workflows/codeql.yml`) scans pull requests, pushes to
  `main`, and weekly.

**Service worker & caching.**

- Navigation is network-first with cache fallback; hashed `/assets/` are
  `immutable` (Vercel header), `sw.js` itself is `no-cache`, and the cache
  name is bumped whenever the shell changes (see `public/sw.js` history
  comments) so stale shells purge on update.

**Model weights & inference.**

- Weights download over HTTPS from Hugging Face into the browser cache and
  run sandboxed in the tab (WASM/WebGPU). A broken or hostile weight set
  can at worst produce wrong answers: probes run before selection,
  inference races a timeout, and every failure settles into the
  keyword/excerpt fallback instead of executing anything downloaded.
- Built-in models (Chrome/Edge/Firefox Prompt APIs) are the browser
  vendor's responsibility; the app only calls the documented APIs.

**Privacy of triggered network calls.**

- Link check is explicit, per-link, and detail-view only (never on list
  render): a HEAD request with `credentials: 'omit'` and a 5 s abort,
  http(s) only (`LinkHealthAdapter`). It reveals your IP/UA to that host —
  don't check links you wouldn't visit.
- Everything else stays on-device. `Referrer-Policy: no-referrer` keeps
  the app URL out of outbound requests.

## Content Security Policy

Served by `vercel.json` (copy these headers verbatim on any other HTTPS
host — see `docs/ARCHITECTURE.md` deploy notes). Directives worth knowing:

- `script-src 'self' 'wasm-unsafe-eval' 'sha256-…'` — the hash covers the
  inline pre-paint theme boot script in `index.html`. **If you edit that
  script, recompute the hash** or the browser will block it (the app stays
  usable — the theme falls back to the OS preference — but the boot script
  silently no-ops):
  `node -e "const fs=require('fs'),c=require('crypto');const h=fs.readFileSync('index.html','utf8');console.log('sha256-'+c.createHash('sha256').update(h.match(/<script>([\s\S]*?)<\/script>/)[1],'utf8').digest('base64'))"`
  then update the hash in `vercel.json`.
- `style-src 'self' 'unsafe-inline'` — MUI/emotion inject runtime styles.
- `connect-src 'self' blob: data: https:` — model-weight CDNs redirect to
  signed hosts, and link checks fetch user-saved https URLs on demand.
  Script/img/object sources stay locked regardless.
- `worker-src 'self' blob:` + `media-src blob:` — Transformers.js workers
  and playback of locally generated export files.
- `Permissions-Policy: microphone=(self), camera=(), …` — speech features
  keep working; everything else is denied to embeds and the page alike.

## Known limitations (honest list)

- `localStorage` is not encrypted at rest; device/profile access means data
  access. The build obfuscator (`scripts/obfuscate.mjs`) is a
  casual-copying deterrent only — never a security boundary.
- XSS resistance is layered (React escaping + allowlists + CSP) but a
  future unsafe sink reopens it; CodeQL and review must keep the "no
  innerHTML sinks" invariant.
- Model quality/safety of downloadable weights belongs to upstream (Hugging Face
  repos pinned in `NanoAdapter.ts`); the app constrains prompts to your own
  notes and falls back honestly when a model misbehaves.

## Repository settings checklist (maintainers)

Enable on GitHub (fork owners: same list): private vulnerability reporting,
Dependabot alerts + security updates, and secret scanning with push
protection. The committed workflows above complement — not replace — those
settings.
