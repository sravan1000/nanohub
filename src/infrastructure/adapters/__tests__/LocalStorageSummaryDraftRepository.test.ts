// TEST-030 — LocalStorageSummaryDraftRepository round-trip/corrupt/quota tests.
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

describe('LocalStorageSummaryDraftRepository — round-trip', () => {
  test('saveDraft then loadDraft round-trips', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    repo.saveDraft({ transcript: 'hello world', summary: 'hi', notesTitle: 't' })
    const loaded = repo.loadDraft()
    expect(loaded).toEqual({ transcript: 'hello world', summary: 'hi', notesTitle: 't' })
  })

  test('corrupt JSON returns null', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, 'not-json{{{')
    expect(repo.loadDraft()).toBeNull()
  })

  test('missing transcript returns null', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, JSON.stringify({ summary: 'x', notesTitle: 'y' }))
    expect(repo.loadDraft()).toBeNull()
  })

  test('non-string transcript returns null', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_DRAFT, JSON.stringify({ transcript: 123, summary: 's', notesTitle: 't' }))
    expect(repo.loadDraft()).toBeNull()
  })

  // CRIT-027 — quota throws are REPORTED (ok:false), not swallowed; the
  // previous best-effort-swallow expectation is superseded by §7.
  test('quota-throw on save is reported as ok:false (CRIT-027)', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    const orig = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === STORAGE_KEYS.SUMMARY_DRAFT) {
        const e: any = new Error('QuotaExceededError')
        e.name = 'QuotaExceededError'
        throw e
      }
      return orig(k, v)
    }) as any
    const res = repo.saveDraft({ transcript: 'x', summary: 'y', notesTitle: 'z' })
    expect(res.ok).toBe(false)
    expect(res.error).toBeTruthy()
    // load still null because save failed
    expect(repo.loadDraft()).toBeNull()
    storage.setItem = orig
  })

  test('saveDraft reports ok on success (CRIT-027)', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    expect(repo.saveDraft({ transcript: 'x', summary: '', notesTitle: '' }).ok).toBe(true)
  })

  test('clearDraft removes key', () => {
    const repo = new LocalStorageSummaryDraftRepository()
    repo.saveDraft({ transcript: 'x', summary: '', notesTitle: '' })
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)).not.toBeNull()
    repo.clearDraft()
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_DRAFT)).toBeNull()
    expect(repo.loadDraft()).toBeNull()
  })
})
