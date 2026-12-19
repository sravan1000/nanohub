// CRIT-039 — place-keeping persistence: last tab per app, active chat
// thread, and the half-typed composer draft survive reload/app-switch.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test, beforeEach } from 'bun:test'
import { LocalStorageUiState } from '../LocalStorageUiState'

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

describe('LocalStorageUiState — CRIT-039', () => {
  test('missing key loads an empty state', () => {
    expect(new LocalStorageUiState().loadUiState()).toEqual({})
  })

  test('save + load round-trips and merges patches', () => {
    const prefs = new LocalStorageUiState()
    prefs.saveUiState({ chatTab: 'chat', chatDraft: 'half-typed' })
    prefs.saveUiState({ chatActiveId: 'sess-1' })
    expect(prefs.loadUiState()).toEqual({ chatTab: 'chat', chatDraft: 'half-typed', chatActiveId: 'sess-1' })
  })

  test('clearing the draft persists as empty string', () => {
    const prefs = new LocalStorageUiState()
    prefs.saveUiState({ chatDraft: 'x' })
    prefs.saveUiState({ chatDraft: '' })
    expect(prefs.loadUiState().chatDraft).toBe('')
  })

  test('corrupt JSON fails closed to empty state', () => {
    ;(globalThis as any).localStorage.setItem('nano-hub:ui:v1', 'not-json{{{')
    expect(new LocalStorageUiState().loadUiState()).toEqual({})
  })

  test('non-object JSON fails closed to empty state', () => {
    ;(globalThis as any).localStorage.setItem('nano-hub:ui:v1', '"just a string"')
    expect(new LocalStorageUiState().loadUiState()).toEqual({})
  })
})

describe('LocalStorageUiState save result — ENG-036', () => {
  test('a refused write reports false instead of swallowing', () => {
    const prefs = new LocalStorageUiState()
    expect(prefs.saveUiState({ chatTab: 'chats' })).toBe(true)
    ;(globalThis as any).localStorage.setItem = () => { throw new Error('QuotaExceeded') }
    expect(prefs.saveUiState({ chatTab: 'thread' })).toBe(false)
    // The earlier successful save is untouched by the refused one.
    expect(prefs.loadUiState().chatTab).toBe('chats')
  })
})
