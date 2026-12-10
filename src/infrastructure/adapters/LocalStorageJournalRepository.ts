import { createJournalEntryId, type CreateJournalEntryInput, type JournalEntry } from '../../domain/entities/JournalEntry'
import type { IJournalRepository, SaveResult, StorageResult } from '../../domain/ports/IJournalRepository'
import { STORAGE_KEYS } from '../persistence/keys'
import { sampleEntries } from '../persistence/seed'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** Older saves used a single `link?: string` field — fold it into `links` on read. */
function migrateLinks(entries: (JournalEntry & { link?: string })[]): JournalEntry[] {
  return entries.map(({ link, ...e }) => ({
    ...e,
    links: e.links ?? (link ? [link] : []),
  }))
}

export class LocalStorageJournalRepository implements IJournalRepository {
  loadEntries(): JournalEntry[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ENTRIES)
      return migrateLinks(safeParse<(JournalEntry & { link?: string })[]>(raw, []))
    } catch {
      return []
    }
  }

  saveEntries(entries: JournalEntry[]): StorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.ENTRIES, JSON.stringify(entries))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry> {
    const entries = this.loadEntries()
    const id = createJournalEntryId()
    const now = new Date().toISOString()
    const record: JournalEntry = {
      id,
      title: input.title?.trim() || `Note ${new Date().toLocaleDateString()}`,
      content: input.content.trim(),
      links: (input.links ?? []).map((l) => l.trim()).filter(Boolean),
      mood: input.mood || 'neutral',
      summary: input.summary || '',
      date: input.date || now.slice(0, 10),
      createdAt: now,
    }
    const updated = [record, ...entries]
    const result = this.saveEntries(updated)
    return { data: record, entries: updated, result }
  }

  deleteEntry(id: string): SaveResult<void> {
    const entries = this.loadEntries().filter((e) => e.id !== id)
    const result = this.saveEntries(entries)
    return { entries, result }
  }

  updateEntry(id: string, patch: Partial<JournalEntry>): SaveResult<void> {
    const entries = this.loadEntries().map((e) =>
      e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e,
    )
    const result = this.saveEntries(entries)
    return { entries, result }
  }

  // Drop only the entries — META (the `seeded` flag) must survive so the
  // seeded sample is never resurrected after a clear-all.
  clearAll(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.ENTRIES)
    } catch {
      // noop
    }
  }

  seedSampleData(): JournalEntry[] {
    if (this.loadEntries().length > 0) return this.loadEntries()
    const samples = sampleEntries()
    this.saveEntries(samples)
    return this.loadEntries()
  }

  loadMeta(): Record<string, unknown> {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.META)
      return safeParse<Record<string, unknown>>(raw, {})
    } catch {
      return {}
    }
  }

  saveMeta(meta: Record<string, unknown>): StorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.META, JSON.stringify(meta))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  loadDraft(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.DRAFT) ?? ''
    } catch {
      return ''
    }
  }

  saveDraft(draft: string): StorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT, draft)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  clearDraft(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT)
    } catch {
      // noop
    }
  }
}
