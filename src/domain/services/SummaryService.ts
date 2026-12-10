import type { INanoService } from '../ports/INanoService'
import type { NanoState } from '../entities/NanoTypes'

/** Characters of head excerpt a failed Nano summarize degrades to. */
export const SUMMARY_FALLBACK_CHARS = 360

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
export class SummaryService {
  constructor(private readonly nano: INanoService) {}

  async resolve(text: string): Promise<SummaryResolution> {
    const trimmed = text.trim()
    if (!trimmed) return { summary: '', fallback: false }
    try {
      return { summary: await this.nano.summarize(trimmed), fallback: false }
    } catch {
      let status: NanoState | undefined
      try {
        status = (await this.nano.checkStatus()).state
      } catch {
        status = 'error'
      }
      return { summary: trimmed.slice(0, SUMMARY_FALLBACK_CHARS), fallback: true, status }
    }
  }
}
