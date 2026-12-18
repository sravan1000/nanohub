import type { ISummaryDraftRepository, SummaryDraft } from '../../domain/ports/ISummaryDraftRepository'
import { STORAGE_KEYS } from '../persistence/keys'

export class LocalStorageSummaryDraftRepository implements ISummaryDraftRepository {
  loadDraft(): SummaryDraft | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)
      if (!raw) return null
      const parsed = JSON.parse(raw) as Partial<SummaryDraft>
      if (typeof parsed.transcript !== 'string') return null
      return {
        transcript: parsed.transcript,
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        notesTitle: typeof parsed.notesTitle === 'string' ? parsed.notesTitle : '',
      }
    } catch {
      return null
    }
  }

  // CRIT-027 — report quota failures; capture state remains in memory and
  // the UI must say the draft is not saved.
  saveDraft(draft: SummaryDraft): { ok: boolean; error?: string } {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, JSON.stringify(draft))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  clearDraft(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.SUMMARY_DRAFT)
    } catch {
      // noop
    }
  }
}
