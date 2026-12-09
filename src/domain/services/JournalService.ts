import type { IJournalRepository } from '../ports/IJournalRepository'
import type { INanoService } from '../ports/INanoService'
import type { CreateJournalEntryInput, JournalEntry, JournalEntry as JE } from '../entities/JournalEntry'

export type { JE }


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

  filterEntries(entries: JournalEntry[], query: string): JournalEntry[] {
    if (!query.trim()) return entries
    const q = query.toLowerCase()
    return entries.filter((e) =>
      `${e.title} ${e.content} ${e.summary} ${e.links.join(' ')} ${e.mood}`.toLowerCase().includes(q),
    )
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

  askMemory(question: string, memories: JournalEntry[]) {
    return this.nano.askMemory(question, memories)
  }
}
