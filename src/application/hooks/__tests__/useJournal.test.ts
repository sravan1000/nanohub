// TEST-029 — hook tests for draft autosave/restore and save-error routing,
// the exact regression class this project already burned on (silent save
// failures). Needs a DOM (happy-dom) to render the hook with
// @testing-library/react's renderHook/act.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()

const { renderHook, act, waitFor } = await import('@testing-library/react')
const { useJournal } = await import('../useJournal')
const { setContainer, getContainer } = await import('../../container')
const { JournalService } = await import('../../../domain/services/JournalService')
const { toJournalEntry } = await import('../../../domain/entities/JournalEntry')

import type { IJournalRepository, SaveResult, StorageResult } from '../../../domain/ports/IJournalRepository'
import type { CreateJournalEntryInput, JournalEntry } from '../../../domain/entities/JournalEntry'
import type { INanoService } from '../../../domain/ports/INanoService'
import type { AskResult, NanoSessionLike } from '../../../domain/entities/NanoTypes'

class MemoryJournalRepo implements IJournalRepository {
  entries: JournalEntry[] = []
  draft = ''
  meta: Record<string, unknown> = { seeded: '1' } // skip the sample-data seed effect — not under test here
  failNextSave = false
  loadEntries() { return [...this.entries] }
  saveEntries(entries: JournalEntry[]): StorageResult {
    this.entries = [...entries]
    return { ok: true }
  }
  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry> {
    if (this.failNextSave) {
      this.failNextSave = false
      return { entries: [...this.entries], result: { ok: false, error: 'disk full' } }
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
  clearAll() { this.entries = [] }
  seedSampleData() { return [] }
  loadMeta() { return this.meta }
  saveMeta(meta: Record<string, unknown>): StorageResult {
    this.meta = { ...this.meta, ...meta }
    return { ok: true }
  }
  loadDraft() { return this.draft }
  saveDraft(draft: string): StorageResult {
    this.draft = draft
    return { ok: true }
  }
  clearDraft() { this.draft = '' }
}

class StubNano implements INanoService {
  async summarize(text: string) { return text.slice(0, 40) }
  async checkStatus() { return { state: 'unavailable' as const, message: 'test', api: 'none' as const } }
  async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') }
  async prompt() { return '' }
  async askMemory(): Promise<AskResult> { throw new Error('no ask in test') }
}

function freshRepo(): MemoryJournalRepo {
  const repo = new MemoryJournalRepo()
  setContainer({ ...getContainer(), journalRepo: repo, journalService: new JournalService(repo, new StubNano()) })
  return repo
}

describe('useJournal — draft autosave/restore + save-error routing (TEST-029)', () => {
  beforeEach(() => {
    freshRepo()
  })

  test('typing debounce-autosaves the draft through the repo', async () => {
    const repo = freshRepo()
    const { result } = renderHook(() => useJournal())
    act(() => { result.current.setContent('half-written note') })
    expect(repo.draft).toBe('') // not yet — the 300ms debounce hasn't fired
    await waitFor(() => expect(repo.draft).toBe('half-written note'), { timeout: 1000 })
  })

  test('emptying the content clears the autosaved draft', async () => {
    const repo = freshRepo()
    const { result } = renderHook(() => useJournal())
    act(() => { result.current.setContent('something') })
    await waitFor(() => expect(repo.draft).toBe('something'), { timeout: 1000 })
    act(() => { result.current.setContent('') })
    await waitFor(() => expect(repo.draft).toBe(''), { timeout: 1000 })
  })

  test('a draft already in the repo is restored into content on mount', () => {
    const repo = freshRepo()
    repo.draft = 'restored half-written note'
    const { result } = renderHook(() => useJournal())
    expect(result.current.content).toBe('restored half-written note')
  })

  test('a failed save surfaces saveError and does not clear the draft', async () => {
    const repo = freshRepo()
    repo.failNextSave = true
    const { result } = renderHook(() => useJournal())
    act(() => { result.current.setContent('this save will fail') })
    await act(async () => { await result.current.handleSave() })
    expect(result.current.saveError).toContain("Couldn't save")
    expect(result.current.content).toBe('this save will fail') // not cleared on failure
    expect(repo.entries.length).toBe(0) // nothing persisted
  })

  test('a successful save clears saveError, content, and the draft', async () => {
    const repo = freshRepo()
    const { result } = renderHook(() => useJournal())
    act(() => { result.current.setContent('a note that saves fine') })
    await act(async () => { await result.current.handleSave() })
    expect(result.current.saveError).toBe('')
    expect(result.current.content).toBe('')
    expect(repo.entries.length).toBe(1)
    await waitFor(() => expect(repo.draft).toBe(''), { timeout: 1000 })
  })
})

afterAll(() => {
  GlobalRegistrator.unregister()
})
