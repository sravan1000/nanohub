import type { INanoService } from '../ports/INanoService'

/** Characters of head excerpt a failed Nano summarize degrades to. */
export const SUMMARY_FALLBACK_CHARS = 360

/**
 * Summary resolution: a failed Nano call still yields a head excerpt —
 * never an error, never a throw — so the UI always has something to show.
 */
export class SummaryService {
  constructor(private readonly nano: INanoService) {}

  async resolve(text: string): Promise<{ summary: string; fallback: boolean }> {
    const trimmed = text.trim()
    if (!trimmed) return { summary: '', fallback: false }
    try {
      return { summary: await this.nano.summarize(trimmed), fallback: false }
    } catch {
      return { summary: trimmed.slice(0, SUMMARY_FALLBACK_CHARS), fallback: true }
    }
  }
}
