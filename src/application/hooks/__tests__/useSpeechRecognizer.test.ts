// ENG-030 — recorder unit tests with a fake recognizer (no browser needed).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import { SpeechRecognizer } from '../../../infrastructure/adapters/SpeechRecognizer'
import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../../domain/ports/ISpeechRecognizer'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const { useSpeechRecognizer } = await import('../useSpeechRecognizer')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

class FakeRecognizer implements SpeechRecognizerLike {
  lang = ''
  interimResults = false
  continuous = false
  onresult: ((event: any) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  started = false
  stopped = false
  startCalls = 0
  start() { this.started = true; this.startCalls += 1 }
  stop() { this.stopped = true }
}

class FakePort implements ISpeechRecognizer {
  supported = true
  lastCreated: FakeRecognizer | null = null
  created: FakeRecognizer[] = []
  createRecognizer(lang: string): SpeechRecognizerLike | null {
    const r = new FakeRecognizer()
    r.lang = lang
    this.lastCreated = r
    this.created.push(r)
    return r
  }
  isSupported() { return this.supported }
}

describe('SpeechRecognizer adapter — ENG-030', () => {
  test('isSupported false without window', () => {
    const origWindow = (globalThis as any).window
    // @ts-ignore
    delete (globalThis as any).window
    const adapter = new SpeechRecognizer()
    expect(adapter.isSupported()).toBe(false)
    ;(globalThis as any).window = origWindow
  })

  test('createRecognizer returns null when no ctor', () => {
    const origWindow = (globalThis as any).window
    ;(globalThis as any).window = { }
    const adapter = new SpeechRecognizer()
    expect(adapter.createRecognizer('en-US')).toBeNull()
    ;(globalThis as any).window = origWindow
  })

  test('createRecognizer sets lang and flags', () => {
    const origWindow = (globalThis as any).window
    class Ctor {
      lang = ''
      interimResults = false
      continuous = false
      onresult = null as any
      onerror = null as any
      onend = null as any
      start() {}
      stop() {}
    }
    ;(globalThis as any).window = { SpeechRecognition: Ctor }
    const adapter = new SpeechRecognizer()
    expect(adapter.isSupported()).toBe(true)
    const rec = adapter.createRecognizer('en-US')
    expect(rec).not.toBeNull()
    expect(rec!.lang).toBe('en-US')
    expect(rec!.interimResults).toBe(true)
    expect(rec!.continuous).toBe(true)
    ;(globalThis as any).window = origWindow
  })
})

describe('fake recognizer result folding (no React needed)', () => {
  test('final accumulation logic handles interim and final distinct', () => {
    // Mirrors the hook's folding: finals accumulate, interim is transient.
    let finalAccum = ''
    let lastFolded = -1
    let seen = 0
    const results: any[] = [
      { isFinal: false, 0: { transcript: 'he' } },
      { isFinal: true, 0: { transcript: 'hello' } },
    ]
    // Simulate onresult with results.length=2
    seen = 2
    for (let i = 0; i < results.length; i++) {
      const r = results[i]!
      if (r.isFinal && i > lastFolded) {
        const t = (r[0]?.transcript || '').trim()
        if (t) finalAccum = (finalAccum + ' ' + t).trim()
        lastFolded = i
      }
    }
    expect(finalAccum).toBe('hello')
    expect(seen).toBe(2)
  })

  test('restart resets tracking but keeps accumulator', () => {
    let finalAccum = 'hello'
    let lastFolded = 1
    let seen = 2
    // New session shorter list
    const newLen = 1
    if (newLen < seen) {
      seen = 0
      lastFolded = -1
    }
    expect(seen).toBe(0)
    expect(lastFolded).toBe(-1)
    expect(finalAccum).toBe('hello') // surviving
    // Next result with 1 final should append
    const next = { isFinal: true, 0: { transcript: 'world' } }
    if (0 > lastFolded) {
      const t = (next[0]?.transcript || '').trim()
      if (t) finalAccum = (finalAccum + ' ' + t).trim()
      lastFolded = 0
    }
    expect(finalAccum).toBe('hello world')
  })
})

describe('useSpeechRecognizer hook lifecycle', () => {
  beforeAll(() => {
    GlobalRegistrator.register()
  })
  afterAll(() => {
    GlobalRegistrator.unregister()
  })

  test('rerendering with a fresh onTranscript callback while listening does not stop the recognizer', async () => {
    const port = new FakePort()
    const seen: string[] = []
    let latestHook: ReturnType<typeof useSpeechRecognizer> | null = null
    function Harness({ cb }: { cb: (t: string) => void }) {
      latestHook = useSpeechRecognizer({
        recognizer: port,
        lang: 'en-US',
        onTranscript: cb,
        onError: () => {},
        tab: 'record',
      })
      return null
    }

    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => {
      root.render(createElement(Harness, { cb: (t: string) => seen.push(t) }))
    })
    await act(async () => {
      latestHook!.start(() => {})
    })
    expect(latestHook!.listening).toBe(true)
    expect(port.lastCreated?.started).toBe(true)
    expect(port.lastCreated?.stopped).toBe(false)

    // Rerender with a brand-new inline callback reference (like NanoSummary applyTranscript)
    await act(async () => {
      root.render(createElement(Harness, { cb: (t: string) => seen.push(`v2:${t}`) }))
    })
    expect(latestHook!.listening).toBe(true)
    expect(port.lastCreated?.stopped).toBe(false)

    await act(async () => {
      root.unmount()
    })
  })

  // UX-030 — Pause/Resume keeps the recognizer instance and accumulator.
  test('pause holds the session (onend does not restart); resume continues capture on the same instance', async () => {
    const port = new FakePort()
    let latestHook: ReturnType<typeof useSpeechRecognizer> | null = null
    function Harness() {
      latestHook = useSpeechRecognizer({
        recognizer: port,
        lang: 'en-US',
        onTranscript: () => {},
        onError: () => {},
        tab: 'record',
      })
      return null
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(createElement(Harness)) })
    await act(async () => { latestHook!.start(() => {}) })
    const rec = port.lastCreated!
    const final = (transcript: string) => ({ isFinal: true, 0: { transcript } })

    // Two finals land before the pause.
    await act(async () => { rec.onresult?.({ results: [final('hello world'), final('before pause')] }) })
    expect(rec.startCalls).toBe(1)

    await act(async () => { latestHook!.pause() })
    expect(latestHook!.paused).toBe(true)
    expect(latestHook!.listening).toBe(true) // session held, not stopped-for-save
    expect(rec.stopped).toBe(true)

    // Chrome fires onend after stop() — while paused it must NOT restart.
    await act(async () => { rec.onend?.() })
    expect(rec.startCalls).toBe(1)
    expect(port.created).toHaveLength(1)

    await act(async () => { latestHook!.resume() })
    expect(latestHook!.paused).toBe(false)
    expect(rec.startCalls).toBe(2) // same instance restarted
    expect(port.created).toHaveLength(1)

    // A new segment (shorter result list, like a real Chrome restart) folds
    // onto the preserved accumulator — nothing before the pause is lost.
    let stoppedText = ''
    await act(async () => { rec.onresult?.({ results: [final('after resume')] }) })
    await act(async () => { stoppedText = latestHook!.stop() })
    expect(stoppedText).toContain('hello world')
    expect(stoppedText).toContain('before pause')
    expect(stoppedText).toContain('after resume')
    expect(latestHook!.listening).toBe(false)
    await act(async () => { root.unmount() })
  })

