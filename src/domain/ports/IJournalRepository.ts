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

export interface IJournalRepository {
  loadEntries(): JournalEntry[]
  saveEntries(entries: JournalEntry[]): StorageResult
  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry>
  deleteEntry(id: string): SaveResult<void>
  updateEntry(id: string, patch: Partial<JournalEntry>): SaveResult<void>
  clearAll(): void
  seedSampleData(): JournalEntry[]
  loadMeta(): Record<string, unknown>
  saveMeta(meta: Record<string, unknown>): StorageResult
  loadDraft(): string
  saveDraft(draft: string): StorageResult
  clearDraft(): void
}
