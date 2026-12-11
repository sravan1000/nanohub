/** Words in a transcript: whitespace-separated non-empty tokens. */
export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).filter(Boolean).length
}

const WORDS_PER_MINUTE = 130

/** Estimated talk time in whole minutes (minimum 1 while a transcript exists). */
export function estimateMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

/** Typed mic error codes — never derive recovery copy from error strings. */
export type MicErrorCode = 'blocked' | 'unsupported' | 'speech'

/** UX-029 — recovery hint keyed by the typed recorder code. */
export function micRecoveryHint(code: MicErrorCode | null): string {
  switch (code) {
    case 'blocked':
      return '→ Allow mic in site settings (lock icon), then Start again — or paste below and Summarize.'
    case 'unsupported':
    case 'speech':
      return '→ Try Chrome/Edge, or paste a transcript below and use Summarize — no mic needed.'
    default:
      return '→ Paste below or try again — no cloud, stays on device.'
  }
}
