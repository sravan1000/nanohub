// CRIT-039 — where-you-were state: last tab per app, the active chat
// thread, and the half-typed composer draft. One slot behind a port so
// presentation/hooks never touch storage directly. Tab values are opaque
// strings here; each app validates against its own tab ids on load.
export interface UiState {
  notebookTab?: string
  chatTab?: string
  summaryTab?: string
  /** Export board tab ('board' | 'create'); `videoTab` below is the
   *  pre-rename slot, still read as a fallback on load. */
  exportTab?: string
  videoTab?: string
  videoDownloadFormat?: string
  chatActiveId?: string
  /** UX-035 — entry id Summary's "Open in NoteBook" deep-links to; consumed once by NoteBook on open. */
  notebookOpenId?: string
  chatDraft?: string
  /** CRIT-083 — last reports filter ('all' | app id), same place-keeping slot. */
  reportsFilter?: string
}

export interface IUiStatePreferences {
  loadUiState(): UiState
  /** ENG-036 — false when storage refused the write (quota/private mode).
   *  Place-keeping callers may ignore it; user-action callers (deep-link
   *  handoffs) must surface the failure instead of pretending it landed. */
  saveUiState(patch: Partial<UiState>): boolean
}
