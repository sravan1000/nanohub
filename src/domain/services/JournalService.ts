import type { IJournalRepository } from '../ports/IJournalRepository'
import type { INanoService } from '../ports/INanoService'
import { allUrlsInText, deriveAutoTitle, normalizeTags, safeImportLinks, searchIndexOf, type CreateJournalEntryInput, type JournalEntry, type JournalEntry as JE } from '../entities/JournalEntry'
import { extractActionItems, headTailWindow, sampleBatches } from './summaryHelpers'

export type { JE }


/**
 * Links after a detail edit. The unified add box keeps URLs inside the
 * note text, so edited text is the source of truth when it ever held
 * URLs — adding/removing one there updates `links`. Notes whose links
 * arrived separately (import, chat/summary saves: text never held them)
 * keep their links instead of silently dropping them on a text edit.
 */
export function deriveEditedLinks(previous: JournalEntry, newContent: string): string[] {
  if (allUrlsInText(previous.content).length > 0) return allUrlsInText(newContent)
  return [...(previous.links ?? [])]
}

export const AI_BATCH_MAX_CHARS = 3500

/** Sequential model-call bounds for save-time insights: huge inputs sample
 *  an even spread of batches (first/last included) instead of one call per
 *  batch — a 78k-char transcript is 23 batches, and 23+ sequential calls
 *  read as a hang on Nano and worse on a small open model. */
export const MAX_SUMMARY_BATCHES = 4
export const MAX_ACTION_BATCHES = 3
const TITLE_CONTEXT_CHARS = 8000
const FINAL_SUMMARY_CHARS = 12000

/**
 * Splits long text into batches at paragraph/line/word boundaries so every
 * part of a long note or meeting fits comfortably within on-device AI limits.
 */
export function splitIntoBatches(text: string, maxChars = AI_BATCH_MAX_CHARS): string[] {
  const clean = text.trim()
  if (!clean) return []
  if (clean.length <= maxChars) return [clean]

  const batches: string[] = []
  let start = 0
  while (start < clean.length) {
    let end = Math.min(clean.length, start + maxChars)
    if (end < clean.length) {
      const para = clean.lastIndexOf('\n\n', end)
      const line = clean.lastIndexOf('\n', end)
      const space = clean.lastIndexOf(' ', end)
      const minFloor = start + Math.floor(maxChars * 0.5)
      if (para >= minFloor) end = para
      else if (line >= minFloor) end = line
      else if (space >= minFloor) end = space
    }
    const piece = clean.slice(start, end).trim()
    if (piece) batches.push(piece)
    start = end
    while (start < clean.length && /\s/.test(clean[start]!)) start++
  }
  return batches
}

export interface JournalStats {
  total: number
  words: number
  distinctDays: number
}

/**
 * PERF-035 — one-pass flag counts for the notebook toolbar badges.
 * Replaces the per-render `filter(...).length` scans (hidden + starred)
 * that ran on every keystroke/selection change.
 */
export function notebookFlagCounts(entries: JournalEntry[]): { hidden: number; starred: number } {
  let hidden = 0
  let starred = 0
  for (const e of entries) {
    if (e.archived) hidden += 1
    if (e.starred) starred += 1
  }
  return { hidden, starred }
}

export class JournalService {
  constructor(
    private readonly repo: IJournalRepository,
    private readonly nano: INanoService,
  ) {}

  loadEntries(): JournalEntry[] {
    return this.repo.loadEntries()
  }

  /** CRIT-025 — load diagnostic (corrupt-primary backup recovery). */
  getLoadMeta() {
    return this.repo.getLoadMeta()
  }

  getEntry(id: string): JournalEntry | undefined {
    return this.repo.loadEntries().find((e) => e.id === id)
  }

  filterEntries(entries: JournalEntry[], query: string): JournalEntry[] {
    if (!query.trim()) return entries
    const q = query.toLowerCase()
    // TEST-034 — date is searchable; there is deliberately no mood field in
    // the haystack (entries don't carry one — searching 'neutral' must not
    // match every row). PERF-033 — the haystack itself is searchIndexOf's
    // cached per-entry string, not rebuilt per keystroke.
    return entries.filter((e) => searchIndexOf(e).includes(q))
  }

