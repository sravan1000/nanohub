// ENG-032 — harden chat persistence: corrupt JSON backup, quota vs empty kinds,
// and single-parse caching.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageChatRepository } from '../LocalStorageChatRepository'
import type { ChatSession } from '../../../domain/entities/Chat'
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

const session = (id: string): ChatSession => ({
  id,
  title: `t-${id}`,
  messages: [],
  createdAt: '2026-12-10T00:00:00Z',
  updatedAt: '2026-12-10T00:00:00Z',
})

describe('LocalStorageChatRepository — ENG-032 corrupt backup', () => {
  test('corrupt primary restores prior backup and marks recovered', () => {
    const repo = new LocalStorageChatRepository()
    const good = [session('a'), session('b')]
    const first = repo.saveSessions(good)
    expect(first.ok).toBe(true)
    // save a second time to create backup of first
    const second = [session('c')]
    repo.saveSessions(second)
    // backup should hold first payload (good)
    const backupRaw = storage.getItem(STORAGE_KEYS.CHAT_BACKUP)
    expect(backupRaw).not.toBeNull()
    const backup = JSON.parse(backupRaw!) as ChatSession[]
    expect(backup.length).toBe(2)
    // corrupt primary
    storage.setItem(STORAGE_KEYS.CHAT_SESSIONS, 'not-json{{{')
    // next load should restore backup
    const restored = repo.loadSessions()
    expect(restored.length).toBe(2)
    expect(restored.map((s) => s.id).sort()).toEqual(['a', 'b'])
    const meta = repo.getLoadMeta()
    expect(meta.corrupt).toBe(true)
    expect(meta.recovered).toBe(true)
    expect(meta.hadBackup).toBe(true)
    // primary should now be valid again
    const primaryNow = storage.getItem(STORAGE_KEYS.CHAT_SESSIONS)
    expect(JSON.parse(primaryNow!).length).toBe(2)
  })

  test('corrupt primary with no backup marks corrupt recovered false', () => {
    const repo = new LocalStorageChatRepository()
    storage.setItem(STORAGE_KEYS.CHAT_SESSIONS, 'bad json')
    // no backup
    const restored = repo.loadSessions()
    expect(restored).toEqual([])
    const meta = repo.getLoadMeta()
    expect(meta.corrupt).toBe(true)
    expect(meta.recovered).toBe(false)
    expect(meta.hadBackup).toBe(false)
  })

  test('quota error is distinguished as kind quota', () => {
    const repo = new LocalStorageChatRepository()
    repo.saveSessions([session('a')])
    // mock localStorage.setItem to throw QuotaExceededError on next save
    const origSet = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === STORAGE_KEYS.CHAT_SESSIONS) {
        const e: any = new Error('QuotaExceededError: quota exceeded')
        e.name = 'QuotaExceededError'
        throw e
      }
      // allow backup write to go through but we want primary to fail
      // For this test, make backup also throw quota if it's the second key
      // just delegate to orig
      return origSet(k, v)
    }) as any
    const r = repo.saveSessions([session('b')])
    expect(r.ok).toBe(false)
    expect(r.kind).toBe('quota')
    storage.setItem = origSet
  })

  test('empty save is distinguished as kind empty', () => {
    const repo = new LocalStorageChatRepository()
    repo.saveSessions([session('a')])
    const r = repo.saveSessions([])
    expect(r.ok).toBe(true)
    expect(r.kind).toBe('empty')
    // primary is empty array
    expect(repo.loadSessions()).toEqual([])
  })

  test('init does one parse — second load without change hits cache', () => {
    const repo = new LocalStorageChatRepository()
    repo.saveSessions([session('x')])
    // reset parse count by creating fresh repo and doing single save then two loads
    // Fresh repo: storage already has data, but _parseCount is 0
    const repo2 = new LocalStorageChatRepository()
    const cached = repo2.getParseCount?.()
    // initial parse count should be 0 before any load for repo2
    expect(cached).toBe(0)
    repo2.loadSessions()
    const afterFirst = repo2.getParseCount?.() ?? -1
    // first load parses once
    expect(afterFirst).toBeGreaterThanOrEqual(1)
    repo2.loadSessions()
    const afterSecond = repo2.getParseCount?.() ?? -1
    // second load should not increment (cache hit)
    expect(afterSecond).toBe(afterFirst)
  })
})
