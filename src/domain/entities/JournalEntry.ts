export const SUMMARY_SOURCE_TAG = 'from Nano Summary'

/** FEAT-032 — one previous version snapshot (content+summary before an edit). */
export interface JournalHistoryEntry {
  at: string // ISO timestamp of the edit that superseded this version
  content: string
  summary: string
}

export interface JournalEntry {
  id: string
  title: string
  content: string
  links: string[] // every URL the user saved with the note (possibly empty)
  tags?: string[] // source or topic tags, e.g. SUMMARY_SOURCE_TAG
  starred?: boolean // user favourite — filterable in saved notes
  archived?: boolean
  summary: string
  actionItems?: string
  /** FEAT-032 — newest-first previous versions (cap 5 in the service). */
  history?: JournalHistoryEntry[]
  date: string // YYYY-MM-DD
  createdAt: string // ISO
  updatedAt?: string
}

export interface CreateJournalEntryInput {
  title?: string
  content: string
  links?: string[]
  tags?: string[]
  starred?: boolean
  summary?: string
  actionItems?: string
  date?: string
}

export function normalizeTags(tags?: readonly string[]): string[] {
  if (!tags?.length) return []
  return Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean)))
}

export function isSummaryNote(entry: Pick<JournalEntry, 'tags'>): boolean {
  return Boolean(entry.tags?.some((t) => t === SUMMARY_SOURCE_TAG || /summary/i.test(t)))
}

export function createJournalEntryId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

const URL_RE = /(https?:\/\/[^\s)"']+|www\.[^\s)"']+)/gi
// PROD-035 — bare domains with a path (`example.com/page`): the slash is
// what keeps this precise, so plain words, versions, and filenames never
// become links. Shape is shared with deriveAutoTitle below.
const BARE_DOMAIN_PATH_RE = /\b(?:[a-zA-Z0-9-]+\.)+(?:com|org|net|io|dev|app|ai|co|site|blog|me|us|uk|de|fr|in|jp|cn|ru|info|edu|gov|xyz|online|store|tech|sh|gg|ly|to|it|es|nl|se|ch|tv|fm)\/[^\s)"']+/gi

/** Every URL in the text, in order, deduplicated — not just the first one. */
export function stripTrailingPunct(url: string): string {
  return url.replace(/[.,!?;:#]+$/, '')
}
// ENG-033 — scheme + host are case-insensitive, so one lowercase pass here
// is what makes `WWW.example.com` dedupe against `www.example.com` (the
// bare-domain branch otherwise preserves the pasted case). Path/query/
// fragment case is significant and is left untouched.
function withLowerHost(url: string): string {
  const m = url.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/?#]*)([\s\S]*)$/)
  if (!m) return url
  return `${(m[1] ?? '').toLowerCase()}${(m[2] ?? '').toLowerCase()}${m[3] ?? ''}`
}
export function allUrlsInText(text: string): string[] {
  // Collect scheme/www and bare-domain hits with their offsets so the
  // merged result stays in text order (deriveAutoTitle titles from [0]).
  const hits: Array<{ index: number; url: string }> = []
  for (const m of text.matchAll(URL_RE)) {
    const raw = stripTrailingPunct(m[0] ?? '').replace(/^www\./i, 'https://www.')
    hits.push({ index: m.index ?? 0, url: withLowerHost(stripTrailingPunct(raw.startsWith('http') ? raw : `https://${raw}`)) })
  }
  for (const m of text.matchAll(BARE_DOMAIN_PATH_RE)) {
    hits.push({ index: m.index ?? 0, url: withLowerHost(stripTrailingPunct(`https://${m[0] ?? ''}`)) })
  }
  hits.sort((a, b) => a.index - b.index)
  return Array.from(new Set(hits.map((h) => h.url)))
}

export function firstUrlInText(text: string): string | null {
  return allUrlsInText(text)[0] ?? null
}

/**
 * TEST-035 — canonical identity of one link for the duplicate-save guard:
 * scheme + host (lowercase, `www.` stripped) + path (trailing slashes
 * stripped) + query. Fragments are dropped (same page identity). Scheme
 * stays significant: http vs https are different keys by choice — the
 * guard warns and blocks, so it must not over-merge distinct saves.
 * Unparseable input falls back to lowercase with trailing slashes cut.
 */
export function canonicalLinkKey(url: string): string {
  const trimmed = url.trim()
  try {
    const u = new URL(trimmed)
    const host = u.hostname.replace(/^www\./, '').toLowerCase()
    const path = u.pathname.replace(/\/+$/, '')
    return `${u.protocol}//${host}${path}${u.search}`
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '')
  }
}

/**
 * PERF-033 — the one lowercase search haystack for an entry, cached per
 * entry object (WeakMap: edits replace the object, so stale indexes can
 * never be served, and entries release their strings with the object).
 * `filterEntries` used to rebuild this string for every entry on every
 * debounced keystroke.
 */
const searchIndexCache = new WeakMap<JournalEntry, string>()
export function searchIndexOf(entry: JournalEntry): string {
  let idx = searchIndexCache.get(entry)
  if (idx === undefined) {
    idx = `${entry.title} ${entry.content} ${entry.summary} ${entry.actionItems ?? ''} ${(entry.tags ?? []).join(' ')} ${entry.links.join(' ')} ${entry.date}`.toLowerCase()
    searchIndexCache.set(entry, idx)
  }
  return idx
}

/** TEST-035 — order-insensitive, canonical-deduped key for a link set. */
export function linksKey(links: string[]): string {
  return [...new Set(links.map(canonicalLinkKey))].sort().join('|')
}

// CRIT-046 — import boundary allowlist. Imported/exported files are
// untrusted input: only parseable http(s) URLs (and bare `www.` hosts,
// normalized like allUrlsInText) may enter `links`. Everything else —
// javascript:, data:, file:, protocol-relative — is dropped, never
// rendered as an href. Order preserved, duplicates removed.
export function safeImportLinks(links: string[]): string[] {
  const out: string[] = []
  for (const raw of links) {
    const trimmed = raw.trim()
    if (!trimmed) continue
    const candidate = /^www\./i.test(trimmed) ? `https://${trimmed}` : trimmed
    let parsed: URL
    try {
      parsed = new URL(candidate)
    } catch {
      continue
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
    if (!parsed.hostname) continue
    // Normalize scheme+host case (path case is significant), matching
    // withLowerHost in allUrlsInText so dedupe stays case-insensitive there.
    const normalized = candidate.replace(/^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^/?#]*)/, (_m, scheme: string, host: string) => `${scheme.toLowerCase()}${host.toLowerCase()}`)
    if (!out.includes(normalized)) out.push(normalized)
  }
  return out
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
    // a link-only line still names the site when the line IS the link
    return firstLine.startsWith('http') || firstLine.startsWith('www.') ? (site || fallback) : firstLine
  }
  return site || fallback
}

export function toJournalEntry(input: CreateJournalEntryInput): JournalEntry {
  const id = createJournalEntryId()
  const now = new Date().toISOString()
  const tags = normalizeTags(input.tags)
  return {
    id,
    // ENG-030 — single title invariant via deriveAutoTitle (its internal
    // fallback owns the only raw "Note …" literal in the codebase).
    title: input.title?.trim() || deriveAutoTitle(input.content, input.links?.[0]),
    content: input.content.trim(),
    links: (input.links ?? []).map((l) => l.trim()).filter(Boolean),
    ...(tags.length > 0 ? { tags } : {}),
    summary: input.summary || '',
    actionItems: input.actionItems || '',
    date: input.date || now.slice(0, 10),
    createdAt: now,
  }
}
