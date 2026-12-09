// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { JournalService } from '../JournalService'
import type { IJournalRepository, SaveResult } from '../../ports/IJournalRepository'
import type { INanoService } from '../../ports/INanoService'
import type { CreateJournalEntryInput, JournalEntry } from '../../entities/JournalEntry'
import { toJournalEntry } from '../../entities/JournalEntry'
import type { AskResult, NanoSessionLike } from '../../entities/NanoTypes'

class MemoryJournalRepo implements IJournalRepository {
  entries: JournalEntry[] = []
  loadEntries() {
    return [...this.entries]
  }
  saveEntries(entries: JournalEntry[]) {
    this.entries = [...entries]
    return { ok: true }
  }
  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry> {
    const entry = toJournalEntry(input)
    this.entries = [...this.entries, entry]
    return { data: entry, entries: [...this.entries], result: { ok: true } }
  }
  deleteEntry(id: string): SaveResult<void> {
    this.entries = this.entries.filter((e) => e.id !== id)
    return { entries: [...this.entries], result: { ok: true } }
  }
  updateEntry(id: string, patch: Partial<JournalEntry>): SaveResult<void> {
    this.entries = this.entries.map((e) => (e.id === id ? { ...e, ...patch } : e))
    return { entries: [...this.entries], result: { ok: true } }
  }
  clearAll() {
    this.entries = []
  }
  seedSampleData() {
    return []
  }
  loadMeta() {
    return {}
  }
  saveMeta() {
    return { ok: true }
  }
  draft = ''
  loadDraft() {
    return this.draft
  }
  saveDraft(draft: string) {
    this.draft = draft
    return { ok: true }
  }
  clearDraft() {
    this.draft = ''
  }
}

class EchoNano implements INanoService {
  lastSummarizeInput = ''
  calls = 0
  async summarize(text: string) {
    this.lastSummarizeInput = text
    this.calls++
    return `SUMMARY(${text.length})`
  }
  async checkStatus() {
    return { state: 'unavailable' as const, message: 'test', api: 'none' as const }
  }
  async createSession(): Promise<NanoSessionLike> {
    throw new Error('no session in test')
  }
  async prompt() {
    return ''
  }
  async askMemory(): Promise<AskResult> {
    throw new Error('no ask in test')
  }
}

const LONG = 'my note about the article '.repeat(4) // > 80 chars

describe('JournalService.createEntry — link + note summarized together', () => {
  test('auto-summary includes the link AND the note text', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry, ok } = await svc.createEntry({
      title: 't',
      content: LONG,
      links: ['https://example.com/article'],
    })
    expect(ok).toBe(true)
    expect(nano.lastSummarizeInput).toContain('https://example.com/article')
    expect(nano.lastSummarizeInput).toContain('my note about')
    expect(entry.summary).toBe(`SUMMARY(${nano.lastSummarizeInput.length})`)
  })

  test('content-only entries still summarize from the note', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({ title: 't', content: LONG })
    expect(nano.lastSummarizeInput).toContain('my note about')
    expect(entry.summary.length).toBeGreaterThan(0)
  })

  test('a provided summary is kept as-is (no re-summarize)', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({
      title: 't',
      content: LONG,
      links: ['https://example.com/x'],
      summary: 'already done',
    })
    expect(nano.calls).toBe(0)
    expect(entry.summary).toBe('already done')
  })

  test('short notes without a link stay without a summary', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({ title: 't', content: 'tiny' })
    expect(nano.calls).toBe(0)
    expect(entry.summary).toBe('')
  })

  test('every link is kept and summarized, not just the first', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({
      title: 't',
      content: LONG,
      links: ['https://example.com/one', 'https://example.com/two', 'https://example.com/three'],
    })
    expect(entry.links).toEqual(['https://example.com/one', 'https://example.com/two', 'https://example.com/three'])
    expect(nano.lastSummarizeInput).toContain('https://example.com/one')
    expect(nano.lastSummarizeInput).toContain('https://example.com/two')
    expect(nano.lastSummarizeInput).toContain('https://example.com/three')
  })
})
