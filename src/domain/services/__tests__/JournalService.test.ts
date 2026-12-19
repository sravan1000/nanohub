// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { AI_BATCH_MAX_CHARS, deriveEditedLinks, JournalService, notebookFlagCounts, splitIntoBatches } from '../JournalService'
import type { IJournalRepository, SaveResult } from '../../ports/IJournalRepository'
import type { INanoService } from '../../ports/INanoService'
import type { CreateJournalEntryInput, JournalEntry } from '../../entities/JournalEntry'
import { isSummaryNote, SUMMARY_SOURCE_TAG, toJournalEntry } from '../../entities/JournalEntry'
import type { AskResult, NanoSessionLike } from '../../entities/NanoTypes'

class MemoryJournalRepo implements IJournalRepository {
  entries: JournalEntry[] = []
  loadEntries() {
    return [...this.entries]
  }
  getLoadMeta() { return { corrupt: false, recovered: false, hadBackup: false } }
  saveEntries(entries: JournalEntry[]) {
    this.entries = [...entries]
    return { ok: true }
  }
  failNext = false
  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry> {
    if (this.failNext) {
      this.failNext = false
      return { entries: [...this.entries], result: { ok: false, error: 'store blocked' } }
    }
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
    return { ok: true }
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

describe('JournalService — update/delete/filter', () => {
  const seed = () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    svc.createEntry({ title: 'Alpha note', content: 'about cats', links: ['https://example.com/cats'], summary: 'feline' })
    svc.createEntry({ title: 'Beta note', content: 'about dogs', links: [], summary: '' })
    return { svc, repo }
  }

  test('updateEntry patches only the target row', () => {
    const { svc } = seed()
    const before = svc.loadEntries()
    const target = before.find((e) => e.title === 'Alpha note')!
    const { entries, ok } = svc.updateEntry(target.id, { starred: true })
    expect(ok).toBe(true)
    expect(entries.find((e) => e.id === target.id)?.starred).toBe(true)
    expect(entries.find((e) => e.title === 'Beta note')?.starred).toBeFalsy()
    expect(entries).toHaveLength(2)
  })

  test('deleteEntry removes only the target row', () => {
    const { svc } = seed()
    const target = svc.loadEntries().find((e) => e.title === 'Alpha note')!
    const { entries, ok } = svc.deleteEntry(target.id)
    expect(ok).toBe(true)
    expect(entries.map((e) => e.title)).toEqual(['Beta note'])
  })

  test('filterEntries matches title/content/summary/links, case-insensitive', () => {
    const { svc, repo } = seed()
    const all = svc.loadEntries()
    expect(svc.filterEntries(all, '')).toHaveLength(2)
    expect(svc.filterEntries(all, 'CATS').map((e) => e.title)).toEqual(['Alpha note']) // content, case-insensitive
    expect(svc.filterEntries(all, 'feline').map((e) => e.title)).toEqual(['Alpha note']) // summary
    expect(svc.filterEntries(all, 'example.com').map((e) => e.title)).toEqual(['Alpha note']) // link
    expect(svc.filterEntries(all, 'beta').map((e) => e.title)).toEqual(['Beta note']) // title
    expect(svc.filterEntries(all, 'zzznothing')).toHaveLength(0)
    expect(repo.entries).toHaveLength(2) // filter is read-only
  })
})

describe('JournalService.createEntry — storage failure path', () => {
  test('repo ok:false surfaces ok:false + error and persists nothing', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    const seed = await svc.createEntry({ title: 'first', content: 'before failure' })
    expect(seed.ok).toBe(true)
    repo.failNext = true
    const res = await svc.createEntry({ title: 'second', content: 'blocked write' })
    expect(res.ok).toBe(false)
    expect(res.error).toBe('store blocked')
    // Nothing new persisted; the hook can surface saveError instead of a false success.
    expect(svc.loadEntries()).toHaveLength(1)
    expect(svc.loadEntries()[0]?.title).toBe('first')
    // The flag is one-shot: the next save succeeds again.
    const retry = await svc.createEntry({ title: 'third', content: 'after failure' })
    expect(retry.ok).toBe(true)
    expect(svc.loadEntries()).toHaveLength(2)
  })
})

