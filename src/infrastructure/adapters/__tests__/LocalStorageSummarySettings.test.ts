// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageSummarySettings } from '../LocalStorageSummarySettings'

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

describe('LocalStorageSummarySettings.saveLang — ENG-036', () => {
  test('successful save reports true and round-trips', () => {
    const repo = new LocalStorageSummarySettings()
    expect(repo.saveLang('fr-FR')).toBe(true)
    expect(repo.loadLang()).toBe('fr-FR')
  })

  test('a refused write reports false (never throws)', () => {
    const repo = new LocalStorageSummarySettings()
    ;(globalThis as any).localStorage.setItem = () => { throw new Error('QuotaExceeded') }
    expect(repo.saveLang('de-DE')).toBe(false)
  })

  test('missing lang loads the en-US default', () => {
    expect(new LocalStorageSummarySettings().loadLang()).toBe('en-US')
  })
})
