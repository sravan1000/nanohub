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

describe('NanoAdapter model probe + offline selection', () => {
  test('offline-basics probe runs the real keyword engine', async () => {
    const res = await new NanoAdapter().probeModel('offline-basics')
    expect(res.ok).toBe(true)
  })

  test('gemini-nano probe fails honestly without LanguageModel', async () => {
    const res = await new NanoAdapter().probeModel('gemini-nano')
    expect(res.ok).toBe(false)
    expect(res.detail).toContain('not available in this browser')
  })

  test('unknown model probe fails closed', async () => {
    const res = await new NanoAdapter().probeModel('mystery-model')
    expect(res.ok).toBe(false)
  })

  test('availability: offline always available, unknown not-here', async () => {
    const svc = new NanoAdapter()
    expect(await svc.modelAvailability('offline-basics')).toBe('available')
    expect(await svc.modelAvailability('mystery-model')).toBe('not-here')
    expect(await svc.modelAvailability('gemini-nano')).toBe('not-here')
  })

  test('offline-basics selected → askMemory skips nano even when available', async () => {
    class OfflineAdapter extends NanoAdapter {
      constructor() {
        super({ loadSelected: () => 'offline-basics', saveSelected: () => {} })
      }
      override async checkStatus(): Promise<NanoStatus> { return { state: 'available', message: 'x' } }
      override async prompt(): Promise<string> { return 'NANO ANSWER' }
    }
    const res = await new OfflineAdapter().askMemory('banana flour recipe', memories)
    expect(res.fallback).toBe(true)
    expect(res.answer).not.toContain('NANO ANSWER')
    expect(res.answer).toContain('"banana bread"')
  })

  test('offline-basics selected → prompt refuses', async () => {
    const svc = new NanoAdapter({ loadSelected: () => 'offline-basics', saveSelected: () => {} })
    await expect(svc.prompt('hi')).rejects.toThrow('offline basics selected')
  })
})