  // FEAT-030 — export scope selection, pure so the starred digest is
  // testable without a download. `starredOnly` narrows to favourites;
  // FEAT-035 — `matches` is the caller's already-filtered view;
  // `selectedIds` narrows to the ticked rows (entries order kept,
  // unknown ids ignored) behind the notebook export button's
  // "selected (n)" options.
  selectExportEntries(entries: JournalEntry[], opts?: { starredOnly?: boolean; matches?: JournalEntry[]; selectedIds?: string[] }): JournalEntry[] {
    if (opts?.matches) return opts.matches
    if (opts?.selectedIds) {
      const picked = new Set(opts.selectedIds)
      return entries.filter((e) => picked.has(e.id))
    }
    if (opts?.starredOnly) return entries.filter((e) => e.starred)
    return entries
  }

  // PERF-032 — one entry's markdown-digest block (title, links, summary,
  // action items, content, separator). Pure per entry so the export hook
  // can build the digest in yielded chunks instead of one synchronous
  // full-collection pass on the click.
  formatEntryMarkdown(entry: JournalEntry): string {
    // TEST-033 — the title is a single-line `##` heading: collapse every
    // whitespace run (newlines included) so a hostile title can't break
    // the digest structure or swallow following lines.
    const title = entry.title.replace(/\s+/g, ' ').trim()
    const lines = [`## ${title}`, '']
    if (entry.links?.length) lines.push(...entry.links.map((l) => `- ${l}`), '')
    if (entry.summary) lines.push(entry.summary, '')
    if (entry.actionItems) lines.push(entry.actionItems, '')
    if (entry.content) lines.push(entry.content, '')
    lines.push('---', '')
    return lines.join('\n')
  }

  // TEST-033 — one entry's JSON export block, pre-indented by two spaces
  // so chunk-joined framing (`[\n` + blocks joined by `,\n` + `\n]`)
  // reproduces whole-array `JSON.stringify(_, null, 2)` byte-for-byte and
  // parses back to identical entries.
  formatEntryJson(entry: JournalEntry): string {
    return `  ${JSON.stringify(entry, null, 2).replace(/\n/g, '\n  ')}`
  }

  /** TEST-033 — export download filename: `notebook[-scope]-YYYY-MM-DD.ext`. */
  exportFilename(scope: 'all' | 'matches' | 'selected' | 'starred', format: 'json' | 'markdown', date: Date = new Date()): string {
    const stem = scope === 'all' ? 'notebook' : `notebook-${scope}`
    return `${stem}-${date.toISOString().slice(0, 10)}.${format === 'markdown' ? 'md' : 'json'}`
  }

  computeStats(entries: JournalEntry[]): JournalStats {
    const total = entries.length
    const words = entries.reduce(
      (acc, e) => acc + e.content.trim().split(/\s+/).filter(Boolean).length,
      0,
    )
    const distinctDays = new Set(entries.map((e) => e.date)).size
    return { total, words, distinctDays }
  }

  async summarizeContent(content: string): Promise<string> {
    const trimmed = content.trim()
    if (!trimmed) return ''
    const batches = sampleBatches(splitIntoBatches(trimmed), MAX_SUMMARY_BATCHES)
    if (batches.length <= 1) {
      try {
        return await this.nano.summarize(trimmed)
      } catch {
        return trimmed
      }
    }

    let anySuccess = false
    const partSummaries: string[] = []
    for (const batch of batches) {
      try {
        const s = await this.nano.summarize(batch)
        if (s.trim()) {
          partSummaries.push(s.trim())
          anySuccess = true
        }
      } catch {
        partSummaries.push(batch)
      }
    }
    if (!anySuccess) {
      return trimmed
    }

    let combined = partSummaries.join('\n\n')
    // If combined batch summaries still exceed model budget, reduce in
    // sampled merge batches (bounded rounds — never an unbounded fan-out).
    for (let round = 0; round < 2 && combined.length > AI_BATCH_MAX_CHARS; round++) {
      const mergeBatches = sampleBatches(splitIntoBatches(combined), MAX_SUMMARY_BATCHES)
      if (mergeBatches.length <= 1) break
      const merged: string[] = []
      let mergedAny = false
      for (const mb of mergeBatches) {
        try {
          merged.push((await this.nano.summarize(mb)).trim())
          mergedAny = true
        } catch {
          merged.push(mb)
        }
      }
      if (!mergedAny) break
      combined = merged.join('\n\n')
    }

    try {
      const final = await this.nano.summarize(headTailWindow(combined, FINAL_SUMMARY_CHARS))
      return final.trim() || combined
    } catch {
      return combined
    }
  }

