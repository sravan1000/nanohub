import type { CreateJournalEntryInput, JournalEntry } from '../entities/JournalEntry'

export interface StorageResult {
  ok: boolean
  error?: string
}

export interface SaveResult<T> {
  data?: T
  entries: JournalEntry[]
  result: StorageResult
}

/** Load diagnostic for the journal blob (CRIT-025): corrupt primary bytes
 *  are recovered from the last-good backup when one exists, and surfaced
 *  here instead of silently rendering as an empty notebook. */
export interface JournalLoadMeta {
  corrupt: boolean
  recovered: boolean
  hadBackup: boolean
}

export interface IJournalRepository {
  loadEntries(): JournalEntry[]
  getLoadMeta(): JournalLoadMeta
  saveEntries(entries: JournalEntry[]): StorageResult
  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry>
  deleteEntry(id: string): SaveResult<void>
  updateEntry(id: string, patch: Partial<JournalEntry>): SaveResult<void>
  // CRUD parity with IChatRepository.clearAll: writes report failure
  // instead of the old void swallow (callers verify via the result).
  clearAll(): StorageResult
  seedSampleData(): JournalEntry[]
  loadMeta(): Record<string, unknown>
  saveMeta(meta: Record<string, unknown>): StorageResult
  loadDraft(): string
  saveDraft(draft: string): StorageResult
  clearDraft(): void
}
