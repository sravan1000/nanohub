# App Registry — the three sub-apps

One line each, with source path. No 4th entry: the hub shell (`App.tsx`, home/explore) is cross-cutting and is tracked under whichever sub-app it most affects.

- notebook — `src/presentation/apps/NoteBook.tsx` (home/add/notes/stats, unified link+note box, starred filter, ask via Nano/keyword fallback; detail edits title/note/summary with link re-derive, bulk delete — full CRUD per AGENTS.md §7)
- chat — `src/presentation/apps/NanoChat.tsx` (home/chat/chats/stats, multi-session rename/delete, no starter session, notebook-aware; any-message edit/delete + clear-all — full CRUD per AGENTS.md §7)
- summary — `src/presentation/apps/NanoSummary.tsx` (home/record/review/saved/stats, live Web Speech transcript → summary → save recording or to notebook, then handoff to chat; recordings lifecycle save/open/rename/delete — full CRUD per AGENTS.md §7)

Counts 2026-12-10: notebook 35 added (PROD/UX/ENG/TEST/A11Y/PERF/FEAT-029-033, max *-033); chat 35 added (same ranges); summary 35 added (same ranges). See GLOBAL_PROGRESS 2026-12-10 detail for per-category breakdown.
