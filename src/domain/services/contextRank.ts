import type { JournalEntry } from '../entities/JournalEntry'

/** CRIT-034 — one relevance policy for every notebook-reading surface
 *  (chat context + askMemory): rank notes by question-term overlap so
 *  an older relevant note stays answerable instead of falling out of a
 *  recency window. Ties break toward newer notes; the returned slice
 *  keeps chronological order for stable prompt reading. */
export function rankNotesByRelevance(question: string, memories: JournalEntry[], limit = 10): JournalEntry[] {
  if (memories.length <= limit) return [...memories]
  const qLower = question.toLowerCase()
  const terms = qLower.split(/\s+/).filter((w) => w.length > 2)
  if (terms.length === 0) return memories.slice(-limit)
  const scored = memories.map((m, idx) => {
    const combined = `${m.title} ${m.content} ${m.summary} ${m.links.join(' ')}`.toLowerCase()
    const score = terms.filter((w) => combined.includes(w)).length
    return { m, score, idx }
  })
  scored.sort((a, b) => (b.score !== a.score ? b.score - a.score : b.idx - a.idx))
  return scored.slice(0, limit).sort((a, b) => a.idx - b.idx).map((x) => x.m)
}
