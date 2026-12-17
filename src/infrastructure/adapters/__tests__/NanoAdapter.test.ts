// TEST-031 — keywordSearch/askMemory fallback pins (no browser needed).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { NanoAdapter } from '../NanoAdapter'
import type { JournalEntry } from '../../../domain/entities/JournalEntry'
import type { NanoState, NanoStatus } from '../../../domain/entities/NanoTypes'

const entry = (id: string, title: string, content: string, links: string[] = []): JournalEntry => ({
  id, title, content, links, mood: 'neutral', summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z',
})

const memories = [
  entry('a', 'nano notes', 'how nano works on device'),
  entry('b', 'banana bread', 'flour sugar banana oven', ['https://example.com/bread']),
  entry('c', 'random other', 'unrelated words here'),
]

class FakeStatusAdapter extends NanoAdapter {
  constructor(private s: NanoStatus) { super() }
  override async checkStatus(): Promise<NanoStatus> { return this.s }
}

describe('NanoAdapter.keywordSearch — TEST-031', () => {
  test('best match wins and cites title + date + links', async () => {
    const svc = new FakeStatusAdapter({ state: 'unsupported', message: 'x' })
    const res = await svc.askMemory('banana flour recipe', memories)
    expect(res.fallback).toBe(true)
    expect(res.usedNotebook).toBe(true)
    expect(res.answer).toContain('"banana bread" (2026-12-10)')
    expect(res.answer).toContain('Links: https://example.com/bread')
  })

  test('words of length ≤2 never score', async () => {
    const svc = new FakeStatusAdapter({ state: 'unavailable', message: 'x' })
    const res = await svc.askMemory('to do ok', memories)
    expect(res.fallback).toBe(true)
    // no keyword scores → closest-note path names the last memory
    expect(res.answer).toContain('random other')
  })

  test('no match returns the closest note (last memory)', async () => {
    const svc = new FakeStatusAdapter({ state: 'unsupported', message: 'x' })
    const res = await svc.askMemory('quantum zeta', memories)
    expect(res.usedNotebook).toBe(false)
    expect(res.answer).toContain('Closest note:')
    expect(res.answer).toContain('random other')
  })

  test('empty notebook still returns the fallback shape', async () => {
    const svc = new FakeStatusAdapter({ state: 'unsupported', message: 'x' })
    const res = await svc.askMemory('anything', [])
    expect(res.fallback).toBe(true)
    expect(res.answer).toContain('No notes yet')
  })
})

describe('NanoAdapter.askMemory — every NanoStatus branch (TEST-031)', () => {
  test.each(['unsupported', 'unavailable', 'error', 'checking', 'available', 'downloadable', 'downloading'] as const)(
    'state %s → fallback result with status attached',
    async (state: NanoState) => {
      const svc = new FakeStatusAdapter({ state, message: `m-${state}` })
      const res = await svc.askMemory('banana', memories)
      expect(res.fallback).toBe(true)
      expect(res.status?.state).toBe(state)
      expect(res.answer).toContain('"banana bread"')
    },
  )
})
