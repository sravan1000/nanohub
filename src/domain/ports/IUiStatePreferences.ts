// CRIT-039 — where-you-were state: last tab per app, the active chat
// thread, and the half-typed composer draft. One slot behind a port so
// presentation/hooks never touch storage directly. Tab values are opaque
// strings here; each app validates against its own tab ids on load.
export interface UiState {
  notebookTab?: string
  chatTab?: string
  summaryTab?: string
  chatActiveId?: string
  chatDraft?: string
}

export interface IUiStatePreferences {
  loadUiState(): UiState
  saveUiState(patch: Partial<UiState>): void
}
