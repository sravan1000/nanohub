# Global Discovery — Cross-cutting findings

Findings that affect more than one sub-app or the hub shell. Append-only.

---

- [ ] GLOBAL-001: The three sub-apps duplicate the appbar + AppTabs boilerplate (identical `g-appbar g-appbar-centered` / `AppHelp` / `AppTabs` wiring in NoteBook/NanoChat/NanoSummary) — a shared `AppShell` component carrying this pattern once would keep every app's standalone-brand rule without triplicated JSX.
  - Problem: three appbar blocks have already drifted (chat uses `g-right-tight`, others don't); changing back-button or `i` placement needs three edits.
  - Solution: extract the appbar + tab-rail wrapper behind a single component in `presentation/components/`, keeping each app's own title/help wiring as props.
  - User impact: Low. Priority: Low. Status: Identified.

- [ ] GLOBAL-002: No `ChatService` or `useChat` tests exist while `JournalService` has coverage — chat regressions (title truncation, session CRUD, fallback paths) can land undetected.
  - Problem: `src/domain/services/ChatService.ts` and `src/application/hooks/useChat.ts` have zero tests; `JournalService.test.ts` exists as a pattern to copy.
  - Solution: add service-level tests for `sendInSession` (success/fallback/not-found), `makeSessionTitle`, and session CRUD mirroring the existing memory-repo pattern.
  - User impact: Medium. Priority: High. Status: Identified.

- [ ] GLOBAL-003: The Nano fallback message is inconsistent across apps (`From your notes` vs `On-device Nano isn't downloaded yet` vs silent slice) and no app explains why a fallback happened when Nano *is* available.
  - Problem: `askMemory`/`prompt`/`summarize` each fall back differently; users can't tell "you're on local mirror" from "Nano failed".
  - Solution: surface `status.message` from `INanoService.checkStatus()` on hover/tap of the fallback label in every app, with one shared fallback style.
  - User impact: Medium. Priority: Medium. Status: Identified.

- [ ] GLOBAL-004: `AppHelp` copy says `On-device AI — Google Nano (Chrome Built-in)` while AGENTS.md forbids dev jargon (`On-device`, model names) in user faces; the modal is one of the few user-visible spots still carrying it.
  - Problem: `AppHelp.tsx` help-list-simple leaks `On-device AI`, `Google Nano`, `Chrome Built-in`.
  - Solution: reword to the user-perspective voice used elsewhere (`today • made for you`, `quiet & private — stays on your device`) and grep-gate it in pre-push.
  - User impact: Low. Priority: Medium. Status: Identified.

- [ ] GLOBAL-005: `StatsPanel` bars are derived ad-hoc per app (notebook recomputes link/note ratios, chat recomputes longest/active, summary recomputes words/minutes) — no shared bar semantics, and summary's `words` bar (`words/10` capped at 100) saturates at 100 words.
  - Problem: each app divides by a different denominator, so bar percentages aren't comparable and summary's is meaningless above 100 words.
  - Solution: define one bar contract in `StatsPanel` (caller supplies 0–100 with a labeled denominator) and re-derive summary's bar from minutes-of-talk.
  - User impact: Low. Priority: Low. Status: Identified.
