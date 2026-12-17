import type { INanoService } from '../ports/INanoService'
import type { NanoState, SummarizeOptions } from '../entities/NanoTypes'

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
  constructor(private readonly nano: INanoService) {}

  // ENG-032 — SummarizeOptions thread through to Nano (bulleted standup,
  // key-points extraction); callers that omit opts keep prior behavior.
  async resolve(text: string, opts?: SummarizeOptions): Promise<SummaryResolution> {
    const trimmed = dedupeRepeatedWords(text.trim())
    if (!trimmed) return { summary: '', fallback: false }
    const capped = trimmed.length > 12000 ? `${trimmed.slice(0, 6000)}\n\n…[middle omitted for length]…\n\n${trimmed.slice(-6000)}` : trimmed
    const wordCount = capped.split(/\s+/).filter(Boolean).length
    try {
      if (wordCount > 2000) {
        const chunks = chunkTextByWords(capped, 900)
        const partSummaries: string[] = []
        let sawChunkFallback = false
        let chunkStatus: NanoState | undefined
        for (const ch of chunks) {
          try { partSummaries.push(await this.nano.summarize(ch, opts)) } catch {
            sawChunkFallback = true
            partSummaries.push(ch.slice(0, 500))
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
          const excerpt = joined.length > 1200 ? `${joined.slice(0, 600)}\n\n…[middle omitted for length]…\n\n${joined.slice(-600)}` : joined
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
      return { summary: await this.nano.summarize(capped, opts), fallback: false }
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