  async createEntry(input: CreateJournalEntryInput): Promise<{ entry: JournalEntry; entries: JournalEntry[]; ok: boolean; error?: string }> {
    const summary = input.summary || ''
    const actionItems = input.actionItems || ''
    const { data, entries, result } = this.repo.addEntry({ ...input, summary, actionItems })
    return { entry: data!, entries, ok: result.ok, error: result.error }
  }

  /**
   * Background save-time worker: generates an AI title, summary, and todo/action
   * items from the saved note content + links, emitting staged progress so
   * the UI can notify at each step. Existing values are preserved unless `force`.
   */
  async generateEntryInsights(
    id: string,
    opts?: {
      force?: boolean
      forceInsights?: boolean
      generateTitle?: boolean
      onProgress?: (event: {
        stage: 'title' | 'summary' | 'actions' | 'done'
        entry?: JournalEntry
        entries: JournalEntry[]
      }) => void
    },
  ): Promise<{ entry?: JournalEntry; entries: JournalEntry[]; ok: boolean; error?: string; generated: boolean }> {
    const entry = this.getEntry(id)
    if (!entry) return { entries: this.loadEntries(), ok: false, error: 'Note not found', generated: false }
    const context = [...(entry.links ?? []).map((l) => l.trim()), entry.content.trim()].filter(Boolean).join('\n\n')
    if (!context) return { entry, entries: this.loadEntries(), ok: true, generated: false }

    const needTitle = opts?.force || (opts?.generateTitle ?? true)
    const needSummary = opts?.force || opts?.forceInsights || !entry.summary?.trim()
    const needActions = opts?.force || opts?.forceInsights || !entry.actionItems?.trim()
    if (!needTitle && !needSummary && !needActions) {
      return { entry, entries: this.loadEntries(), ok: true, generated: false }
    }

    let latestEntries = this.loadEntries()
    let latestEntry: JournalEntry | undefined = entry
    let title = entry.title

    if (needTitle) {
      // A title needs the gist, not the whole note: window huge contexts
      // (head+tail) so this one prompt can never hang the whole worker.
      const titleContext = headTailWindow(context, TITLE_CONTEXT_CHARS)
      try {
        const rawTitle = await this.nano.prompt(
          `Create a short, clear 3-7 word title for this note or meeting (auto-detect the topic or meeting style). Reply with ONLY the title, no quotes or trailing punctuation:\n\n${titleContext}`,
          { maxNewTokens: 32 },
        )
        const cleaned = rawTitle.replace(/^["'#*:\-\s]+|["'.!?\s]+$/g, '').split('\n')[0]?.trim() ?? ''
        if (cleaned) title = cleaned
      } catch {
        title = entry.title || deriveAutoTitle(entry.content, entry.links?.[0])
      }
      const res = this.updateEntry(id, { title })
      if (!res.ok) return { entries: res.entries, ok: false, error: res.error, generated: false }
      latestEntries = res.entries
      latestEntry = latestEntries.find((e) => e.id === id)
      opts?.onProgress?.({ stage: 'title', entry: latestEntry, entries: latestEntries })
    }

    let summary = latestEntry?.summary ?? ''
    if (needSummary) {
      opts?.onProgress?.({ stage: 'summary', entry: latestEntry, entries: latestEntries })
      summary = await this.summarizeContent(context)
      const res = this.updateEntry(id, { summary })
      if (!res.ok) return { entries: res.entries, ok: false, error: res.error, generated: false }
      latestEntries = res.entries
      latestEntry = latestEntries.find((e) => e.id === id)
    }

    let actionItems = latestEntry?.actionItems ?? ''
    if (needActions) {
      opts?.onProgress?.({ stage: 'actions', entry: latestEntry, entries: latestEntries })
      const batches = sampleBatches(splitIntoBatches(context), MAX_ACTION_BATCHES)
      const collected: string[] = []
      let anyBatchOk = false
      for (const batch of batches) {
        try {
          const prompt = `From this section, auto-detect any decisions, follow-ups, or concrete todo action items and list ONLY those as short bullets. If none exist, reply "NONE".\n\n${batch}`
          // Extraction is a prompt task, not summarization: routing it
          // through summarize() relabeled summary bullets (or the Chrome
          // Summarizer's key points) as action items.
          const aiActions = await this.nano.prompt(prompt, { maxNewTokens: 256 })
          anyBatchOk = true
          const cleaned = aiActions.trim()
          if (cleaned && !/^none\.?$|^no (decisions|action items) found\.?$/i.test(cleaned)) {
            for (const line of cleaned.split('\n')) {
              const item = line.trim()
              if (item && !collected.includes(item)) collected.push(item)
            }
          }
        } catch {
          // Individual batch fallback uses keyword extraction when model fails.
        }
      }
      actionItems = anyBatchOk
        ? (collected.length > 0 ? collected.join('\n') : 'No action items found.')
        : extractActionItems(entry.content)
      const res = this.updateEntry(id, { actionItems })
      if (!res.ok) return { entries: res.entries, ok: false, error: res.error, generated: false }
      latestEntries = res.entries
      latestEntry = latestEntries.find((e) => e.id === id)
    }

    opts?.onProgress?.({ stage: 'done', entry: latestEntry, entries: latestEntries })
    return { entry: latestEntry, entries: latestEntries, ok: true, generated: true }
  }

  deleteEntry(id: string): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const { entries, result } = this.repo.deleteEntry(id)
    return { entries, ok: result.ok, error: result.error }
  }

  updateEntry(id: string, patch: Partial<JournalEntry>): { entries: JournalEntry[]; ok: boolean; error?: string } {
    // FEAT-032 — a content-changing edit snapshots the PREVIOUS
    // content+summary (newest first, cap 5) so detail can restore it.
    // Insights-worker patches (title/summary/actionItems only, no content)
    // never snapshot; an explicit patch.history always wins.
    let nextPatch = patch
    if (patch.content !== undefined && patch.history === undefined) {
      const current = this.repo.loadEntries().find((e) => e.id === id)
      if (current && patch.content !== current.content) {
        const snapshot = { at: new Date().toISOString(), content: current.content, summary: current.summary }
        nextPatch = { ...patch, history: [snapshot, ...(current.history ?? [])].slice(0, 5) }
      }
    }
    const { entries, result } = this.repo.updateEntry(id, nextPatch)
    return { entries, ok: result.ok, error: result.error }
  }

  // Bulk delete in a single write — the multi-select counterpart of
  // deleteEntry, so `notes` CRUD matches its bulk star/hide actions.
  deleteMany(ids: string[]): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const all = this.repo.loadEntries()
    if (ids.length === 0) return { entries: all, ok: true }
    const idSet = new Set(ids)
    const next = all.filter((e) => !idSet.has(e.id))
    if (next.length === all.length) return { entries: all, ok: true }
    const r = this.repo.saveEntries(next)
    return { entries: next, ok: r.ok, error: r.error }
  }

