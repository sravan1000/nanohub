import type { INanoService } from '../ports/INanoService'
import type { ISummaryRecordingRepository } from '../ports/ISummaryRecordingRepository'
import type { NanoState, SummarizeOptions } from '../entities/NanoTypes'
import type { CreateSummaryRecordingInput, SummaryRecording } from '../entities/SummaryRecording'
import { extractActionItems, sampleBatches } from './summaryHelpers'

/** Characters of head excerpt a failed Nano summarize degrades to. */

/** CRIT-035 — the one transcript cap at the service boundary: every
 *  entry surface (record, review, paste, upload, dictation) applies
 *  this, and over-cap input is announced instead of silently cut.
 *  Drill-down reads inside the model paths use smaller named windows
 *  (translate/extract/preview) — those never truncate the stored
 *  transcript, they only bound one model call. */

/** What one model resolve may see: head+tail with an explicit
 *  `[middle omitted]` marker rather than a silent slice. */

export interface SummaryResolution {
  summary: string
  fallback: boolean
  /** Why the fallback happened, when it did (mapped user-facing reason). */
  status?: NanoState
}

/**
 * Summary resolution: a failed Nano call still yields a head excerpt —
 * never an error, never a throw — so the UI always has something to show.
 * The resolution carries the Nano state behind a fallback so the UI can
 * explain it in plain words.
 */
/** Max chunks one resolve sends to the model (sampled evenly, first/last kept). */
export const MAX_RESOLVE_CHUNKS = 4

export function dedupeRepeatedWords(text: string): string { return text.replace(/\b(\w+)( \1\b)+/gi, '$1') }
export function chunkTextByWords(text: string, chunkWords = 900): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  for (let i = 0; i < words.length; i += chunkWords) {
    chunks.push(words.slice(i, i + chunkWords).join(' '))
  }
  return chunks.length ? chunks : [text]
}

export class SummaryService {
  // Recordings repo is optional so summarize-only callers/tests keep the
  // old one-arg construction; CRUD methods fail loudly without it.
  constructor(
    private readonly nano: INanoService,
    private readonly recordingsRepo?: ISummaryRecordingRepository,
  ) {}

  private requireRecordingsRepo(): ISummaryRecordingRepository {
    if (!this.recordingsRepo) throw new Error('Summary recordings are not configured')
    return this.recordingsRepo
  }

  loadRecordings(): SummaryRecording[] {
    return this.requireRecordingsRepo().loadRecordings()
  }

  getRecording(id: string): SummaryRecording | undefined {
    return this.requireRecordingsRepo().getRecording(id)
  }

  createRecording(input: CreateSummaryRecordingInput): { recording: SummaryRecording; recordings: SummaryRecording[]; ok: boolean; error?: string } {
    const { data, recordings, result } = this.requireRecordingsRepo().createRecording(input)
    return { recording: data!, recordings, ok: result.ok, error: result.error }
  }

  updateRecording(id: string, patch: Partial<SummaryRecording>): { recordings: SummaryRecording[]; ok: boolean; error?: string } {
    const { recordings, result } = this.requireRecordingsRepo().updateRecording(id, patch)
    return { recordings, ok: result.ok, error: result.error }
  }

  deleteRecording(id: string): { recordings: SummaryRecording[]; ok: boolean; error?: string } {
    const { recordings, result } = this.requireRecordingsRepo().deleteRecording(id)
    return { recordings, ok: result.ok, error: result.error }
  }

  // CRIT-036 — undo restores through the service, never the repo from
  // presentation: re-insert snapshot rows by id, merging so anything
  // saved in the meantime survives.
  restoreRecordings(snapshot: SummaryRecording[]): { recordings: SummaryRecording[]; ok: boolean; error?: string } {
    const repo = this.requireRecordingsRepo()
    const current = repo.loadRecordings()
    const currentIds = new Set(current.map((r) => r.id))
    const missing = snapshot.filter((r) => !currentIds.has(r.id))
    if (missing.length === 0) return { recordings: current, ok: true }
    const merged = [...missing, ...current]
    const r = repo.saveRecordings(merged)
    return { recordings: merged, ok: r.ok, error: r.error }
  }

  clearAllRecordings(): { recordings: SummaryRecording[]; ok: boolean; error?: string } {
    const repo = this.requireRecordingsRepo()
    const result = repo.clearAll()
    return { recordings: result.ok ? [] : repo.loadRecordings(), ok: result.ok, error: result.error }
  }

  filterRecordings(recordings: SummaryRecording[], query: string): SummaryRecording[] {
    if (!query.trim()) return recordings
    const q = query.toLowerCase()
    return recordings.filter((r) =>
      `${r.title} ${r.transcript} ${r.summary} ${r.actionItems ?? ''}`.toLowerCase().includes(q),
    )
  }

