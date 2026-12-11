export type ChatDensity = 'full' | 'compact'

// ENG-029 — chat density + cross-app handoff behind a port so NanoChat
// never touches localStorage directly.
export interface IChatPrefs {
  loadDensity(): ChatDensity
  saveDensity(d: ChatDensity): void
  consumeHandoff(): string | null
  onHandoff(cb: (text: string) => void): () => void
}
