export type Mood = 'excited' | 'focused' | 'calm' | 'thoughtful' | 'tired' | 'grateful' | 'neutral'

export interface JournalEntry {
  id: string
  title: string
  content: string
  links: string[] // every URL the user saved with the note (possibly empty)
  starred?: boolean // user favourite — filterable in saved notes
  collection?: string
  archived?: boolean
  mood: Mood
  summary: string
  history?: Array<{ at: string; content: string; summary: string }>
  date: string // YYYY-MM-DD
  createdAt: string // ISO
  updatedAt?: string
}

export interface CreateJournalEntryInput {
  title?: string
  content: string
  links?: string[]
  starred?: boolean
  mood?: Mood
  summary?: string
  date?: string
}

export const MOODS: Mood[] = ['excited', 'focused', 'calm', 'thoughtful', 'tired', 'grateful', 'neutral']

export function createJournalEntryId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

const URL_RE = /(https?:\/\/[^\s)"']+|www\.[^\s)"']+)/gi

/** Every URL in the text, in order, deduplicated — not just the first one. */
export function stripTrailingPunct(url: string): string {
  return url.replace(/[.,!?;:]+$/, '')
}
export function allUrlsInText(text: string): string[] {
  const matches = text.match(URL_RE) ?? []
  const normalized = matches.map((raw) => stripTrailingPunct(raw).replace(/^www\./i, 'https://www.').replace(/^www\./, 'https://www.')).map((raw) => (raw.startsWith('http') ? raw : `https://${raw}`)).map((u) => stripTrailingPunct(u))
  return Array.from(new Set(normalized))
}

export function firstUrlInText(text: string): string | null {
  return allUrlsInText(text)[0] ?? null
}

// PERF-031 — word count excluding link text, extracted from NoteBook so
// it is memoized on (content, links) and debounced with link detection
// instead of rebuilding a RegExp per URL on every keystroke.
export function countWordsWithoutLinks(content: string, links: string[]): number {
  let t = content
  for (const url of links) {
    const esc = url.replace(/[.*+?^${}()[\]|\\]/g, '\\$&')
    t = t.replace(new RegExp(esc, 'g'), '')
  }
  t = t.replace(/\bwww\.[^\s)"',.]+/gi, '').replace(/\bhttps?:\/\/[^\s)"',.]+/gi, '')
  return t.trim().split(/\s+/).filter(Boolean).length
}

/** Title made on save: a single short line, 5–8 words — never the summary. */
export function deriveAutoTitle(content: string, link?: string, dateStr?: string): string {
  // Never surface a raw locale date string as the title (e.g. a link-only
  // note with an unparseable URL would otherwise be titled "Note 12/9/2026").
  const rawFallback = dateStr ?? `Note ${new Date().toLocaleDateString()}`
  const fallback = rawFallback.replace(/\s*\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?$/, '').trim() || 'Note'
  let site = ''
  if (link?.trim()) {
    try {
      site = new URL(link.trim()).hostname.replace(/^www\./, '')
    } catch { /* keep date fallback */ }
  }
  const firstLine = content
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !/^https?:\/\/\S+$/.test(l) && !/^www\.\S+$/.test(l))
  if (firstLine) {
    const words = firstLine.split(/\s+/).filter(Boolean)
    if (words.length && words.length > 8) return `${words.slice(0, 8).join(' ')}…`
    // a link-only line still names the site when the line IS the link
    return firstLine.startsWith('http') || firstLine.startsWith('www.') ? (site || fallback) : firstLine
  }
  return site || fallback
}

export function toJournalEntry(input: CreateJournalEntryInput): JournalEntry {
  const id = createJournalEntryId()
  const now = new Date().toISOString()
  return {
    id,
    // ENG-030 — single title invariant via deriveAutoTitle (its internal
    // fallback owns the only raw "Note …" literal in the codebase).
    title: input.title?.trim() || deriveAutoTitle(input.content, input.links?.[0]),
    content: input.content.trim(),
    links: (input.links ?? []).map((l) => l.trim()).filter(Boolean),
    mood: input.mood || 'neutral',
    summary: input.summary || '',
    date: input.date || now.slice(0, 10),
    createdAt: now,
  }
}
