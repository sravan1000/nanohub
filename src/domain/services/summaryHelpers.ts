const ACTION_KEYWORDS = /\b(will|going to|need to|needs to|should|must|decided|decision|next step|action item|todo|to-do|follow[- ]?up|deadline|assign|let'?s)\b/i

/**
 * Offline action-item extraction (no-Nano fallback): sentences carrying a
 * commitment keyword become bullets. Deterministic and testable; when Nano
 * is available the service prefers model extraction and only falls back
 * here.
 */
export function extractActionItems(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (!flat) return 'No decisions or action items found.'
  const sentences = flat.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
  const fromSentences = sentences.filter((s) => ACTION_KEYWORDS.test(s))
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && ACTION_KEYWORDS.test(l))
  const hits = fromSentences.length > 0 ? fromSentences : lines
  if (hits.length === 0) return 'No decisions or action items found.'
  return hits.slice(0, 8).map((h) => `• ${h}`).join('\n')
}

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
