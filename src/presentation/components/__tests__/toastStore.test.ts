/**
 * Notification contract: every CRUD verb yields one clear message and the
 * toast stack stays bounded. Run: bun test src/presentation/components/__tests__/toastStore.test.ts
 */
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import {
  MAX_TOASTS,
  TOAST_DURATIONS,
  crudToastText,
  toastsReducer,
  truncateSubject,
  type ToastItem,
} from '../toastStore'

const item = (id: number, message = `t${id}`): ToastItem => ({
  id,
  kind: 'created',
  message,
  durationMs: TOAST_DURATIONS.created,
})

describe('crudToastText — one clear sentence per verb', () => {
  test('created / updated / deleted / restored name the item', () => {
    expect(crudToastText('created', 'note', 'Standup')).toBe('note “Standup” created')
    expect(crudToastText('updated', 'recording', 'Standup')).toBe('recording “Standup” updated')
    expect(crudToastText('deleted', 'chat', 'Ideas')).toBe('chat “Ideas” deleted')
    expect(crudToastText('restored', 'note', 'Standup')).toBe('note “Standup” restored')
  })

  test('counts work as the noun when there is no single subject', () => {
    expect(crudToastText('deleted', '5 notes')).toBe('5 notes deleted')
    expect(crudToastText('created', 'recording')).toBe('recording created')
  })

  test('long subjects pass through whole, uncapped', () => {
    const long = 'x'.repeat(80)
    const text = crudToastText('created', 'note', long)
    expect(text).toBe(`note “${long}” created`)
  })

  test('error and info pass the noun through untouched', () => {
    expect(crudToastText('error', 'Could not save: quota')).toBe('Could not save: quota')
  })
})

describe('truncateSubject', () => {
  test('collapses whitespace and trims', () => {
    expect(truncateSubject('  a\n  b  ')).toBe('a b')
  })
})

describe('toastsReducer — bounded stack', () => {
  test('push appends and drops the oldest beyond MAX_TOASTS', () => {
    let state: ToastItem[] = []
    for (let i = 1; i <= MAX_TOASTS + 2; i++) {
      state = toastsReducer(state, { type: 'push', toast: item(i) })
    }
    expect(state).toHaveLength(MAX_TOASTS)
    expect(state.map((t) => t.id)).toEqual([3, 4, 5])
  })

  test('dismiss removes only that toast', () => {
    const state = toastsReducer([item(1), item(2)], { type: 'dismiss', id: 1 })
    expect(state.map((t) => t.id)).toEqual([2])
  })

  test('clear empties the stack', () => {
    expect(toastsReducer([item(1)], { type: 'clear' })).toEqual([])
  })
})

describe('toastsReducer — duplicate suppression', () => {
  const err = (id: number, message: string): ToastItem => ({
    id, kind: 'error', message, durationMs: TOAST_DURATIONS.error,
  })

  test('an identical error already showing is not stacked twice', () => {
    let state = toastsReducer([], { type: 'push', toast: err(1, 'gemini nano could not start here.') })
    state = toastsReducer(state, { type: 'push', toast: err(2, 'gemini nano could not start here.') })
    expect(state).toHaveLength(1)
    expect(state[0]!.id).toBe(1)
  })

  test('different errors both show', () => {
    let state = toastsReducer([], { type: 'push', toast: err(1, 'first failure') })
    state = toastsReducer(state, { type: 'push', toast: err(2, 'second failure') })
    expect(state.map((t) => t.id)).toEqual([1, 2])
  })

  test('action toasts are never deduped (each Undo stays live)', () => {
    const del = (id: number): ToastItem => ({
      id, kind: 'deleted', message: 'note deleted', actionLabel: 'Undo', durationMs: TOAST_DURATIONS.deleted,
    })
    let state = toastsReducer([], { type: 'push', toast: del(1) })
    state = toastsReducer(state, { type: 'push', toast: del(2) })
    expect(state.map((t) => t.id)).toEqual([1, 2])
  })
})

describe('TOAST_DURATIONS — errors linger longest, deletes outlive the undo window', () => {
  test('ordering', () => {
    expect(TOAST_DURATIONS.error).toBeGreaterThan(TOAST_DURATIONS.deleted)
    expect(TOAST_DURATIONS.deleted).toBeGreaterThan(TOAST_DURATIONS.created)
  })
})
