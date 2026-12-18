import type { CreateSummaryRecordingInput, SummaryRecording } from '../entities/SummaryRecording'

// CRUD verbs mirror IJournalRepository/IChatRepository so every app's
// collection reads the same way: load (list) / get (single) / create /
// update / delete / clearAll, writes reporting { ok, error } upward.
export interface SummaryStorageResult {
  ok: boolean
  error?: string
}

export interface SummarySaveResult<T> {
  data?: T
  recordings: SummaryRecording[]
  result: SummaryStorageResult
}

export interface ISummaryRecordingRepository {
  loadRecordings(): SummaryRecording[]
  saveRecordings(recordings: SummaryRecording[]): SummaryStorageResult
  getRecording(id: string): SummaryRecording | undefined
  createRecording(input: CreateSummaryRecordingInput): SummarySaveResult<SummaryRecording>
  updateRecording(id: string, patch: Partial<SummaryRecording>): SummarySaveResult<void>
  deleteRecording(id: string): SummarySaveResult<void>
  clearAll(): SummaryStorageResult
}
