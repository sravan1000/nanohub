# App Registry — the three sub-apps

One line each, with source path. No 4th entry: the hub shell (`App.tsx`, home/explore) is cross-cutting and is tracked under whichever sub-app it most affects.

- notebook — `src/presentation/apps/NoteBook.tsx` (home/add/notes/stats, unified link+note box, starred filter, ask via Nano/keyword fallback)
- chat — `src/presentation/apps/NanoChat.tsx` (home/chat/chats/stats, multi-session rename/delete, no starter session, notebook-aware)
- summary — `src/presentation/apps/NanoSummary.tsx` (home/record/review/stats, live Web Speech transcript → summary → save to notebook, then handoff to chat)

Counts 2026-12-10: notebook 35 added (PROD/UX/ENG/TEST/A11Y/PERF/FEAT-029-033, max *-033); chat 35 added (same ranges); summary 35 added (same ranges). See GLOBAL_PROGRESS 2026-12-10 detail for per-category breakdown.