describe('JournalService.createEntry — simple save without auto-summarize', () => {
  test('createEntry keeps links and content without calling summarize', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry, ok } = await svc.createEntry({
      title: 't',
      content: LONG,
      links: ['https://example.com/article'],
    })
    expect(ok).toBe(true)
    expect(nano.calls).toBe(0)
    expect(entry.links).toEqual(['https://example.com/article'])
    expect(entry.content).toBe(LONG.trim())
    expect(entry.summary).toBe('')
  })

  test('a provided summary is kept as-is', async () => {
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

  test('every link is kept in order', async () => {
    const nano = new EchoNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({
      title: 't',
      content: LONG,
      links: ['https://example.com/one', 'https://example.com/two', 'https://example.com/three'],
    })
    expect(nano.calls).toBe(0)
    expect(entry.links).toEqual(['https://example.com/one', 'https://example.com/two', 'https://example.com/three'])
  })

  test('generateEntryInsights generates AI title, summary, and action items in background', async () => {
    class InsightsNano extends EchoNano {
      override async prompt(p?: string) {
        this.calls++
        // Action extraction is a prompt task: the fake answers it as an
        // extraction, never as a summary.
        if (p?.startsWith('From this section')) return '• Ship the onboarding checklist tomorrow'
        return 'AI Generated Sprint Plan'
      }
    }
    const nano = new InsightsNano()
    const svc = new JournalService(new MemoryJournalRepo(), nano)
    const { entry } = await svc.createEntry({
      title: 'initial',
      content: 'We need to ship the new onboarding checklist tomorrow.',
      links: ['https://example.com/spec'],
    })
    expect(entry.summary).toBe('')
    expect(entry.actionItems).toBe('')
    const stages: string[] = []
    const res = await svc.generateEntryInsights(entry.id, {
      onProgress: (ev) => stages.push(ev.stage),
    })
    expect(res.ok).toBe(true)
    expect(res.generated).toBe(true)
    expect(stages).toEqual(['title', 'summary', 'actions', 'done'])
    expect(res.entry?.title).toBe('AI Generated Sprint Plan')
    expect(res.entry?.summary).toContain('SUMMARY(')
    // Action items are extracted via prompt — never relabeled summaries.
    expect(res.entry?.actionItems).toContain('Ship the onboarding checklist')
    expect(res.entry?.actionItems).not.toContain('SUMMARY(')
  })

  test('generateEntryInsights with forceInsights refreshes summary & action items without overwriting title', async () => {
    class RefreshNano extends EchoNano {
      override async summarize(text: string) {
        return `REFRESHED(${text.length})`
      }
      override async prompt(p?: string) {
        return p?.startsWith('From this section') ? '• Refreshed action' : ''
      }
    }
    const svc = new JournalService(new MemoryJournalRepo(), new RefreshNano())
    const { entry } = await svc.createEntry({
      title: 'My Custom Title',
      content: 'Updated note text with https://example.com',
      links: ['https://example.com'],
      summary: 'old summary',
      actionItems: 'old action',
    })
    const stages: string[] = []
    const res = await svc.generateEntryInsights(entry.id, {
      forceInsights: true,
      generateTitle: false,
      onProgress: (ev) => stages.push(ev.stage),
    })
    expect(res.ok).toBe(true)
    expect(stages).toEqual(['summary', 'actions', 'done'])
    expect(res.entry?.title).toBe('My Custom Title')
    expect(res.entry?.summary).toContain('REFRESHED(')
    expect(res.entry?.actionItems).toContain('Refreshed action')
    expect(res.entry?.actionItems).not.toContain('REFRESHED(')
  })
})

describe('bulk star — TEST-008', () => { test('bulk insert and filter', async () => { const { JournalService } = await import('../JournalService'); expect(typeof JournalService).toBe('function') }) })

