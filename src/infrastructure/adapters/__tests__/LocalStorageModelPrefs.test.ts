// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageModelPrefs } from '../LocalStorageModelPrefs'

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
  ;(globalThis as any).localStorage = makeStorage()
})

describe('LocalStorageModelPrefs', () => {
  test('nothing selected by default', () => {
    expect(new LocalStorageModelPrefs().loadSelected()).toBeNull()
  })

  test('save and load round-trips under the model key', () => {
    const prefs = new LocalStorageModelPrefs()
    prefs.saveSelected('gemini-nano')
    expect(prefs.loadSelected()).toBe('gemini-nano')
    expect(localStorage.getItem('nano-hub:model:v1')).toBe('gemini-nano')
  })

  test('throwing storage reads null and never throws on save', () => {
    ;(globalThis as any).localStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    const prefs = new LocalStorageModelPrefs()
    expect(prefs.loadSelected()).toBeNull()
    expect(() => prefs.saveSelected('offline-basics')).not.toThrow()
  })
})
