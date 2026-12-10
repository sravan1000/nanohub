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
  id, title: `t-${id}`, content: `c-${id}`, links: [], mood: 'neutral',
  summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z',
})

describe('LocalStorageJournalRepository.clearAll — PROD-029', () => {
  test('drops entries but preserves the META seeded flag', () => {
    const repo = new LocalStorageJournalRepository()
    repo.saveEntries([entry('a')])
    repo.saveMeta({ seeded: '1' })
    repo.clearAll()
    expect(repo.loadEntries()).toEqual([])
    expect(repo.loadMeta()).toEqual({ seeded: '1' })
  })

  test('pre-clear snapshot restores all entries via loadEntries()', () => {
    const repo = new LocalStorageJournalRepository()
    const snapshot = [entry('a'), entry('b'), entry('c')]
    repo.saveEntries(snapshot)
    repo.saveMeta({ seeded: '1' })
    // Mirror of useJournal.handleClearAll + undoClearAll data path.
    repo.clearAll()
    expect(repo.loadEntries()).toEqual([])
    expect(repo.saveEntries(snapshot)).toEqual({ ok: true })
    expect(repo.loadEntries()).toEqual(snapshot)
    expect(repo.loadMeta()).toEqual({ seeded: '1' })
  })
})
