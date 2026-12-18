// ENG-029 — summary lang + template + handoff behind a port so
// NanoSummary never touches localStorage directly (AGENTS §3).
// CRIT-045 — the write-only share token is gone (nothing ever read it).
export interface ISummarySettingsRepository {
  loadLang(): string
  saveLang(lang: string): void
  // CRIT-040 — template persists like lang instead of resetting to free.
  loadTemplate(): string
  saveTemplate(template: string): void
  saveHandoff(payload: { text: string; from: string }): void
}
