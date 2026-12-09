export interface SummaryDraft {
  transcript: string
  summary: string
  notesTitle: string
}

export interface ISummaryDraftRepository {
  loadDraft(): SummaryDraft | null
  saveDraft(draft: SummaryDraft): void
  clearDraft(): void
}