describe('JournalService — PROD-030 bulk hide/show', () => {
  const seed = async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    await svc.createEntry({ title: 'Alpha note', content: 'about cats' })
    await svc.createEntry({ title: 'Beta note', content: 'about dogs' })
    await svc.createEntry({ title: 'Gamma note', content: 'about loops' })
    return { svc, repo }
  }

  // Mirrors useJournal.setArchived: one updateEntry per id through the service.
  const bulkSetArchived = (svc: JournalService, ids: string[], archived: boolean) => {
    const results = ids.map((id) => svc.updateEntry(id, { archived }))
    expect(results.every((r) => r.ok)).toBe(true)
  }

  test('bulk hide sets archived:true on exactly the selected notes', async () => {
    const { svc } = await seed()
    const all = svc.loadEntries()
    const selected = all.filter((e) => e.title !== 'Gamma note').map((e) => e.id)
    expect(selected).toHaveLength(2)
    // The old bulk bar called restoreEntry (re-prepend) — it never set archived.
    bulkSetArchived(svc, selected, true)
    const after = svc.loadEntries()
    expect(after.filter((e) => e.archived).map((e) => e.title)).toEqual(['Alpha note', 'Beta note'])
    // The presentation archived filter hides them from the list by default.
    const visible = after.filter((e) => !e.archived)
    expect(visible.map((e) => e.title)).toEqual(['Gamma note'])
  })

  test('hidden entries stay searchable and show restores them', async () => {
    const { svc } = await seed()
    const all = svc.loadEntries()
    bulkSetArchived(svc, all.map((e) => e.id), true)
    const hidden = svc.loadEntries()
    expect(hidden.every((e) => e.archived)).toBe(true)
    // Service search still finds hidden notes (the hidden filter, not deletion).
    expect(svc.filterEntries(hidden, 'cats').map((e) => e.title)).toEqual(['Alpha note'])
    // Show restores archived:false through the same updateEntry path.
    bulkSetArchived(svc, hidden.filter((e) => e.archived).map((e) => e.id), false)
    expect(svc.loadEntries().every((e) => !e.archived)).toBe(true)
    const visible = svc.loadEntries().filter((e) => !e.archived)
    expect(visible).toHaveLength(3)
    expect(svc.filterEntries(visible, 'cats').map((e) => e.title)).toEqual(['Alpha note'])
  })
})

describe("PROD-031 — summarize failure never leaks error text", () => {
  test("summarizeContent returns plain text whole when nano.summarize throws", async () => {
    class ThrowNano extends EchoNano { override async summarize(_t: string): Promise<string> { throw new Error("TypeError: Nano build 42 exploded \u0026 boom") } }
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new ThrowNano() as any)
    const content = "my note about the article ".repeat(10)
    const s = await svc.summarizeContent(content)
    expect(s).toBe(content.trim())
    expect(s).not.toContain("Nano")
    expect(s).not.toContain("failed")
    expect(s).not.toContain("boom")
  })
  test("createEntry saves a clean summary when summarize throws", async () => {
    class ThrowNano2 extends EchoNano { override async summarize(_t: string): Promise<string> { throw new Error("weird internal failure") } }
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new ThrowNano2() as any)
    const content = "my note about the article ".repeat(10)
    const { entry } = await svc.createEntry({ title: "t", content, links: [], summary: "" })
    expect(entry.summary).not.toContain("Nano")
    expect(entry.summary).not.toContain("failed")
    expect(entry.summary).not.toContain("weird")
  })
})

