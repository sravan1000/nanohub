// PROD-029 — clear-all keeps META (seeded flag) and the pre-clear snapshot
// round-trips through loadEntries() as the undo window's restore.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageJournalRepository } from '../LocalStorageJournalRepository'
import type { JournalEntry } from '../../../domain/entities/JournalEntry'

function makeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    clear: () => map.clear(),
  }
}

beforeEach(() => {
  (globalThis as any).localStorage = makeStorage()
})

const entry = (id: string): JournalEntry => ({
  id, title: `t-${id}`, content: `c-${id}`, links: [],
  summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z',
})

describe('LocalStorageJournalRepository.clearAll — PROD-029', () => {
  test('drops entries (no seeded META flag any more — CRIT-103)', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.clearAll()
    expect(repo.loadEntries()).toEqual([])
  })

  test('also drops the autosaved draft so the add box starts empty (PROD-033)', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveDraft('half-written note')
    expect(repo.loadDraft()).toBe('half-written note')
    repo.clearAll()
    expect(repo.loadDraft()).toBe('')
    expect(repo.loadEntries()).toEqual([])
  })

  test('pre-clear snapshot restores all entries via loadEntries()', () => {
    const repo = new LocalStorageJournalRepository()
    const snapshot = [entry('a'), entry('b'), entry('c')]
    repo.saveEntries(snapshot)
    // Mirror of useJournal.handleClearAll + undoClearAll data path.
    repo.clearAll()
    expect(repo.loadEntries()).toEqual([])
    expect(repo.saveEntries(snapshot)).toEqual({ ok: true })
    expect(repo.loadEntries()).toEqual(snapshot)
  })
})

describe('LocalStorageJournalRepository migration + safeParse — TEST-030', () => {
  test('legacy payload [{link, content}] loads as links array', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', JSON.stringify([{ id: 'x', title: '', content: 'x', link: 'https://a.com', summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' }]))
    const loaded = repo.loadEntries() as any[]
    expect(loaded[0].links).toEqual(['https://a.com'])
    expect(loaded[0].link).toBeUndefined()
  })

  test('entries that already have links keep them', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', JSON.stringify([{ id: 'y', title: 't', content: 'c', links: ['https://b.com'], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' }]))
    expect((repo.loadEntries() as any[])[0].links).toEqual(['https://b.com'])
  })

  test('stored non-http(s) links are dropped on load, never reaching an href', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', JSON.stringify([{ id: 'z', title: 't', content: 'c', links: ['javascript:alert(1)', 'data:text/html,hi', 'https://ok.com', 42], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' }]))
    expect((repo.loadEntries() as any[])[0].links).toEqual(['https://ok.com'])
  })

  test('legacy single link with a non-http(s) scheme is dropped on load', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', JSON.stringify([{ id: 'w', title: 't', content: 'c', link: 'javascript:alert(1)', summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' }]))
    expect((repo.loadEntries() as any[])[0].links).toEqual([])
  })

  test('corrupt JSON falls back to empty array', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', '{not json')
    expect(repo.loadEntries()).toEqual([])
  })

  test('missing key falls back to empty array', () => {
    const repo = new LocalStorageJournalRepository()
    expect(repo.loadEntries()).toEqual([])
  })
})

describe('LocalStorageJournalRepository backup recovery — CRIT-025', () => {
  const BACKUP_KEY = 'nano-hub:journal:backup:v1'

  test('second save keeps the previous good value under the backup key', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveEntries([entry('a'), entry('b')])
    const backup = JSON.parse((globalThis as any).localStorage.getItem(BACKUP_KEY))
    expect(backup.map((e: any) => e.id)).toEqual(['a'])
  })

  test('corrupt primary recovers from backup and reports it via load meta', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveEntries([entry('a'), entry('b')])
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', 'not-json{{{')
    const loaded = repo.loadEntries()
    expect(loaded.map((e) => e.id)).toEqual(['a'])
    expect(repo.getLoadMeta()).toEqual({ corrupt: true, recovered: true, hadBackup: true })
    // Primary was restored: a clean load now reports no corruption.
    expect(repo.loadEntries().map((e) => e.id)).toEqual(['a'])
    expect(repo.getLoadMeta()).toEqual({ corrupt: false, recovered: false, hadBackup: true })
  })

  test('corrupt primary with no backup falls back to empty and says so', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', '{not json')
    expect(repo.loadEntries()).toEqual([])
    expect(repo.getLoadMeta()).toEqual({ corrupt: true, recovered: false, hadBackup: false })
  })

  test('non-array JSON is treated as corrupt, not as an empty notebook', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveEntries([entry('a'), entry('b')])
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', '{"x":1}')
    expect(repo.loadEntries().map((e) => e.id)).toEqual(['a'])
    expect(repo.getLoadMeta().corrupt).toBe(true)
  })

  test('array with a shapeless entry salvages the valid entries', () => {
    const repo = new LocalStorageJournalRepository()
    ;(globalThis as any).localStorage.setItem('nano-hub:journal:v1', JSON.stringify([
      { nope: true },
      { id: 'ok', title: 'kept', content: 'body', links: [], summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00Z' },
    ]))
    expect(repo.loadEntries().map((e) => e.id)).toEqual(['ok'])
  })

  test('clear-all stays cleared: a missing primary never resurrects the backup', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveEntries([entry('a'), entry('b')])
    repo.clearAll()
    expect(repo.loadEntries()).toEqual([])
    expect(repo.getLoadMeta()).toEqual({ corrupt: false, recovered: false, hadBackup: true })
  })
})

describe('LocalStorageJournalRepository history sanitize — FEAT-032', () => {
  test('valid history survives load; malformed items drop, cap 5 applied', () => {
    const repo = new LocalStorageJournalRepository()
    const storage = (globalThis as any).localStorage as Storage
    const stored = [{
      id: 'h1', title: 'Versioned', content: 'current', links: [], summary: 's',
      date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z',
      history: [
        { at: '2026-12-09T00:00:00.000Z', content: 'v1', summary: 's1' },
        { at: 42, content: 'bad at', summary: '' },
        { content: 'missing at', summary: '' },
        'garbage',
        { at: '2026-12-08T00:00:00.000Z', content: 'v0', summary: 's0' },
      ],
    }]
    storage.setItem('nano-hub:journal:v1', JSON.stringify(stored))
    const loaded = repo.loadEntries()
    expect(loaded).toHaveLength(1)
    expect(loaded[0]!.history).toEqual([
      { at: '2026-12-09T00:00:00.000Z', content: 'v1', summary: 's1' },
      { at: '2026-12-08T00:00:00.000Z', content: 'v0', summary: 's0' },
    ])
  })

  test('non-array history is dropped entirely', () => {
    const repo = new LocalStorageJournalRepository()
    const storage = (globalThis as any).localStorage as Storage
    storage.setItem('nano-hub:journal:v1', JSON.stringify([{
      id: 'h2', title: 'T', content: 'c', links: [], summary: '',
      date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z', history: 'nope',
    }]))
    expect(repo.loadEntries()[0]!.history).toBeUndefined()
  })
})
