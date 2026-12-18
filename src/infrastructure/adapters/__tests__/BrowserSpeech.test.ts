// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterEach, describe, expect, test } from 'bun:test'
import { BrowserSpeech } from '../BrowserSpeech'

// UX-030 / CRIT-051 — chat voice lifecycle: dictation results stream to
// the callback, a second start stops the first recognizer instead of
// stacking a second start() (the double-click crash), and stopListening
// actually stops. Fake SR records every instance.
class FakeRecognizer {
  static instances: FakeRecognizer[] = []
  lang = ''
  onresult: ((e: any) => void) | null = null
  onend: (() => void) | null = null
  started = 0
  stopped = 0
  constructor() {
    FakeRecognizer.instances.push(this)
  }
  start() {
    this.started++
    if (this.started > 1) throw new Error('InvalidStateError: already started')
  }
  stop() {
    this.stopped++
    this.onend?.()
  }
  emit(text: string) {
    this.onresult?.({ results: [[{ transcript: text }]] })
  }
}

function installFake() {
  FakeRecognizer.instances = []
  ;(globalThis as any).window = { SpeechRecognition: FakeRecognizer }
}

afterEach(() => {
  delete (globalThis as any).window
})

describe('BrowserSpeech — UX-030 voice lifecycle', () => {
  test('results stream to the callback and onend fires', () => {
    installFake()
    const speech = new BrowserSpeech()
    const got: string[] = []
    let ended = false
    speech.startListening((t) => got.push(t), () => { ended = true })
    const rec = FakeRecognizer.instances[0]!
    rec.emit('hello')
    rec.emit('world')
    speech.stopListening()
    expect(got).toEqual(['hello', 'world'])
    expect(rec.stopped).toBe(1)
    expect(ended).toBe(true)
  })

  test('starting again stops the previous recognizer (double-click safe)', () => {
    installFake()
    const speech = new BrowserSpeech()
    speech.startListening(() => {})
    const first = FakeRecognizer.instances[0]!
    expect(() => speech.startListening(() => {})).not.toThrow()
    expect(first.stopped).toBe(1)
    expect(FakeRecognizer.instances).toHaveLength(2)
    speech.stopListening()
  })

  test('stopListening with nothing running is a no-op', () => {
    installFake()
    const speech = new BrowserSpeech()
    expect(() => speech.stopListening()).not.toThrow()
  })
})