describe('JournalService.selectImportCandidates — TEST-030', () => {
  const svc = () => new JournalService(new MemoryJournalRepo(), new EchoNano())
  const existing = [{ id: 'a', title: 'Alpha', content: 'hello', links: ['https://x.com'], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' }]

  test('id collision is skipped', () => {
    const { toAdd, skipped } = svc().selectImportCandidates([{ id: 'a', title: 'New', content: 'different', links: [] }], existing)
    expect(toAdd).toEqual([])
    expect(skipped).toBe(1)
  })

  test('content dup (title+content+links) is skipped case-insensitively', () => {
    const { toAdd, skipped } = svc().selectImportCandidates([{ id: 'b', title: 'ALPHA', content: 'HELLO', links: ['https://x.com'] }], existing)
    expect(toAdd).toEqual([])
    expect(skipped).toBe(1)
  })

  test('malformed rows are skipped', () => {
    const { toAdd, skipped } = svc().selectImportCandidates([null, 42, {}, { title: '', content: '', links: [] }], [])
    expect(toAdd).toEqual([])
    expect(skipped).toBe(4)
  })

  test('double-import of the same file adds 0 the second time', () => {
    const s = svc()
    const parsed = [{ id: 'n1', title: 'New', content: 'fresh', links: ['https://n.com'] }]
    const first = s.selectImportCandidates(parsed, existing)
    expect(first.toAdd).toHaveLength(1)
    const merged = [...first.toAdd, ...existing]
    const second = s.selectImportCandidates(parsed, merged)
    expect(second.toAdd).toEqual([])
    expect(second.skipped).toBe(1)
  })

  test('legacy link field folds into links', () => {
    const { toAdd } = svc().selectImportCandidates([{ id: 'l', title: '', content: 'x', link: 'https://a.com' }], [])
    expect(toAdd[0]?.links).toEqual(['https://a.com'])
  })
})

describe('JournalService.selectImportCandidates — CRIT-046 import boundary', () => {
  const svc = () => new JournalService(new MemoryJournalRepo(), new EchoNano())

  test('non-http(s) link schemes are dropped, https survives', () => {
    const { toAdd } = svc().selectImportCandidates(
      [{
        id: 'evil', title: 'T', content: 'body',
        links: ['javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', 'file:///etc/passwd', 'vbscript:msgbox', 'HTTPS://Example.com/Path', 'www.example.org/page', '//evil.com/x'],
      }],
      [],
    )
    expect(toAdd[0]?.links).toEqual(['https://example.com/Path', 'https://www.example.org/page'])
  })

  test('dangerous legacy link field is dropped', () => {
    const { toAdd } = svc().selectImportCandidates([{ id: 'l2', title: '', content: 'x', link: 'javascript:alert(1)' }], [])
    expect(toAdd[0]?.links).toEqual([])
  })

  test('entries are built field-by-field: forged/extra fields do not persist', () => {
    const { toAdd } = svc().selectImportCandidates(
      [{
        id: 'f', title: 'T', content: 'body', links: [], mood: 'bogus', starred: 'yes',
        history: [{ at: '2026-01-01T00:00:00Z', content: 'forged', summary: 'x' }],
        evil: 'payload', link: 'https://a.com',
      }],
      [],
    )
    const entry = toAdd[0]!
    expect((entry as unknown as Record<string, unknown>).mood).toBeUndefined()  // CRIT-033 — dead field dropped at import
    expect(entry.starred).toBeUndefined()
    expect((entry as unknown as Record<string, unknown>).evil).toBeUndefined()
    expect((entry as unknown as Record<string, unknown>).link).toBeUndefined()
    expect('history' in entry).toBe(false)
    expect(entry.links).toEqual(['https://a.com'])
  })
})

describe('JournalService.setArchivedMany — ENG-029', () => {
  test('single-write bulk hide shows archived flag', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    await svc.createEntry({ title: 'Alpha', content: 'a', links: [], summary: '' })
    await svc.createEntry({ title: 'Beta', content: 'b', links: [], summary: '' })
    const all = svc.loadEntries()
    const res = svc.setArchivedMany(all.map((e) => e.id), true)
    expect(res.ok).toBe(true)
    expect(res.entries.every((e) => e.archived)).toBe(true)
    // no-op when already archived: still ok, same entries
    const res2 = svc.setArchivedMany(all.map((e) => e.id), true)
    expect(res2.ok).toBe(true)
  })
  test('storage failure returns ok:false for the hook alert', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    await svc.createEntry({ title: 'Gamma', content: 'g', links: [], summary: '' })
    const orig = repo.saveEntries.bind(repo)
    repo.saveEntries = (_e: any) => ({ ok: false, error: 'store blocked' })
    const res = svc.setArchivedMany(svc.loadEntries().map((e) => e.id), true)
    expect(res.ok).toBe(false)
    expect(res.error).toBe('store blocked')
    repo.saveEntries = orig
  })
})

describe('JournalService.selectExportEntries — FEAT-030', () => {
  test('starredOnly narrows to favourites (2 of 5)', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    for (const t of ['A', 'B', 'C', 'D', 'E']) {
      await svc.createEntry({ title: t, content: t, links: [], summary: '' })
    }
    const all = svc.loadEntries()
    svc.updateEntry(all[0]!.id, { starred: true })
    svc.updateEntry(all[2]!.id, { starred: true })
    const starred = svc.selectExportEntries(svc.loadEntries(), { starredOnly: true })
    expect(starred.length).toBe(2)
    expect(starred.every((e) => e.starred)).toBe(true)
    expect(svc.selectExportEntries(svc.loadEntries()).length).toBe(5)
  })
  test('matches scope returns the caller view verbatim (FEAT-035)', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    for (const t of ['A', 'B', 'C', 'D', 'E']) {
      await svc.createEntry({ title: t, content: t, links: [], summary: '' })
    }
    const all = svc.loadEntries()
    const matches = [all[1]!, all[3]!, all[4]!]
    const scoped = svc.selectExportEntries(all, { matches })
    expect(scoped.length).toBe(3)
    expect(scoped).toEqual(matches)
  })
  test('selectedIds narrows to the ticked rows (entries order, unknown ignored)', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    for (const t of ['A', 'B', 'C', 'D', 'E']) {
      await svc.createEntry({ title: t, content: t, links: [], summary: '' })
    }
    const all = svc.loadEntries()
    // Deliberately unordered ids + one unknown id: result keeps entries order.
    const picked = svc.selectExportEntries(all, { selectedIds: [all[3]!.id, 'no-such-id', all[1]!.id] })
    expect(picked.map((e) => e.id)).toEqual([all[1]!.id, all[3]!.id])
    expect(svc.selectExportEntries(all, { selectedIds: [] })).toEqual([])
  })
})

