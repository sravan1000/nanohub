// FEAT-030 — multi-draft history (small list, cap 4, legacy migration).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageSummaryDraftRepository } from '../LocalStorageSummaryDraftRepository'
import { STORAGE_KEYS } from '../../persistence/keys'

function makeStorage() {
  const map = new Map<string, string>()
  const storage = {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    clear: () => map.clear(),
  }
  return storage
}

let storage: ReturnType<typeof makeStorage>
beforeEach(() => {
  storage = makeStorage()
  ;(globalThis as any).localStorage = storage
})

const entry = (id: string, transcript: string, updatedAt: number) => ({
  id, transcript, summary: '', notesTitle: '', updatedAt,
})

describe('LocalStorageSummaryDraftRepository — FEAT-030 list', () => {
  test('upsert two drafts, loadDrafts returns both newest first', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    expect(repo.upsertDraft(entry('a', 'first listen', 100)).ok).toBe(true)
    expect(repo.upsertDraft(entry('b', 'second listen', 200)).ok).toBe(true)
    const loaded = repo.loadDrafts()
    expect(loaded.map((d) => d.id)).toEqual(['b', 'a'])
    expect(loaded[1]!.transcript).toBe('first listen')
  })

  test('upsert same id replaces instead of duplicating', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    repo.upsertDraft(entry('a', 'draft one', 100))
    repo.upsertDraft(entry('a', 'draft one edited', 300))
    const loaded = repo.loadDrafts()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]!.transcript).toBe('draft one edited')
    expect(loaded[0]!.updatedAt).toBe(300)
  })

  test('cap keeps newest 4 and drops the oldest', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    for (let i = 1; i <= 5; i++) repo.upsertDraft(entry(`d${i}`, `listen ${i}`, i * 100))
    const loaded = repo.loadDrafts()
    expect(loaded.map((d) => d.id)).toEqual(['d5', 'd4', 'd3', 'd2'])
  })

  test('deleteDraft removes one; unknown id is an ok no-op', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    repo.upsertDraft(entry('a', 'one', 100))
    repo.upsertDraft(entry('b', 'two', 200))
    expect(repo.deleteDraft('a').ok).toBe(true)
    expect(repo.loadDrafts().map((d) => d.id)).toEqual(['b'])
    expect(repo.deleteDraft('nope').ok).toBe(true)
    expect(repo.loadDrafts()).toHaveLength(1)
  })

  test('clearDrafts empties the list and removes both keys', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    repo.upsertDraft(entry('a', 'one', 100))
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, JSON.stringify({ transcript: 'legacy', summary: '', notesTitle: '' }))
    repo.clearDrafts()
    expect(repo.loadDrafts()).toEqual([])
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFTS)).toBeNull()
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)).toBeNull()
  })

  test('corrupt JSON returns empty list', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFTS, 'not-json{{{')
    expect(repo.loadDrafts()).toEqual([])
  })

  test('entries without a string transcript or id are skipped; fields coerce', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFTS, JSON.stringify([
      { id: 'ok', transcript: 'kept', summary: 42, notesTitle: null, updatedAt: 'x' },
      { transcript: 'no id', summary: '', notesTitle: '', updatedAt: 5 },
      { id: 'bad', transcript: 123, summary: '', notesTitle: '', updatedAt: 9 },
    ]))
    const loaded = repo.loadDrafts()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]).toEqual({ id: 'ok', transcript: 'kept', summary: '', notesTitle: '', updatedAt: 0 })
  })

  test('legacy single draft migrates into the list on first load', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, JSON.stringify({ transcript: 'old listen', summary: 's', notesTitle: 't' }))
    const loaded = repo.loadDrafts()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]!.transcript).toBe('old listen')
    expect(loaded[0]!.summary).toBe('s')
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)).toBeNull()
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFTS)).not.toBeNull()
    // second load reads the migrated list, not a re-migration
    expect(repo.loadDrafts()).toHaveLength(1)
  })

  test('quota-throw on upsert is reported as ok:false (CRIT-027)', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    const orig = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === STORAGE_KEYS.SUMMARY_DRAFTS) {
        const e: any = new Error('QuotaExceededError')
        e.name = 'QuotaExceededError'
        throw e
      }
      return orig(k, v)
    }) as any
    const res = repo.upsertDraft(entry('a', 'x', 1))
    expect(res.ok).toBe(false)
    expect(res.error).toBeTruthy()
    expect(repo.loadDrafts()).toEqual([])
    storage.setItem = orig
  })
})
