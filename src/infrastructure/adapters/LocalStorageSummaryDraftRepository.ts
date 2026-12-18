import type { ISummaryDraftRepository, SummaryDraftEntry } from '../../domain/ports/ISummaryDraftRepository'
import { STORAGE_KEYS } from '../persistence/keys'

/** FEAT-030 — small draft list cap (active + parked); oldest drops off. */
const DRAFT_CAP = 4

function sanitize(raw: unknown): SummaryDraftEntry[] {
  if (!Array.isArray(raw)) return []
  const out: SummaryDraftEntry[] = []
  for (const item of raw as Array<Record<string, unknown>>) {
    if (!item || typeof item.id !== 'string' || !item.id) continue
    if (typeof item.transcript !== 'string') continue
    out.push({
      id: item.id,
      transcript: item.transcript,
      summary: typeof item.summary === 'string' ? item.summary : '',
      notesTitle: typeof item.notesTitle === 'string' ? item.notesTitle : '',
      updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : 0,
    })
  }
  out.sort((a, b) => b.updatedAt - a.updatedAt)
  return out.slice(0, DRAFT_CAP)
}

export class LocalStorageSummaryDraftRepository implements ISummaryDraftRepository {
  loadDrafts(): SummaryDraftEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SUMMARY_DRAFTS)
      if (raw !== null) {
        try {
          return sanitize(JSON.parse(raw))
        } catch {
          return []
        }
      }
      // FEAT-030 migration: the old single-slot draft becomes one list entry.
      const legacyRaw = localStorage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)
      if (!legacyRaw) return []
      try {
        const parsed = JSON.parse(legacyRaw) as Record<string, unknown>
        if (typeof parsed.transcript !== 'string' || !parsed.transcript) return []
        const entry: SummaryDraftEntry = {
          id: 'migrated-legacy',
          transcript: parsed.transcript,
          summary: typeof parsed.summary === 'string' ? parsed.summary : '',
          notesTitle: typeof parsed.notesTitle === 'string' ? parsed.notesTitle : '',
          updatedAt: Date.now(),
        }
        try {
          localStorage.setItem(STORAGE_KEYS.SUMMARY_DRAFTS, JSON.stringify([entry]))
          localStorage.removeItem(STORAGE_KEYS.SUMMARY_DRAFT)
        } catch { /* read-only storage: migration is best-effort, entry still returned */ }
        return [entry]
      } catch {
        return []
      }
    } catch {
      return []
    }
  }

  // CRIT-027 — report quota failures; capture state remains in memory and
  // the UI must say the draft is not saved.
  upsertDraft(entry: SummaryDraftEntry): { ok: boolean; error?: string } {
    try {
      const rest = this.loadDrafts().filter((d) => d.id !== entry.id)
      const next = sanitize([entry, ...rest])
      localStorage.setItem(STORAGE_KEYS.SUMMARY_DRAFTS, JSON.stringify(next))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  deleteDraft(id: string): { ok: boolean; error?: string } {
    try {
      const next = this.loadDrafts().filter((d) => d.id !== id)
      localStorage.setItem(STORAGE_KEYS.SUMMARY_DRAFTS, JSON.stringify(next))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  clearDrafts(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.SUMMARY_DRAFTS)
      localStorage.removeItem(STORAGE_KEYS.SUMMARY_DRAFT)
    } catch {
      // noop
    }
  }
}