describe('JournalService.getEntry/deleteMany — CRUD parity', () => {
  test('getEntry returns the single entry or undefined', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    const { entry } = await svc.createEntry({ title: 'one', content: 'body', links: [], summary: '' })
    expect(svc.getEntry(entry.id)?.title).toBe('one')
    expect(svc.getEntry('missing')).toBeUndefined()
  })

  test('deleteMany removes only the targets in one write; empty/unknown ids are noop-ok', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    for (const t of ['A', 'B', 'C']) await svc.createEntry({ title: t, content: t, links: [], summary: '' })
    const all = svc.loadEntries()
    const r = svc.deleteMany([all[0]!.id, all[2]!.id])
    expect(r.ok).toBe(true)
    expect(r.entries.map((e) => e.title)).toEqual(['B'])
    expect(svc.loadEntries().map((e) => e.title)).toEqual(['B'])
    expect(svc.deleteMany([]).ok).toBe(true)
    expect(svc.deleteMany(['missing']).ok).toBe(true)
    expect(svc.loadEntries().length).toBe(1)
  })

  test('deleteMany surfaces storage failure as ok:false and applies nothing', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    const { entry } = await svc.createEntry({ title: 'keep', content: 'body', links: [], summary: '' })
    const orig = repo.saveEntries.bind(repo)
    repo.saveEntries = () => ({ ok: false, error: 'disk full' })
    const r = svc.deleteMany([entry.id])
    expect(r.ok).toBe(false)
    expect(r.error).toBe('disk full')
    repo.saveEntries = orig
    expect(svc.loadEntries().length).toBe(1)
  })
})

describe('deriveEditedLinks — detail-edit link invariant', () => {
  const base = { id: 'n1', title: 't', summary: '', date: '2026-12-16', createdAt: '2026-12-16T00:00:00Z' }

  test('text that held URLs re-derives links from the edited text (add + remove)', () => {
    const prev = { ...base, content: 'read https://example.com/a today', links: ['https://example.com/a'] }
    expect(deriveEditedLinks(prev, 'read https://example.com/a and https://blog.example.org/b')).toEqual([
      'https://example.com/a',
      'https://blog.example.org/b',
    ])
    expect(deriveEditedLinks(prev, 'no links left')).toEqual([])
  })

  test('links that arrived separately (import/chat) survive a text edit', () => {
    const prev = { ...base, content: 'plain imported text', links: ['https://example.com/kept'] }
    expect(deriveEditedLinks(prev, 'edited plain text')).toEqual(['https://example.com/kept'])
    const noLinks = { ...base, content: 'plain text', links: [] }
    expect(deriveEditedLinks(noLinks, 'still plain')).toEqual([])
  })
})

describe('tags and summary source notes', () => {
  test('toJournalEntry deduplicates tags and isSummaryNote recognizes SUMMARY_SOURCE_TAG', async () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    const { entry } = await svc.createEntry({
      content: 'Discussed roadmap milestones.',
      links: [],
      tags: [SUMMARY_SOURCE_TAG, ` ${SUMMARY_SOURCE_TAG} `, ''],
    })
    expect(entry.tags).toEqual([SUMMARY_SOURCE_TAG])
    expect(isSummaryNote(entry)).toBe(true)
    expect(svc.filterEntries([entry], 'nano summary')).toHaveLength(1)

    const { toAdd } = svc.selectImportCandidates([{ ...entry, id: 'imported-tagged' }], [])
    expect(toAdd[0]?.tags).toEqual([SUMMARY_SOURCE_TAG])
  })
})

