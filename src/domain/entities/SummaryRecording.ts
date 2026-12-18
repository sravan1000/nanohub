// One saved listen in Summary: the CRUD collection behind the `saved`
// tab. The single-slot draft (`ISummaryDraftRepository`) stays the
// in-progress working copy; a recording is what the user deliberately
// saves from it — same split as notebook notes vs its half-written draft.
export type SummaryTemplate = 'free' | 'standup' | 'idea' | '1:1'

export interface SummaryRecording {
  id: string
  title: string
  transcript: string
  summary: string
  /** Decisions & action items extracted from the transcript (bullets, one per line). Optional for saves predating extraction. */
  actionItems?: string
  template: SummaryTemplate
  lang: string
  createdAt: string // ISO
  updatedAt: string // ISO
}

export interface CreateSummaryRecordingInput {
  title?: string
  transcript: string
  summary?: string
  actionItems?: string
  template?: SummaryTemplate
  lang?: string
}

export function createSummaryRecordingId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function toSummaryRecording(input: CreateSummaryRecordingInput): SummaryRecording {
  const now = new Date().toISOString()
  return {
    id: createSummaryRecordingId(),
    title: input.title?.trim() || deriveRecordingTitle(input.transcript),
    transcript: input.transcript.trim(),
    summary: input.summary?.trim() ?? '',
    actionItems: input.actionItems?.trim() ?? '',
    template: input.template ?? 'free',
    lang: input.lang?.trim() || 'en-US',
    createdAt: now,
    updatedAt: now,
  }
}

/** Title made on save: first spoken line, short — never the whole transcript. */
export function deriveRecordingTitle(transcript: string): string {
  const firstLine = transcript
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length > 0)
  if (!firstLine) return 'Listen'
  const words = firstLine.split(/\s+/).filter(Boolean)
  if (words.length > 8) return `${words.slice(0, 8).join(' ')}…`
  return firstLine
}