  // ENG-029 — bulk archive in a single write (presentation never touches
  // the repo directly; the hook surfaces failures via saveError).
  setArchivedMany(ids: string[], archived: boolean): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const all = this.repo.loadEntries()
    if (ids.length === 0) return { entries: all, ok: true }
    const idSet = new Set(ids)
    let changed = false
    const next = all.map((e) => {
      if (!idSet.has(e.id) || e.archived === archived) return e
      changed = true
      return { ...e, archived }
    })
    if (!changed) return { entries: all, ok: true }
    const r = this.repo.saveEntries(next)
    return { entries: next, ok: r.ok, error: r.error }
  }

  askMemory(question: string, memories: JournalEntry[]) {
    return this.nano.askMemory(question, memories)
  }

  // CRIT-107 — bulk star in a single write (mirrors setArchivedMany):
  // one read-modify-write for the whole selection, never a per-id loop
  // whose storage failures land silently half-applied.
  starMany(ids: string[], starred: boolean): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const all = this.repo.loadEntries()
    if (ids.length === 0) return { entries: all, ok: true }
    const idSet = new Set(ids)
    let changed = false
    const next = all.map((e) => {
      if (!idSet.has(e.id) || e.starred === starred) return e
      changed = true
      return { ...e, starred }
    })
    if (!changed) return { entries: all, ok: true }
    const r = this.repo.saveEntries(next)
    return { entries: next, ok: r.ok, error: r.error }
  }

  /** Clear-all wipe behind the service so hooks never call the repo
   *  for it (CRIT-036). Presentation owns the confirm dialog (CRIT-032). */
  clearAllEntries(): { ok: boolean; error?: string } {
    const r = this.repo.clearAll()
    return { ok: r.ok, error: r.error }
  }

  // CRIT-036 — undo restores go through the service (never the repo
  // from presentation/hooks): re-insert snapshot rows by id, merging
  // so anything saved in the meantime survives.
  restoreEntries(snapshot: JournalEntry[]): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const current = this.repo.loadEntries()
    const currentIds = new Set(current.map((e) => e.id))
    const missing = snapshot.filter((e) => !currentIds.has(e.id))
    if (missing.length === 0) return { entries: current, ok: true }
    const merged = [...missing, ...current]
    const r = this.repo.saveEntries(merged)
    return { entries: merged, ok: r.ok, error: r.error }
  }

  // TEST-030 — import candidate selection, pure so the hook's dedupe /
  // malformed-row rules are unit-testable without a DOM renderer. Returns
  // normalized rows to add plus skipped count (id collision, content dup,
  // and malformed rows without id/createdAt-derived identity).
  selectImportCandidates(
    parsed: unknown,
    existing: JournalEntry[],
  ): { toAdd: JournalEntry[]; skipped: number } {
    const rows = Array.isArray(parsed) ? (parsed as Record<string, unknown>[]) : []
    const existingIds = new Set(existing.map((e) => e.id))
    const existingKeys = new Set(existing.map((e) => `${e.title}|${e.content}|${(e.links ?? []).join('|')}`.toLowerCase()))
    const toAdd: JournalEntry[] = []
    let skipped = 0
    for (const raw of rows) {
      if (!raw || typeof raw !== 'object') { skipped++; continue }
      const title = typeof (raw as any).title === 'string' ? ((raw as any).title as string) : ''
      const content = typeof (raw as any).content === 'string' ? ((raw as any).content as string) : ''
      const linksRaw = Array.isArray((raw as any).links) ? ((raw as any).links as unknown[]) : []
      const stringLinks = linksRaw.filter((l): l is string => typeof l === 'string')
      // Fold the legacy single-link field the same way adapter migration does.
      const legacyLink = typeof (raw as any).link === 'string' && (raw as any).link ? ((raw as any).link as string) : ''
      // CRIT-046 — allowlist schemes at the import boundary; dangerous
      // schemes never reach storage (and therefore never an href).
      const links = safeImportLinks(stringLinks.length > 0 ? stringLinks : legacyLink ? [legacyLink] : [])
      if (!content && !title && links.length === 0) { skipped++; continue }
      const id = typeof (raw as any).id === 'string' && (raw as any).id ? ((raw as any).id as string) : ''
      if (id && existingIds.has(id)) { skipped++; continue }
      const dupKey = `${title.toLowerCase()}|${content.toLowerCase()}|${links.join('|').toLowerCase()}`
      if (existingKeys.has(dupKey)) { skipped++; continue }
      const now = new Date().toISOString()
      // CRIT-046 — construct field-by-field, never spread raw input:
      // forged history, unknown fields, and non-boolean flags from an
      // imported file must not persist into storage.
      const entry: JournalEntry = {
        id: id || `imported-${toAdd.length}-${Date.now()}`,
        title,
        content,
        links,
        summary: typeof (raw as any).summary === 'string' ? ((raw as any).summary as string) : '',
        actionItems: typeof (raw as any).actionItems === 'string' ? ((raw as any).actionItems as string) : '',
        date: typeof (raw as any).date === 'string' && (raw as any).date ? ((raw as any).date as string) : now.slice(0, 10),
        createdAt: typeof (raw as any).createdAt === 'string' && (raw as any).createdAt ? ((raw as any).createdAt as string) : now,
      }
      const rawTags = Array.isArray((raw as any).tags)
        ? (raw as any).tags.filter((t: unknown): t is string => typeof t === 'string').slice(0, 10).map((t: string) => t)
        : []
      const tags = normalizeTags(rawTags)
      if (tags.length > 0) entry.tags = tags
      if (typeof (raw as any).starred === 'boolean') entry.starred = (raw as any).starred
      if (typeof (raw as any).archived === 'boolean') entry.archived = (raw as any).archived
      if (typeof (raw as any).updatedAt === 'string' && (raw as any).updatedAt) entry.updatedAt = (raw as any).updatedAt
      toAdd.push(entry)
      existingKeys.add(dupKey)
      existingIds.add(id || toAdd[toAdd.length - 1]!.id)
    }
    return { toAdd, skipped }
  }
}