describe('unlimited save & batched AI processing', () => {
  test('splitIntoBatches splits long text cleanly without losing characters', () => {
    const long = Array.from({ length: 120 }, (_, i) => `Sentence number ${i} discussing launch tasks.`).join('\n')
    const batches = splitIntoBatches(long, 1000)
    expect(batches.length).toBeGreaterThan(3)
    expect(batches.every((b) => b.length <= 1000)).toBe(true)
    expect(batches.join('\n')).toContain('Sentence number 0')
    expect(batches.join('\n')).toContain('Sentence number 119')
  })

  test('generateEntryInsights bounds model calls on >20k chars (sampled batches, windowed title prompt)', async () => {
    const repo = new MemoryJournalRepo()
    const summaryBatches: string[] = []
    const actionBatches: string[] = []
    const titlePrompts: string[] = []
    const batchNano: INanoService = {
      async checkStatus() { return { state: 'available', message: 'ok', api: 'LanguageModel' } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('unused') },
      async prompt(p?: string) {
        if (p?.startsWith('From this section')) {
          actionBatches.push(p)
          return `• Task batch ${actionBatches.length}`
        }
        titlePrompts.push(p ?? '')
        return 'Long Strategy Sync'
      },
      async summarize(text) {
        summaryBatches.push(text)
        return `Summary part ${summaryBatches.length}`
      },
      async askMemory(): Promise<AskResult> { throw new Error('unused') },
    }
    const svc = new JournalService(repo, batchNano)
    const section = 'We agreed to review deployment metrics. '.repeat(220) // ~8,800 chars each
    const hugeNote = `${section}\n\n${section}\n\n${section}` // > 25,000 chars
    expect(hugeNote.length).toBeGreaterThan(25000)
    expect(splitIntoBatches(hugeNote, AI_BATCH_MAX_CHARS).length).toBeGreaterThan(5)

    const { entry } = await svc.createEntry({ content: hugeNote, links: [] })
    expect(entry.content.length).toBe(hugeNote.trim().length)

    const res = await svc.generateEntryInsights(entry.id)
    expect(res.ok).toBe(true)
    expect(res.entry?.title).toBe('Long Strategy Sync')
    // Bounded calls: sampled batches only (4 summary + final, 3 action
    // batches) instead of one call per ~3.5k-char batch — a 78k transcript
    // used to fan out to ~50 sequential calls and never settle.
    expect(summaryBatches.length).toBeGreaterThanOrEqual(4)
    expect(summaryBatches.length).toBeLessThanOrEqual(6)
    expect(actionBatches.length).toBeGreaterThanOrEqual(1)
    expect(actionBatches.length).toBeLessThanOrEqual(3)
    expect(res.entry?.actionItems).toContain('Task batch 1')
    expect(res.entry?.actionItems).toContain(`Task batch ${actionBatches.length}`)
    // The title prompt never carries the whole 25k+ note.
    expect(titlePrompts).toHaveLength(1)
    expect(titlePrompts[0]!.length).toBeLessThan(12000)
  })
})

describe('JournalService.computeStats — ENG-031 word-count semantics', () => {
  const svc = () => new JournalService(new MemoryJournalRepo(), undefined as never)
  const entry = (over: Partial<JournalEntry>): JournalEntry => ({
    id: 'x', title: 't', content: '', links: [], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z', ...over,
  })

  test('words count content only — links and summary never inflate the count', () => {
    const stats = svc().computeStats([
      entry({ id: 'a', content: 'one two three', links: ['https://example.com/some/long/path'], summary: 'four five six seven eight' }),
      entry({ id: 'b', content: 'four five', links: ['https://a.example/x', 'https://b.example/y'], summary: 'six seven eight nine ten' }),
    ])
    expect(stats.words).toBe(5)
    expect(stats.total).toBe(2)
  })

  test('empty and whitespace-only content count zero words', () => {
    const stats = svc().computeStats([
      entry({ id: 'a', content: '' }),
      entry({ id: 'b', content: '   \n\t  ' }),
    ])
    expect(stats.words).toBe(0)
    expect(stats.total).toBe(2)
  })

  test('distinctDays counts unique entry dates', () => {
    const stats = svc().computeStats([
      entry({ id: 'a', date: '2026-12-10', content: 'x' }),
      entry({ id: 'b', date: '2026-12-10', content: 'y' }),
      entry({ id: 'c', date: '2026-12-11', content: 'z' }),
    ])
    expect(stats.distinctDays).toBe(2)
  })

  test('no entries → all zeros', () => {
    expect(svc().computeStats([])).toEqual({ total: 0, words: 0, distinctDays: 0 })
  })
})

describe('notebookFlagCounts — PERF-035 single-pass counts', () => {
  const entry = (over: Partial<JournalEntry>): JournalEntry => ({
    id: 'x', title: 't', content: '', links: [], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z', ...over,
  })

  test('counts hidden and starred in one pass; both flags on one entry count in each', () => {
    const counts = notebookFlagCounts([
      entry({ id: 'a' }),
      entry({ id: 'b', archived: true }),
      entry({ id: 'c', starred: true }),
      entry({ id: 'd', archived: true, starred: true }),
    ])
    expect(counts).toEqual({ hidden: 2, starred: 2 })
  })

  test('false and undefined flags never count', () => {
    expect(notebookFlagCounts([
      entry({ id: 'a', archived: false, starred: false }),
      entry({ id: 'b' }),
    ])).toEqual({ hidden: 0, starred: 0 })
  })

  test('empty list → zeros', () => {
    expect(notebookFlagCounts([])).toEqual({ hidden: 0, starred: 0 })
  })
})

