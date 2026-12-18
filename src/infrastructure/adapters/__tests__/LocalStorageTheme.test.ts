// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageTheme } from '../LocalStorageTheme'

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

describe('LocalStorageTheme', () => {
  test('defaults to dark when nothing saved', () => {
    expect(new LocalStorageTheme().load()).toBe('dark')
  })

  test('save and load round-trips each choice', () => {
    const prefs = new LocalStorageTheme()
    for (const choice of ['light', 'dark', 'system'] as const) {
      prefs.save(choice)
      expect(prefs.load()).toBe(choice)
      expect(localStorage.getItem('nano-hub:theme:v1')).toBe(choice)
    }
  })

  test('stored garbage fails closed to the dark default', () => {
    localStorage.setItem('nano-hub:theme:v1', 'neon')
    expect(new LocalStorageTheme().load()).toBe('dark')
  })

  test('throwing storage falls back to the dark default and never throws on save', () => {
    ;(globalThis as any).localStorage = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    const prefs = new LocalStorageTheme()
    expect(prefs.load()).toBe('dark')
    expect(() => prefs.save('dark')).not.toThrow()
  })
})
