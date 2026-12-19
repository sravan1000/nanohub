// TEST-031 — keywordSearch/askMemory fallback pins (no browser needed).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { NanoAdapter, extractQwenText, type NanoAdapterDeps, type QwenMessage } from '../NanoAdapter'
import type { JournalEntry } from '../../../domain/entities/JournalEntry'
import type { NanoSessionLike, NanoState, NanoStatus } from '../../../domain/entities/NanoTypes'

const entry = (id: string, title: string, content: string, links: string[] = []): JournalEntry => ({
  id, title, content, links, summary: '', date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z',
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

describe('NanoAdapter gemini session shapes (Chrome version tolerance)', () => {
  const geminiPrefs = { loadSelected: () => 'gemini-nano', saveSelected: () => {} }

  // Chrome's promptStreaming returns a ReadableStream; older Chromes have
  // no Symbol.asyncIterator on it, so `for await` throws before any reply.
  function fakeReadableStreamLike(chunks: string[]) {
    let i = 0
    return {
      getReader: () => ({
        read: async () => (i < chunks.length
          ? { done: false, value: chunks[i++] }
          : { done: true, value: undefined }),
        releaseLock: () => {},
      }),
    }
  }

  class SessionStubAdapter extends NanoAdapter {
    constructor(private readonly session: NanoSessionLike) {
      super(geminiPrefs)
    }
    override async createSession(): Promise<NanoSessionLike> {
      return this.session
    }
  }

  test('prompt reads a ReadableStream reply via getReader', async () => {
    const svc = new SessionStubAdapter({
      promptStreaming: () => fakeReadableStreamLike(['Hel', 'lo']) as never,
      prompt: async () => 'WRONG PLAIN',
    })
    await expect(svc.prompt('hi')).resolves.toBe('Hello')
  })

  test('prompt falls back to session.prompt when streaming fails', async () => {
    const svc = new SessionStubAdapter({
      promptStreaming: () => { throw new TypeError('stream is not async iterable') },
      prompt: async () => 'plain reply',
    })
    await expect(svc.prompt('hi')).resolves.toBe('plain reply')
  })

  test('gemini probe reads a ReadableStream reply', async () => {
    const g = globalThis as any
    const previousWindow = g.window
    g.window = {
      LanguageModel: {
        availability: async () => 'available',
        create: async () => ({ prompt: async () => 'unused' }),
      },
    }
    try {
      const svc = new SessionStubAdapter({
        promptStreaming: () => fakeReadableStreamLike(['ok']) as never,
      })
      const res = await svc.probeModel('gemini-nano')
      expect(res.ok).toBe(true)
    } finally {
      if (previousWindow === undefined) delete g.window
      else g.window = previousWindow
    }
  })

  test('createSession retries with bare options when full options are rejected', async () => {
    const fakeSession: NanoSessionLike = { prompt: async () => 'bare ok' }
    const g = globalThis as any
    const previousWindow = g.window
    g.window = {
      LanguageModel: {
        availability: async () => 'available',
        create: async (opts: Record<string, unknown>) => {
          if (opts?.expectedInputs) throw new Error('unsupported option')
          return fakeSession
        },
      },
    }
    try {
      const svc = new NanoAdapter(geminiPrefs)
      const session = await svc.createSession()
      expect(session).toBe(fakeSession)
    } finally {
      if (previousWindow === undefined) delete g.window
      else g.window = previousWindow
    }
  })
})

describe('NanoAdapter qwen (Transformers.js, fake pipeline — no network)', () => {
  const qwenPrefs = { loadSelected: () => 'qwen2.5-1.5b', saveSelected: () => {} }

  function fakeQwen(answer: string) {
    const prompts: string[] = []
    const deps: NanoAdapterDeps = {
      loadQwenPipeline: async (onProgress) => {
        onProgress?.(42)
        return async (messages: QwenMessage[]) => {
          prompts.push(messages.map((m) => m.content).join('\n'))
          return [{ generated_text: [...messages, { role: 'assistant', content: answer }] }]
        }
      },
    }
    return { deps, prompts }
  }

  test('extractQwenText reads chat and plain-string outputs', () => {
    expect(extractQwenText([{ generated_text: [{ role: 'user', content: 'hi' }, { role: 'assistant', content: ' hello ' }] }])).toBe('hello')
    expect(extractQwenText([{ generated_text: ' plain ' }])).toBe('plain')
    expect(extractQwenText([])).toBe('')
    expect(extractQwenText(null)).toBe('')
  })

  test('probe passes after (fake) download and forwards progress', async () => {
    const { deps } = fakeQwen('ok')
    const progress: string[] = []
    const svc = new NanoAdapter(qwenPrefs, deps)
    const res = await svc.probeModel('qwen2.5-1.5b', (d) => progress.push(d))
    expect(res.ok).toBe(true)
    expect(res.detail).toContain('works')
    expect(progress.some((d) => d.includes('downloading qwen') && d.includes('42%'))).toBe(true)
  })

  test('probe fails honestly when the download cannot start', async () => {
    const svc = new NanoAdapter(qwenPrefs, {
      loadQwenPipeline: async () => { throw new Error('network down') },
    })
    const res = await svc.probeModel('qwen2.5-1.5b')
    expect(res.ok).toBe(false)
    expect(res.detail).toContain('could not download')
  })

  test('probe fails honestly with no browser and no injected loader', async () => {
    const svc = new NanoAdapter()
    const res = await svc.probeModel('qwen2.5-1.5b')
    // In a real browser this attempts the download; in the bun test env
    // (no window) it must refuse fast instead of fetching ~1 GB.
    if (typeof window === 'undefined') {
      expect(res.ok).toBe(false)
      expect(res.detail).toContain('needs a browser window')
    }
  })

  test('qwen selected → prompt answers through the pipeline', async () => {
    const { deps, prompts } = fakeQwen('qwen says hi')
    const svc = new NanoAdapter(qwenPrefs, deps)
    await expect(svc.prompt('say hi')).resolves.toBe('qwen says hi')
    expect(prompts.join('\n')).toContain('say hi')
  })

  test('qwen selected → summarize answers through qwen, not Chrome Summarizer', async () => {
    const { deps } = fakeQwen('a short summary')
    const svc = new NanoAdapter(qwenPrefs, deps)
    await expect(svc.summarize('some long note text')).resolves.toBe('a short summary')
  })

  test('qwen selected → askMemory is grounded via qwen', async () => {
    const { deps } = fakeQwen('qwen answer from the notebook')
    const svc = new NanoAdapter(qwenPrefs, deps)
    const res = await svc.askMemory('banana flour recipe', memories)
    expect(res.fallback).toBe(false)
    expect(res.answer).toBe('qwen answer from the notebook')
    expect(res.status?.api).toBe('transformers')
  })

  test('qwen selected but pipeline fails → askMemory falls back to keyword search', async () => {
    const svc = new NanoAdapter(qwenPrefs, {
      loadQwenPipeline: async () => { throw new Error('download failed') },
    })
    const res = await svc.askMemory('banana flour recipe', memories)
    expect(res.fallback).toBe(true)
    expect(res.answer).toContain('"banana bread"')
  })

  test('availability: downloadable before first load, available after probe', async () => {
    const { deps } = fakeQwen('ok')
    const svc = new NanoAdapter(qwenPrefs, deps)
    expect(await svc.modelAvailability('qwen2.5-1.5b')).toBe('downloadable')
    await svc.probeModel('qwen2.5-1.5b')
    expect(await svc.modelAvailability('qwen2.5-1.5b')).toBe('available')
  })

  test('qwen prompt times out instead of hanging forever', async () => {
    const svc = new NanoAdapter(qwenPrefs, {
      loadQwenPipeline: async () => (async () => new Promise(() => {})) as never,
    })
    await expect(svc.prompt('hello', { timeoutMs: 50 })).rejects.toThrow('timeout')
  })

  test('qwen prompt honours the maxNewTokens opt (title stays tiny)', async () => {
    const tokenCounts: number[] = []
    const svc = new NanoAdapter(qwenPrefs, {
      loadQwenPipeline: async () => async (_messages: QwenMessage[], opts: { max_new_tokens: number }) => {
        tokenCounts.push(opts.max_new_tokens)
        return [{ generated_text: [{ role: 'assistant', content: 'A Short Title' }] }]
      },
    })
    await expect(svc.prompt('title please', { maxNewTokens: 32 })).resolves.toBe('A Short Title')
    expect(tokenCounts).toEqual([32])
  })

  test('qwen summarize asks for a bounded reply by default', async () => {
    const tokenCounts: number[] = []
    const svc = new NanoAdapter(qwenPrefs, {
      loadQwenPipeline: async () => async (_messages: QwenMessage[], opts: { max_new_tokens: number }) => {
        tokenCounts.push(opts.max_new_tokens)
        return [{ generated_text: [{ role: 'assistant', content: 'brief summary' }] }]
      },
    })
    await expect(svc.summarize('some note text')).resolves.toBe('brief summary')
    expect(tokenCounts).toHaveLength(1)
    expect(tokenCounts[0]).toBeLessThanOrEqual(256)
  })
})

describe('NanoAdapter.checkStatus cache — PERF-032', () => {
  const withWindow = async (win: unknown, run: () => Promise<void>) => {
    const g = globalThis as any
    const prev = g.window
    g.window = win
    try { await run() } finally {
      if (prev === undefined) delete g.window
      else g.window = prev
    }
  }

  test('repeated checks within TTL probe availability once', async () => {
    let calls = 0
    await withWindow({
      LanguageModel: {
        availability: async () => { calls += 1; return 'available' },
        create: async () => ({ prompt: async () => 'ok' }),
      },
    }, async () => {
      const svc = new NanoAdapter({ loadSelected: () => 'gemini-nano', saveSelected: () => {} })
      const a = await svc.checkStatus()
      const b = await svc.checkStatus()
      const c = await svc.checkStatus()
      expect(a.state).toBe('available')
      expect(b.state).toBe('available')
      expect(c.state).toBe('available')
      expect(calls).toBe(1)
    })
  })

  test('cache expires after TTL and re-probes', async () => {
    let calls = 0
    await withWindow({
      LanguageModel: {
        availability: async () => { calls += 1; return 'available' },
        create: async () => ({ prompt: async () => 'ok' }),
      },
    }, async () => {
      const svc = new NanoAdapter(
        { loadSelected: () => 'gemini-nano', saveSelected: () => {} },
        { statusTtlMs: 20 },
      )
      await svc.checkStatus()
      await svc.checkStatus()
      expect(calls).toBe(1)
      await new Promise((r) => setTimeout(r, 35))
      await svc.checkStatus()
      expect(calls).toBe(2)
    })
  })

  test('model switch invalidates the cached status', async () => {
    let calls = 0
    let selected = 'gemini-nano'
    await withWindow({
      LanguageModel: {
        availability: async () => { calls += 1; return 'available' },
        create: async () => ({ prompt: async () => 'ok' }),
      },
    }, async () => {
      const svc = new NanoAdapter({ loadSelected: () => selected, saveSelected: () => {} })
      expect((await svc.checkStatus()).state).toBe('available')
      selected = 'qwen2.5-1.5b'
      const qwen = await svc.checkStatus()
      expect(qwen.state).toBe('downloadable')
      expect(calls).toBe(1)
    })
  })

  test('failed prompt invalidates the cache so the next check re-probes honestly', async () => {
    let calls = 0
    await withWindow({
      LanguageModel: {
        availability: async () => { calls += 1; return 'available' },
        create: async () => { throw new Error('session start refused') },
      },
    }, async () => {
      const svc = new NanoAdapter({ loadSelected: () => 'gemini-nano', saveSelected: () => {} })
      await svc.checkStatus()
      expect(calls).toBe(1)
      await expect(svc.prompt('hello')).rejects.toThrow()
      const after = await svc.checkStatus()
      expect(after.state).toBe('available')
      expect(calls).toBe(2)
    })
  })
})

describe('NanoAdapter session reuse — PERF-031', () => {
  const withWindow = async (win: unknown, run: () => Promise<void>) => {
    const g = globalThis as any
    const prev = g.window
    g.window = win
    try { await run() } finally {
      if (prev === undefined) delete g.window
      else g.window = prev
    }
  }
  const geminiPrefs = { loadSelected: () => 'gemini-nano', saveSelected: () => {} }

  test('sequential prompt calls (the chunk loop) create one session', async () => {
    let creates = 0
    await withWindow({
      LanguageModel: {
        availability: async () => 'available',
        create: async () => { creates += 1; return { prompt: async () => 'ok', destroy: () => {} } },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      for (let i = 0; i < 4; i++) await expect(svc.prompt(`chunk ${i}`)).resolves.toBe('ok')
      expect(creates).toBe(1)
    })
  })

  test('summarize via prompt fallback (no Summarizer) reuses the session', async () => {
    let creates = 0
    await withWindow({
      LanguageModel: {
        availability: async () => 'available',
        create: async () => { creates += 1; return { prompt: async () => 'brief', destroy: () => {} } },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      for (let i = 0; i < 3; i++) await svc.summarize(`note text ${i}`)
      expect(creates).toBe(1)
    })
  })

  test('Summarizer path caches one summarizer per options key', async () => {
    let creates = 0
    await withWindow({
      Summarizer: {
        create: async () => { creates += 1; return { summarize: async () => 's', destroy: () => {} } },
      },
      LanguageModel: {
        availability: async () => 'available',
        create: async () => { throw new Error('prompt fallback must not run') },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      await svc.summarize('one')
      await svc.summarize('two')
      await svc.summarize('three')
      expect(creates).toBe(1)
      await svc.summarize('four', { length: 'long' })
      expect(creates).toBe(2)
    })
  })

  test('a throwing prompt poisons the cache; the next call recreates (CRIT-052)', async () => {
    let creates = 0
    await withWindow({
      LanguageModel: {
        availability: async () => 'available',
        create: async () => {
          creates += 1
          const mine = creates
          return {
            prompt: async () => { if (mine === 1) throw new Error('session died'); return 'ok' },
            destroy: () => {},
          }
        },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      await expect(svc.prompt('first')).rejects.toThrow()
      await expect(svc.prompt('second')).resolves.toBe('ok')
      expect(creates).toBe(2)
    })
  })
})

describe('NanoAdapter askMemory/checkStatus direct — TEST-032', () => {
  const withWindow = async (win: unknown, run: () => Promise<void>) => {
    const g = globalThis as any
    const prev = g.window
    g.window = win
    try { await run() } finally {
      if (prev === undefined) delete g.window
      else g.window = prev
    }
  }
  const geminiPrefs = { loadSelected: () => 'gemini-nano', saveSelected: () => {} }

  test('available model → cited answer, fallback:false', async () => {
    await withWindow({
      LanguageModel: {
        availability: async () => 'available',
        create: async () => ({ prompt: async () => 'From your banana bread note: flour, sugar, banana, oven.', destroy: () => {} }),
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      const res = await svc.askMemory('banana flour recipe', memories)
      expect(res.fallback).toBe(false)
      expect(res.answer).toContain('banana bread note')
      expect(res.usedNotebook).toBe(true)
      expect(res.status?.state).toBe('available')
    })
  })

  test('available but prompt throws → keyword fallback with error + status attached', async () => {
    await withWindow({
      LanguageModel: {
        availability: async () => 'available',
        create: async () => { throw new Error('session refused') },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      const res = await svc.askMemory('banana flour recipe', memories)
      expect(res.fallback).toBe(true)
      expect(res.answer).toContain('"banana bread" (2026-12-10)')
      expect(res.error).toContain('session refused')
      expect(res.status?.state).toBe('available')
    })
  })

  test('checkStatus maps every LanguageModel availability value', async () => {
    const cases: Array<[string, string]> = [
      ['available', 'available'],
      ['downloadable', 'downloadable'],
      ['downloading', 'downloading'],
      ['unavailable', 'unavailable'],
      ['something-else', 'unavailable'],
    ]
    for (const [availability, expected] of cases) {
      await withWindow({
        LanguageModel: {
          availability: async () => availability,
          create: async () => ({ prompt: async () => 'ok' }),
        },
      }, async () => {
        const svc = new NanoAdapter(geminiPrefs)
        expect((await svc.checkStatus()).state).toBe(expected)
      })
    }
  })

  test('checkStatus: availability throwing → error state; no APIs at all → unsupported', async () => {
    await withWindow({
      LanguageModel: {
        availability: async () => { throw new Error('probe exploded') },
      },
    }, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      const res = await svc.checkStatus()
      expect(res.state).toBe('error')
      expect(res.message).toContain('probe exploded')
    })
    await withWindow({}, async () => {
      const svc = new NanoAdapter(geminiPrefs)
      expect((await svc.checkStatus()).state).toBe('unsupported')
    })
  })
})

describe('NanoAdapter multi-browser & mobile models', () => {
  test('smollm2-360m and qwen2.5-0.5b probe and cache cleanly via local loader', async () => {
    const fakeFn = async () => [{ generated_text: [{ role: 'assistant', content: 'ok' }] }]
    const svc = new NanoAdapter(undefined, { loadQwenPipeline: async () => fakeFn })
    expect(await svc.modelAvailability('smollm2-360m')).toBe('downloadable')
    const r1 = await svc.probeModel('smollm2-360m')
    expect(r1.ok).toBe(true)
    expect(r1.detail).toContain('smollm2 mini')
    expect(await svc.modelAvailability('smollm2-360m')).toBe('available')

    const r2 = await svc.probeModel('qwen2.5-0.5b')
    expect(r2.ok).toBe(true)
    expect(r2.detail).toContain('qwen mini')
    expect(await svc.modelAvailability('qwen2.5-0.5b')).toBe('available')
  })

  test('edge-phi supports window.ai.languageModel legacy shape', async () => {
    const orig = (globalThis as any).window
    ;(globalThis as any).window = {
      ai: {
        languageModel: {
          availability: async () => 'available',
          create: async () => ({ prompt: async () => 'ok' }),
        },
      },
    }
    try {
      const svc = new NanoAdapter({ loadSelected: () => 'edge-phi', saveSelected: () => {} })
      expect(await svc.modelAvailability('edge-phi')).toBe('available')
      const res = await svc.probeModel('edge-phi')
      expect(res.ok).toBe(true)
      expect(res.detail).toContain('phi-4-mini')
    } finally {
      ;(globalThis as any).window = orig
    }
  })

  test('firefox-ai fails honestly without exposed web API and points to local models', async () => {
    const orig = (globalThis as any).window
    ;(globalThis as any).window = {}
    try {
      const svc = new NanoAdapter({ loadSelected: () => 'firefox-ai', saveSelected: () => {} })
      expect(await svc.modelAvailability('firefox-ai')).toBe('not-here')
      const res = await svc.probeModel('firefox-ai')
      expect(res.ok).toBe(false)
      expect(res.detail).toContain('smollm2 mini')
    } finally {
      ;(globalThis as any).window = orig
    }
  })
})
