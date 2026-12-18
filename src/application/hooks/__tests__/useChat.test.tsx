// CRIT-039 — useChat place-keeping: the composer draft and the active
// thread restore across remounts (reload / app-switch) via uiStatePrefs.
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()

const { renderHook, act } = await import('@testing-library/react')
const { useChat } = await import('../useChat')
const { getContainer } = await import('../../container')

beforeEach(() => {
  window.localStorage.clear()
})

afterAll(() => {
  GlobalRegistrator.unregister()
})

describe('useChat place-keeping — CRIT-039', () => {
  test('composer draft persists and restores on remount', () => {
    const first = renderHook(() => useChat())
    act(() => { first.result.current.setInput('half-typed thought') })
    expect(getContainer().uiStatePrefs.loadUiState().chatDraft).toBe('half-typed thought')
    first.unmount()

    const second = renderHook(() => useChat())
    expect(second.result.current.input).toBe('half-typed thought')
    second.unmount()
  })

  test('active thread restores when it still exists', () => {
    const svc = getContainer().chatService
    const older = svc.createSession('older chat')
    const newer = svc.createSession('newer chat')
    getContainer().uiStatePrefs.saveUiState({ chatActiveId: older.id })
    const { result, unmount } = renderHook(() => useChat())
    expect(result.current.activeId).toBe(older.id)
    unmount()
    void newer
  })

  test('stale stored thread falls back to the newest session', () => {
    const svc = getContainer().chatService
    const only = svc.createSession('only chat')
    getContainer().uiStatePrefs.saveUiState({ chatActiveId: 'gone-session' })
    const { result, unmount } = renderHook(() => useChat())
    expect(result.current.activeId).toBe(only.id)
    unmount()
  })
})

describe('useChat clear semantics — PROD-032', () => {
  const msg = (id: string, content: string) => ({
    id, role: 'user' as const, content, createdAt: '2026-12-19T09:00:00.000Z',
  })
  const seedTwo = () => {
    const svc = getContainer().chatService
    const first = { id: 'prod032-a', title: 'first chat', messages: [msg('a1', 'first hello')], createdAt: '2026-12-19T09:00:00.000Z', updatedAt: '2026-12-19T09:00:00.000Z' }
    const second = { id: 'prod032-b', title: 'second chat', messages: [msg('b1', 'second hello')], createdAt: '2026-12-19T09:00:00.000Z', updatedAt: '2026-12-19T09:00:00.000Z' }
    const r = svc.saveSessions([first, second])
    expect(r.ok).toBe(true)
    return { first, second }
  }

  test('clearActive empties only the active session', () => {
    const { first, second } = seedTwo()
    const { result, unmount } = renderHook(() => useChat())
    expect(result.current.activeId).toBe(first.id)
    act(() => { result.current.clearActive() })
    expect(result.current.sessions).toHaveLength(2)
    expect(result.current.sessions.find((s) => s.id === first.id)?.messages).toHaveLength(0)
    expect(result.current.sessions.find((s) => s.id === second.id)?.messages).toHaveLength(1)
    const stored = getContainer().chatService.loadSessions()
    expect(stored.find((s) => s.id === first.id)?.messages).toHaveLength(0)
    expect(stored.find((s) => s.id === second.id)?.messages).toHaveLength(1)
    unmount()
  })

  test('clearAllChats removes every session and undo restores the snapshot', () => {
    const { first, second } = seedTwo()
    const { result, unmount } = renderHook(() => useChat())
    let cleared = false
    act(() => { cleared = result.current.clearAllChats() })
    expect(cleared).toBe(true)
    expect(result.current.sessions).toHaveLength(0)
    expect(getContainer().chatService.loadSessions()).toHaveLength(0)
    act(() => { result.current.undoClearAllChats() })
    expect(result.current.sessions.map((s) => s.id).sort()).toEqual([first.id, second.id].sort())
    expect(result.current.sessions.find((s) => s.id === second.id)?.messages).toHaveLength(1)
    unmount()
  })
})

describe('useChat per-session drafts — UX-031', () => {
  const seed = () => {
    const svc = getContainer().chatService
    const a = { id: 'ux031-a', title: 'chat a', messages: [], createdAt: '2026-12-19T09:00:00.000Z', updatedAt: '2026-12-19T09:00:00.000Z' }
    const b = { id: 'ux031-b', title: 'chat b', messages: [], createdAt: '2026-12-19T09:00:00.000Z', updatedAt: '2026-12-19T09:00:00.000Z' }
    expect(svc.saveSessions([a, b]).ok).toBe(true)
    return { a, b }
  }

  test('draft survives switch away and back, per session', () => {
    const { a, b } = seed()
    const { result, unmount } = renderHook(() => useChat())
    expect(result.current.activeId).toBe(a.id)
    act(() => { result.current.setInput('draft for A') })
    act(() => { result.current.selectSession(b.id) })
    expect(result.current.input).toBe('')
    act(() => { result.current.setInput('draft for B') })
    act(() => { result.current.selectSession(a.id) })
    expect(result.current.input).toBe('draft for A')
    act(() => { result.current.selectSession(b.id) })
    expect(result.current.input).toBe('draft for B')
    unmount()
  })

  test('clearing one draft (send success path) leaves the other intact', () => {
    const { a, b } = seed()
    const { result, unmount } = renderHook(() => useChat())
    act(() => { result.current.setInput('send me') })
    act(() => { result.current.selectSession(b.id) })
    act(() => { result.current.setInput('keep me') })
    act(() => { result.current.selectSession(a.id) })
    expect(result.current.input).toBe('send me')
    act(() => { result.current.setInput('') })
    act(() => { result.current.selectSession(b.id) })
    expect(result.current.input).toBe('keep me')
    act(() => { result.current.selectSession(a.id) })
    expect(result.current.input).toBe('')
    unmount()
  })
})
