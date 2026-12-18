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
  start() { this.started = true }
  stop() { this.stopped = true }
}

// Fake port used to verify adapter creation without window; kept for
// completeness (not directly instantiated in these pure tests).
class FakePort implements ISpeechRecognizer {
  supported = true
  lastCreated: FakeRecognizer | null = null
  createRecognizer(lang: string): SpeechRecognizerLike | null {
    const r = new FakeRecognizer()
    r.lang = lang
    this.lastCreated = r
    return r
  }
  isSupported() { return this.supported }
}
export const _fakePort = FakePort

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
})
