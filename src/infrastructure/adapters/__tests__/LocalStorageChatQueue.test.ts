// FEAT-032 — chat queue persistence tests.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageChatQueue } from '../LocalStorageChatQueue'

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

describe('LocalStorageChatQueue — FEAT-032', () => {
  test('loadQueue empty when none', () => {
    const q = new LocalStorageChatQueue()
    expect(q.loadQueue()).toEqual([])
  })
  test('save and load round-trips', () => {
    const q = new LocalStorageChatQueue()
    const entry = { id: 'q1', text: 'hi', sessionId: 's1', createdAt: '2026-12-16T00:00:00Z' }
    q.saveQueue([entry])
    expect(q.loadQueue()).toEqual([entry])
  })
  test('corrupt JSON returns empty', () => {
    const q = new LocalStorageChatQueue()
    storage.setItem('nano-hub:chat:queue:v1', 'bad{{{')
    expect(q.loadQueue()).toEqual([])
  })
  test('clearQueue removes key', () => {
    const q = new LocalStorageChatQueue()
    q.saveQueue([{ id: 'q', text: 'x', createdAt: 'now' }])
    expect(storage.getItem('nano-hub:chat:queue:v1')).not.toBeNull()
    q.clearQueue()
    expect(storage.getItem('nano-hub:chat:queue:v1')).toBeNull()
  })

  // CRIT-027 — quota failures are reported, never swallowed behind "queued".
  test('saveQueue reports ok on success', () => {
    const q = new LocalStorageChatQueue()
    expect(q.saveQueue([{ id: 'q1', text: 'hi', createdAt: 'now' }]).ok).toBe(true)
  })

  test('saveQueue reports quota failure as ok:false with an error', () => {
    const q = new LocalStorageChatQueue()
    const orig = storage.setItem
    storage.setItem = ((k: string, v: string) => {
      if (k === 'nano-hub:chat:queue:v1') throw new DOMException('quota exceeded', 'QuotaExceededError')
      return orig(k, v)
    }) as any
    const res = q.saveQueue([{ id: 'q1', text: 'hi', createdAt: 'now' }])
    expect(res.ok).toBe(false)
    expect(res.error).toBeTruthy()
    storage.setItem = orig
  })
})
