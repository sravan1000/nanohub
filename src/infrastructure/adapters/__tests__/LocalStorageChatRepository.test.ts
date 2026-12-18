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

  test('CRIT-028 — quota failure on the backup write never blocks the primary save', () => {
    const repo = new LocalStorageChatRepository()
    repo.saveSessions([session('a')])
    const origSet = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === STORAGE_KEYS.CHAT_BACKUP) {
        const e: any = new Error('QuotaExceededError: quota exceeded')
        e.name = 'QuotaExceededError'
        throw e
      }
      return origSet(k, v)
    }) as any
    const r = repo.saveSessions([session('b')])
    storage.setItem = origSet
    expect(r.ok).toBe(true)
    expect(repo.loadSessions().map((s) => s.id)).toEqual(['b'])
  })

  test('CRIT-028 — oversized primary skips the backup copy entirely', () => {
    const repo = new LocalStorageChatRepository()
    const big: ChatSession = { ...session('big'), messages: [{ id: 'm1', role: 'user', content: 'x'.repeat(600_000), createdAt: '2026-12-10T00:00:00Z' } as any] }
    expect(repo.saveSessions([big]).ok).toBe(true)
    storage.removeItem(STORAGE_KEYS.CHAT_BACKUP)
    const r = repo.saveSessions([session('small')])
    expect(r.ok).toBe(true)
    // No backup was written for the oversized previous primary.
    expect(storage.getItem(STORAGE_KEYS.CHAT_BACKUP)).toBeNull()
    expect(repo.loadSessions().map((s) => s.id)).toEqual(['small'])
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

describe('LocalStorageChatRepository — TEST-030 coverage', () => {
  test('legacy migration creates one session + removes legacy key', () => {
    const repo = new LocalStorageChatRepository()
    // Seed legacy Chat key with 2 messages
    const legacy = [
      { id: 'm1', role: 'user', content: 'first migrated hello', createdAt: '2026-12-09T00:00:00Z' },
      { id: 'm2', role: 'assistant', content: 'hi back', createdAt: '2026-12-09T00:00:01Z' },
    ]
    storage.setItem(STORAGE_KEYS.CHAT, JSON.stringify(legacy))
    const loaded = repo.loadSessions()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]!.messages).toHaveLength(2)
    expect(loaded[0]!.messages[0]!.content).toBe('first migrated hello')
    // legacy removed
    expect(storage.getItem(STORAGE_KEYS.CHAT)).toBeNull()
    // primary now holds it
    const primary = storage.getItem(STORAGE_KEYS.CHAT_SESSIONS)
    expect(primary).not.toBeNull()
    expect(JSON.parse(primary!).length).toBe(1)
  })

  test('saveSessions sorts by updatedAt descending', () => {
    const repo = new LocalStorageChatRepository()
    const older: ChatSession = { ...session('old'), updatedAt: '2026-12-01T00:00:00Z' }
    const newer: ChatSession = { ...session('new'), updatedAt: '2026-12-11T00:00:00Z' }
    const middle: ChatSession = { ...session('mid'), updatedAt: '2026-12-05T00:00:00Z' }
    const res = repo.saveSessions([older, newer, middle])
    expect(res.ok).toBe(true)
    const loaded = repo.loadSessions()
    expect(loaded.map((s) => s.id)).toEqual(['new', 'mid', 'old'])
    // Also persisted order is sorted
    const stored = JSON.parse(storage.getItem(STORAGE_KEYS.CHAT_SESSIONS)!) as ChatSession[]
    expect(stored.map((s) => s.id)).toEqual(['new', 'mid', 'old'])
  })

  test('createSession persists and is gettable', () => {
    const repo = new LocalStorageChatRepository()
    const s = repo.createSession('hello')
    expect(s.title).toBe('hello')
    expect(repo.getSession(s.id)).toEqual(s)
    expect(repo.loadSessions()).toHaveLength(1)
  })

  test('renameSession + deleteSession behave through single-write funnel', () => {
    const repo = new LocalStorageChatRepository()
    const a = repo.createSession('a')
    const b = repo.createSession('b')
    const r = repo.renameSession(a.id, 'renamed')
    expect(r.ok).toBe(true)
    expect(repo.getSession(a.id)?.title).toBe('renamed')
    // updatedAt bumped
    expect(new Date(repo.getSession(a.id)!.updatedAt).getTime()).toBeGreaterThanOrEqual(new Date(a.updatedAt).getTime())
    const d = repo.deleteSession(b.id)
    expect(d.ok).toBe(true)
    expect(repo.getSession(b.id)).toBeUndefined()
    expect(repo.loadSessions()).toHaveLength(1)
  })

  test('clearAll removes sessions but keeps backup for recovery', () => {
    const repo = new LocalStorageChatRepository()
    repo.saveSessions([session('a')])
    // create backup by second save
    repo.saveSessions([session('b')])
    const backupBefore = storage.getItem(STORAGE_KEYS.CHAT_BACKUP)
    expect(backupBefore).not.toBeNull()
    const r = repo.clearAll()
    expect(r.ok).toBe(true)
    expect(repo.loadSessions()).toEqual([])
    // backup intact
    expect(storage.getItem(STORAGE_KEYS.CHAT_BACKUP)).toBe(backupBefore)
  })

  test('loadLegacyMessages / clearLegacy round-trip', () => {
    const repo = new LocalStorageChatRepository()
    const legacy = [{ id: 'm1', role: 'user', content: 'legacy hi', createdAt: '2026-12-09T00:00:00Z' }]
    storage.setItem(STORAGE_KEYS.CHAT, JSON.stringify(legacy))
    const msgs = repo.loadLegacyMessages()
    expect(msgs).toHaveLength(1)
    expect(msgs[0]!.content).toBe('legacy hi')
    const c = repo.clearLegacy()
    expect(c.ok).toBe(true)
    expect(storage.getItem(STORAGE_KEYS.CHAT)).toBeNull()
    expect(repo.loadLegacyMessages()).toEqual([])
  })

  test('pinned messages round-trip through repo', () => {
    const repo = new LocalStorageChatRepository()
    const s: ChatSession = {
      id: 'pin-session',
      title: 't',
      messages: [{ id: 'm1', role: 'assistant', content: 'pinned answer', createdAt: '2026-12-10T00:00:00Z', pinned: true }],
      createdAt: '2026-12-10T00:00:00Z',
      updatedAt: '2026-12-11T00:00:00Z',
    }
    repo.saveSessions([s])
    const fresh = new LocalStorageChatRepository()
    const loaded = fresh.loadSessions()
    expect(loaded[0]!.messages[0]!.pinned).toBe(true)
  })
})
