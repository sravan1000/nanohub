import { toSummaryRecording, type CreateSummaryRecordingInput, type SummaryRecording } from '../../domain/entities/SummaryRecording'
import type { ISummaryRecordingRepository, SummarySaveResult, SummaryStorageResult } from '../../domain/ports/ISummaryRecordingRepository'
import { STORAGE_KEYS } from '../persistence/keys'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function isRecording(value: unknown): value is SummaryRecording {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as SummaryRecording).id === 'string' &&
    typeof (value as SummaryRecording).transcript === 'string'
  )
}

export class LocalStorageSummaryRecordingRepository implements ISummaryRecordingRepository {
  loadRecordings(): SummaryRecording[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SUMMARY_RECORDINGS)
      const parsed = safeParse<unknown[]>(raw, [])
      if (!Array.isArray(parsed)) return []
      return parsed.filter(isRecording)
    } catch {
      return []
    }
  }

  saveRecordings(recordings: SummaryRecording[]): SummaryStorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.SUMMARY_RECORDINGS, JSON.stringify(recordings))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  getRecording(id: string): SummaryRecording | undefined {
    return this.loadRecordings().find((r) => r.id === id)
  }

  createRecording(input: CreateSummaryRecordingInput): SummarySaveResult<SummaryRecording> {
    const recordings = this.loadRecordings()
    const record = toSummaryRecording(input)
    const updated = [record, ...recordings]
    const result = this.saveRecordings(updated)
    return { data: record, recordings: updated, result }
  }

  updateRecording(id: string, patch: Partial<SummaryRecording>): SummarySaveResult<void> {
    const recordings = this.loadRecordings().map((r) =>
      r.id === id ? { ...r, ...patch, id: r.id, updatedAt: new Date().toISOString() } : r,
    )
    const result = this.saveRecordings(recordings)
    return { recordings, result }
  }

  deleteRecording(id: string): SummarySaveResult<void> {
    const recordings = this.loadRecordings().filter((r) => r.id !== id)
    const result = this.saveRecordings(recordings)
    return { recordings, result }
  }

  clearAll(): SummaryStorageResult {
    try {
      localStorage.removeItem(STORAGE_KEYS.SUMMARY_RECORDINGS)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }
}
