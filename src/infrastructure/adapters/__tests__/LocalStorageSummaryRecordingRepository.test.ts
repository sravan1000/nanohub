// CRUD-parity adapter pin for the summary recordings collection,
// mirroring LocalStorageSummaryDraftRepository.test.ts storage fakes.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageSummaryRecordingRepository } from '../LocalStorageSummaryRecordingRepository'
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

describe('LocalStorageSummaryRecordingRepository — CRUD round-trip', () => {
  test('create → list → get → update → delete', () => {
    const repo = new LocalStorageSummaryRecordingRepository()
    const created = repo.createRecording({ transcript: 'hello listen world', summary: 'hi', title: 'My listen' })
    expect(created.result.ok).toBe(true)
    expect(created.data?.title).toBe('My listen')
    expect(repo.loadRecordings().length).toBe(1)
    expect(repo.getRecording(created.data!.id)?.transcript).toBe('hello listen world')

    const updated = repo.updateRecording(created.data!.id, { title: 'Renamed listen' })
    expect(updated.result.ok).toBe(true)
    expect(repo.getRecording(created.data!.id)?.title).toBe('Renamed listen')
    expect(repo.getRecording(created.data!.id)?.id).toBe(created.data!.id)

    const deleted = repo.deleteRecording(created.data!.id)
    expect(deleted.result.ok).toBe(true)
    expect(repo.loadRecordings()).toEqual([])
    expect(repo.getRecording(created.data!.id)).toBeUndefined()
  })

  test('corrupt stored JSON loads as empty, malformed rows are dropped', () => {
    const repo = new LocalStorageSummaryRecordingRepository()
    storage.setItem(STORAGE_KEYS.SUMMARY_RECORDINGS, 'not-json{{{')
    expect(repo.loadRecordings()).toEqual([])
    storage.setItem(STORAGE_KEYS.SUMMARY_RECORDINGS, JSON.stringify([{ nope: true }, { id: 'ok', transcript: 'kept' }]))
    const loaded = repo.loadRecordings()
    expect(loaded.length).toBe(1)
    expect(loaded[0]!.id).toBe('ok')
  })

  test('quota-throw on save reports ok:false instead of swallowing', () => {
    const repo = new LocalStorageSummaryRecordingRepository()
    const orig = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === STORAGE_KEYS.SUMMARY_RECORDINGS) {
        const e: any = new Error('QuotaExceededError')
        e.name = 'QuotaExceededError'
        throw e
      }
      return orig(k, v)
    }) as any
    const created = repo.createRecording({ transcript: 'x' })
    expect(created.result.ok).toBe(false)
    expect(repo.loadRecordings()).toEqual([])
    storage.setItem = orig
  })

  test('clearAll removes the key and reports ok', () => {
    const repo = new LocalStorageSummaryRecordingRepository()
    repo.createRecording({ transcript: 'x' })
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_RECORDINGS)).not.toBeNull()
    const r = repo.clearAll()
    expect(r.ok).toBe(true)
    expect(storage.getItem(STORAGE_KEYS.SUMMARY_RECORDINGS)).toBeNull()
    expect(repo.loadRecordings()).toEqual([])
  })

  test('recordings survive a fresh repository instance (reload)', () => {
    const repo = new LocalStorageSummaryRecordingRepository()
    repo.createRecording({ transcript: 'persist me', template: 'idea', lang: 'hi-IN' })
    const reloaded = new LocalStorageSummaryRecordingRepository().loadRecordings()
    expect(reloaded.length).toBe(1)
    expect(reloaded[0]!.template).toBe('idea')
    expect(reloaded[0]!.lang).toBe('hi-IN')
  })
})
