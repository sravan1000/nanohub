// ENG-029 — summary lang + share + handoff behind a port so
// NanoSummary never touches localStorage directly (AGENTS §3).
export interface ISummarySettingsRepository {
  loadLang(): string
  saveLang(lang: string): void
  saveHandoff(payload: { text: string; from: string }): void
  saveShare(token: string): void
}