  /**
   * The save-time worker: fill a recording's missing summary + action
   * items from its transcript and persist them in the same write set.
   * Existing values are kept unless `force` (the Regenerate action).
   * Nano supplies both when available; summary degrades to the head
   * excerpt (resolve contract) and action items to the offline keyword
   * extractor on fallback — never a throw, never an empty mystery.
   */
  async generateRecordingInsights(id: string, opts?: { force?: boolean }): Promise<{ recording?: SummaryRecording; ok: boolean; error?: string; generated: boolean }> {
    const repo = this.requireRecordingsRepo()
    const rec = repo.getRecording(id)
    if (!rec) return { ok: false, error: 'Recording not found', generated: false }
    const transcript = rec.transcript.trim()
    if (!transcript) return { recording: rec, ok: true, generated: false }

    const needSummary = opts?.force || !rec.summary?.trim()
    const needActions = opts?.force || !rec.actionItems?.trim()
    if (!needSummary && !needActions) return { recording: rec, ok: true, generated: false }

    let summary = rec.summary ?? ''
    if (needSummary) {
      const prefix = rec.template === 'standup' ? 'Format as a standup update: Done / Doing / Blocked.\n\n' : rec.template === 'idea' ? 'Format as idea capture: capture open loops and hunches, not tasks.\n\n' : rec.template === '1:1' ? 'Format as a 1:1 recap: goals, updates, asks.\n\n' : ''
      const resolveOpts = rec.template === 'standup' ? { format: 'bulleted' as const, type: 'key-points' as const } : undefined
      const resolution = await this.resolve(prefix + transcript, resolveOpts)
      // Offline fallback excerpts the prefixed prompt — swap the instruction
      // prefix back out so the saved summary starts at the transcript.
      summary = resolution.fallback && prefix && resolution.summary.startsWith(prefix)
        ? transcript
        : resolution.summary
    }

    let actionItems = rec.actionItems ?? ''
    if (needActions) {
      actionItems = await this.extractActionsViaPrompt(transcript)
    }

    const { recordings, result } = repo.updateRecording(id, { summary, actionItems })
    if (!result.ok) return { ok: false, error: result.error, generated: false }
    return { recording: recordings.find((r) => r.id === id), ok: true, generated: true }
  }

  /**
   * Action-item extraction via prompt (never summarize(): routing an
   * extraction instruction through the summarizer relabeled summary key
   * points as action items). Sampled word chunks bound the calls like
   * resolve(); every chunk failing degrades to the offline keyword
   * extractor, exactly as before.
   */
  private async extractActionsViaPrompt(transcript: string): Promise<string> {
    const chunks = sampleBatches(chunkTextByWords(dedupeRepeatedWords(transcript), 900), MAX_RESOLVE_CHUNKS)
    const collected: string[] = []
    let anyOk = false
    for (const chunk of chunks) {
      try {
        const reply = await this.nano.prompt(
          `From this transcript section, list ONLY decisions and action items as short bullets. If none, say "no decisions found".\n\n${chunk}`,
          { maxNewTokens: 256 },
        )
        anyOk = true
        for (const line of reply.split('\n')) {
          const item = line.trim()
          if (item && !/^no decisions found\.?$/i.test(item) && !collected.includes(item)) collected.push(item)
        }
      } catch {
        // Per-chunk failure: keyword fallback below if every chunk fails.
      }
    }
    if (!anyOk) return extractActionItems(transcript)
    return collected.length > 0 ? collected.join('\n') : 'No action items found.'
  }

  // ENG-032 — SummarizeOptions thread through to Nano (bulleted standup,
  // key-points extraction); callers that omit opts keep prior behavior.
  async resolve(text: string, opts?: SummarizeOptions): Promise<SummaryResolution> {
    const trimmed = dedupeRepeatedWords(text.trim())
    if (!trimmed) return { summary: '', fallback: false }
    const fullText = trimmed
    const wordCount = fullText.split(/\s+/).filter(Boolean).length
    try {
      if (wordCount > 2000) {
        // Bounded fan-out: sample an even spread of chunks (first/last
        // included) instead of one sequential call per 900 words — a
        // 14k-word transcript is 16 chunks × 2 resolves = 34 calls and
        // reads as a hang even on Gemini Nano.
        const chunks = sampleBatches(chunkTextByWords(fullText, 900), MAX_RESOLVE_CHUNKS)
        const partSummaries: string[] = []
        let sawChunkFallback = false
        let chunkStatus: NanoState | undefined
        for (const ch of chunks) {
          try { partSummaries.push(await this.nano.summarize(ch, opts)) } catch {
            sawChunkFallback = true
            partSummaries.push(ch)
          }
        }
        if (sawChunkFallback) {
          try {
            chunkStatus = (await this.nano.checkStatus()).state
          } catch {
            chunkStatus = 'error'
          }
        }
        const joined = partSummaries.join('\n\n')
        try {
          const final = await this.nano.summarize(joined, opts)
          return sawChunkFallback ? { summary: final, fallback: true, status: chunkStatus } : { summary: final, fallback: false }
        } catch {
          const excerpt = joined
          let status = chunkStatus
          if (!status) {
            try {
              status = (await this.nano.checkStatus()).state
            } catch {
              status = 'error'
            }
          }
          return { summary: excerpt, fallback: true, status }
        }
      }
      return { summary: await this.nano.summarize(fullText, opts), fallback: false }
    } catch {
      let status: NanoState | undefined
      try {
        status = (await this.nano.checkStatus()).state
      } catch {
        status = 'error'
      }
      return { summary: trimmed, fallback: true, status }
    }
  }
}
