export type ChatDensity = 'full' | 'compact'

// ENG-029 — chat density + cross-app handoff behind a port so NanoChat
// never touches localStorage directly.
export interface IChatPrefs {
  loadDensity(): ChatDensity
  saveDensity(d: ChatDensity): void
  // CRIT-040 — "use notebook" is privacy-relevant; it persists like
  // density instead of silently reverting to on every visit.
  loadWithNotebook(): boolean
  saveWithNotebook(on: boolean): void
  consumeHandoff(): string | null
  onHandoff(cb: (text: string) => void): () => void
}
