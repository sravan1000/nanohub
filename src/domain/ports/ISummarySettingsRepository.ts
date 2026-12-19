// ENG-029 — summary lang + template + handoff behind a port so
// NanoSummary never touches localStorage directly (AGENTS §3).
// CRIT-045 — the write-only share token is gone (nothing ever read it).
export interface ISummarySettingsRepository {
  loadLang(): string
  /** ENG-036 — false when storage refused the write; the caller surfaces
   *  it (a silently un-saved language reverts on next launch). */
  saveLang(lang: string): boolean
  // CRIT-040 — template persists like lang instead of resetting to free.
  loadTemplate(): string
  saveTemplate(template: string): void
  saveHandoff(payload: { text: string; from: string }): void
  loadSilenceTimeoutMs?(): number
  saveSilenceTimeoutMs?(ms: number): boolean
  loadAutoListen?(): boolean
  saveAutoListen?(enabled: boolean): boolean
  loadAutoStartOnTimer?(): boolean
  saveAutoStartOnTimer?(enabled: boolean): boolean
}
