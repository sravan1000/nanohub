# Security policy

## Reporting a vulnerability

Please report security issues privately through GitHub's
**Report a vulnerability** flow on the repository's **Security** tab
(Repository → Security → Advisories → *Report a vulnerability*). That opens a
private advisory with the maintainers. Do not open a public issue for a
suspected vulnerability, and do not attach exploit details to a public PR.

If private reporting is unavailable in your fork, open a minimal public
issue saying you have a security report to share — without details — and a
maintainer will arrange a private channel.

## What to include

- Affected area (app, adapter, storage key, or build/deploy config)
- Steps to reproduce, and the browser + selected model if relevant
- Impact: what data or capability is exposed, and how

## Scope notes for this project

nano hub is a local-first static app: there is no server, account system, or
network data path for user content. User data lives in the browser's
`localStorage`; downloadable models are fetched from Hugging Face into the
browser cache and run on-device. Maintainers weigh reports against that
model — e.g. build-output obfuscation (`scripts/obfuscate.mjs`) is a
casual-copying deterrent only and is **not** a security boundary; code that
runs in the browser can always be read via DevTools.

## Supported versions

| Version | Supported |
| --- | --- |
| Latest `main` | ✅ |
| Older commits / forks | ❌ |

Fixes land on `main` only; cherry-pick to your fork if needed. The app's
threat model and deployed hardening (CSP, headers) are documented in
[docs/SECURITY_MODEL.md](./docs/SECURITY_MODEL.md).
