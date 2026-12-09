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