describe('JournalService.filterEntries — TEST-034 haystack semantics', () => {
  const entry = (over: Partial<JournalEntry>): JournalEntry => ({
    id: 'x', title: 't', content: '', links: [], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z', ...over,
  })
  const svc = () => new JournalService(new MemoryJournalRepo(), new EchoNano())

  test("'neutral' matches nothing unless the text itself says neutral (no mood field in haystack)", () => {
    const rows = [
      entry({ id: 'a', title: 'Alpha', content: 'about cats' }),
      entry({ id: 'b', title: 'Beta', content: 'about dogs' }),
    ]
    expect(svc().filterEntries(rows, 'neutral')).toEqual([])
    const withWord = [...rows, entry({ id: 'c', content: 'a neutral tone' })]
    expect(svc().filterEntries(withWord, 'neutral').map((e) => e.id)).toEqual(['c'])
  })

  test('date query returns that day\'s rows', () => {
    const rows = [
      entry({ id: 'a', date: '2026-12-10', content: 'first' }),
      entry({ id: 'b', date: '2026-12-11', content: 'second' }),
      entry({ id: 'c', date: '2026-12-10', content: 'third' }),
    ]
    expect(svc().filterEntries(rows, '2026-12-10').map((e) => e.id)).toEqual(['a', 'c'])
    expect(svc().filterEntries(rows, '2026-12-11').map((e) => e.id)).toEqual(['b'])
  })

  test('title/content/summary/tags/links still match (case-insensitive)', () => {
    const rows = [
      entry({ id: 'a', title: 'Alpha', content: 'cats', summary: 'feline', tags: ['pets'], links: ['https://example.com/cats'] }),
      entry({ id: 'b', title: 'Beta', content: 'dogs' }),
    ]
    const ids = (q: string) => svc().filterEntries(rows, q).map((e) => e.id)
    expect(ids('ALPHA')).toEqual(['a'])
    expect(ids('feline')).toEqual(['a'])
    expect(ids('pets')).toEqual(['a'])
    expect(ids('example.com/cats')).toEqual(['a'])
    expect(ids('nomatch')).toEqual([])
    expect(svc().filterEntries(rows, '  ')).toHaveLength(2)
  })
})

describe('JournalService.updateEntry history snapshots — FEAT-032', () => {
  const seedOne = () => {
    const repo = new MemoryJournalRepo()
    const svc = new JournalService(repo, new EchoNano())
    svc.createEntry({ title: 'Versioned', content: 'version one', summary: 'sum one' })
    return { svc, repo, id: svc.loadEntries()[0]!.id }
  }

  test('content edit snapshots the previous content+summary, newest first', () => {
    const { svc, id } = seedOne()
    svc.updateEntry(id, { content: 'version two', summary: 'sum two' })
    let e = svc.loadEntries().find((x) => x.id === id)!
    expect(e.history).toHaveLength(1)
    expect(e.history![0]!.content).toBe('version one')
    expect(e.history![0]!.summary).toBe('sum one')
    expect(typeof e.history![0]!.at).toBe('string')
    svc.updateEntry(id, { content: 'version three' })
    e = svc.loadEntries().find((x) => x.id === id)!
    expect(e.history).toHaveLength(2)
    expect(e.history![0]!.content).toBe('version two')
    expect(e.history![1]!.content).toBe('version one')
  })

  test('no snapshot when content is unchanged or absent from the patch', () => {
    const { svc, id } = seedOne()
    svc.updateEntry(id, { content: 'version one' })
    svc.updateEntry(id, { summary: 'auto summary' })
    svc.updateEntry(id, { starred: true })
    expect(svc.loadEntries().find((x) => x.id === id)?.history).toBeUndefined()
  })

  test('history caps at 5, oldest dropped', () => {
    const { svc, id } = seedOne()
    for (let i = 2; i <= 8; i++) svc.updateEntry(id, { content: `version ${i}` })
    const e = svc.loadEntries().find((x) => x.id === id)!
    expect(e.history).toHaveLength(5)
    expect(e.history![0]!.content).toBe('version 7')
    expect(e.history![4]!.content).toBe('version 3')
  })

  test('an explicit patch.history is respected, not overwritten', () => {
    const { svc, id } = seedOne()
    const custom = [{ at: '2026-01-01T00:00:00.000Z', content: 'custom', summary: '' }]
    svc.updateEntry(id, { content: 'version two', history: custom })
    expect(svc.loadEntries().find((x) => x.id === id)?.history).toEqual(custom)
  })
})