  test('stop while paused returns the accumulated transcript and clears paused', async () => {
    const port = new FakePort()
    let latestHook: ReturnType<typeof useSpeechRecognizer> | null = null
    function Harness() {
      latestHook = useSpeechRecognizer({
        recognizer: port,
        lang: 'en-US',
        onTranscript: () => {},
        onError: () => {},
        tab: 'record',
      })
      return null
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(createElement(Harness)) })
    await act(async () => { latestHook!.start(() => {}) })
    const rec = port.lastCreated!
    await act(async () => {
      rec.onresult?.({ results: [{ isFinal: true, 0: { transcript: 'kept words' } }] })
    })
    await act(async () => { latestHook!.pause() })
    expect(latestHook!.paused).toBe(true)
    let stoppedText = ''
    await act(async () => { stoppedText = latestHook!.stop() })
    expect(stoppedText).toContain('kept words')
    expect(latestHook!.paused).toBe(false)
    expect(latestHook!.listening).toBe(false)
    await act(async () => { root.unmount() })
  })

  test('pause/resume before start are harmless no-ops', async () => {
    const port = new FakePort()
    let latestHook: ReturnType<typeof useSpeechRecognizer> | null = null
    function Harness() {
      latestHook = useSpeechRecognizer({
        recognizer: port,
        lang: 'en-US',
        onTranscript: () => {},
        onError: () => {},
        tab: 'record',
      })
      return null
    }
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    await act(async () => { root.render(createElement(Harness)) })
    await act(async () => { latestHook!.pause() })
    expect(latestHook!.paused).toBe(false)
    await act(async () => { latestHook!.resume() })
    expect(latestHook!.paused).toBe(false)
    expect(port.created).toHaveLength(0)
    await act(async () => { root.unmount() })
  })
})
