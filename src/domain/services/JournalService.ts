import type { IJournalRepository } from '../ports/IJournalRepository'
import type { INanoService } from '../ports/INanoService'
import { allUrlsInText, safeImportLinks, type CreateJournalEntryInput, type JournalEntry, type JournalEntry as JE } from '../entities/JournalEntry'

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

export interface JournalStats {
  total: number
  words: number
  distinctDays: number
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
    return entries.filter((e) =>
      `${e.title} ${e.content} ${e.summary} ${e.links.join(' ')}`.toLowerCase().includes(q),
    )
  }

  // FEAT-030 — export scope selection, pure so the starred digest is
  // testable without a download. `starredOnly` narrows to favourites;
  // FEAT-035 — `matches` is the caller's already-filtered view.
  selectExportEntries(entries: JournalEntry[], opts?: { starredOnly?: boolean; matches?: JournalEntry[] }): JournalEntry[] {
    if (opts?.matches) return opts.matches
    if (opts?.starredOnly) return entries.filter((e) => e.starred)
    return entries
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
    if (!content.trim()) return ''
    try {
      return await this.nano.summarize(content)
    } catch {
      return content.slice(0, 180) + (content.length > 180 ? '...' : '')
    }
  }

  async createEntry(input: CreateJournalEntryInput): Promise<{ entry: JournalEntry; entries: JournalEntry[]; ok: boolean; error?: string }> {
    let summary = input.summary || ''
    // Summarize the whole context — every link plus the user's note — never one alone.
    const context = [...(input.links ?? []).map((l) => l.trim()), input.content.trim()].filter(Boolean).join('\n\n')
    if (!summary && context.length > 80) {
      summary = await this.summarizeContent(context)
    }
    const { data, entries, result } = this.repo.addEntry({ ...input, summary })
    return { entry: data!, entries, ok: result.ok, error: result.error }
  }

  deleteEntry(id: string): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const { entries, result } = this.repo.deleteEntry(id)
    return { entries, ok: result.ok, error: result.error }
  }

  updateEntry(id: string, patch: Partial<JournalEntry>): { entries: JournalEntry[]; ok: boolean; error?: string } {
    const { entries, result } = this.repo.updateEntry(id, patch)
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
        date: typeof (raw as any).date === 'string' && (raw as any).date ? ((raw as any).date as string) : now.slice(0, 10),
        createdAt: typeof (raw as any).createdAt === 'string' && (raw as any).createdAt ? ((raw as any).createdAt as string) : now,
      }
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