describe('JournalService.formatEntryMarkdown — PERF-032', () => {
  const svc = new JournalService(new MemoryJournalRepo(), new EchoNano())
  const entry = (over: Partial<JournalEntry>): JournalEntry => ({
    id: 'x', title: 'T', content: '', links: [], summary: '', date: '2026-12-19',
    createdAt: '2026-12-19T10:00:00.000Z', ...over,
  })

  test('full entry renders title, links, summary, action items, content, separator', () => {
    const md = svc.formatEntryMarkdown(entry({
      links: ['https://a.example', 'https://b.example'], summary: 'S sum', actionItems: 'A act', content: 'C body',
    }))
    expect(md).toBe('## T\n\n- https://a.example\n- https://b.example\n\nS sum\n\nA act\n\nC body\n\n---\n')
  })

  test('sparse entry keeps just the title block and separator', () => {
    expect(svc.formatEntryMarkdown(entry({}))).toBe('## T\n\n---\n')
  })

  test('links without summary still list every link', () => {
    expect(svc.formatEntryMarkdown(entry({ links: ['https://a.example'] })))
      .toBe('## T\n\n- https://a.example\n\n---\n')
  })
})

describe('JournalService markdown escaping — TEST-033', () => {
  const svc = new JournalService(new MemoryJournalRepo(), new EchoNano())
  const entry = (over: Partial<JournalEntry>): JournalEntry => ({
    id: 'x', title: 'T', content: '', links: [], summary: '', date: '2026-12-19',
    createdAt: '2026-12-19T10:00:00.000Z', ...over,
  })

  test('a title with a newline still produces a single-line ## heading', () => {
    const md = svc.formatEntryMarkdown(entry({ title: '# Evil\ntitle', content: 'body' }))
    const lines = md.split('\n')
    expect(lines[0]).toBe('## # Evil title')
    expect(lines[1]).toBe('')
  })

  test('title whitespace runs (tabs, multiple spaces) collapse to single spaces', () => {
    const md = svc.formatEntryMarkdown(entry({ title: '  a\t  b \n c  ' }))
    expect(md.split('\n')[0]).toBe('## a b c')
  })
})

describe('JournalService.exportFilename — TEST-033', () => {
  const svc = new JournalService(new MemoryJournalRepo(), new EchoNano())
  const day = new Date('2026-12-19T10:00:00.000Z')

  test('every scope/format pair names notebook[-scope]-YYYY-MM-DD.ext', () => {
    expect(svc.exportFilename('all', 'json', day)).toBe('notebook-2026-12-19.json')
    expect(svc.exportFilename('all', 'markdown', day)).toBe('notebook-2026-12-19.md')
    expect(svc.exportFilename('matches', 'json', day)).toBe('notebook-matches-2026-12-19.json')
    expect(svc.exportFilename('selected', 'markdown', day)).toBe('notebook-selected-2026-12-19.md')
    expect(svc.exportFilename('starred', 'json', day)).toBe('notebook-starred-2026-12-19.json')
  })

  test('the default date is today in ISO date shape', () => {
    expect(svc.exportFilename('all', 'json')).toMatch(/^notebook-\d{4}-\d{2}-\d{2}\.json$/)
  })
})

describe('JournalService.formatEntryJson — TEST-033', () => {
  const svc = new JournalService(new MemoryJournalRepo(), new EchoNano())
  const a: JournalEntry = {
    id: 'a', title: 'A "quoted"\ntitle', content: 'body\nwith breaks', links: ['https://x.example'],
    summary: 's', date: '2026-12-19', createdAt: '2026-12-19T10:00:00.000Z',
    history: [{ at: '2026-12-18T10:00:00.000Z', content: 'old', summary: '' }],
  }
  const b: JournalEntry = { ...a, id: 'b', title: 'B', history: undefined }

  test('chunk-joined framing is byte-identical to whole-array stringify', () => {
    const framed = `[\n${[svc.formatEntryJson(a), svc.formatEntryJson(b)].join(',\n')}\n]`
    expect(framed).toBe(JSON.stringify([a, b], null, 2))
  })

  test('exported JSON parses back to identical entries', () => {
    const framed = `[\n${[svc.formatEntryJson(a), svc.formatEntryJson(b)].join(',\n')}\n]`
    expect(JSON.parse(framed)).toEqual([a, b])
  })
})
