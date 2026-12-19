export interface SummaryDraft {
  transcript: string
  summary: string
  notesTitle: string
}

/** FEAT-030 — one parked unsaved listen in the small draft list. */
export interface SummaryDraftEntry extends SummaryDraft {
  id: string
  updatedAt: number
}

export interface ISummaryDraftRepository {
  /** Newest first, capped (adapter enforces the cap). Legacy single draft migrates on first load. */
  loadDrafts(): SummaryDraftEntry[]
  /** Writes report failure (§7) instead of swallowing quota. */
  upsertDraft(entry: SummaryDraftEntry): { ok: boolean; error?: string }
  deleteDraft(id: string): { ok: boolean; error?: string }
  clearDrafts(): void
}
