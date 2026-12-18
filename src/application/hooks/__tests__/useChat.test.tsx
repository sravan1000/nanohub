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
