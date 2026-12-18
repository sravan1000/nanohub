export interface SummaryDraft {
  transcript: string
  summary: string
  notesTitle: string
}

export interface ISummaryDraftRepository {
  loadDraft(): SummaryDraft | null
  /** CRIT-027 — writes report failure (§7) instead of swallowing quota. */
  saveDraft(draft: SummaryDraft): { ok: boolean; error?: string }
  clearDraft(): void
}
