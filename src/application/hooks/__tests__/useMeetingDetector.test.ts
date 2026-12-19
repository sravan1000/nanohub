// @ts-ignore — bun:test types not in registry, runtime provides it
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GlobalRegistrator } from '@happy-dom/global-registrator'
import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../../domain/ports/ISpeechRecognizer'

const { createRoot } = await import('react-dom/client')
const { act, createElement } = await import('react')
const { useMeetingDetector } = await import('../useMeetingDetector')

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

class FakeRec implements SpeechRecognizerLike {
  lang = ''
  interimResults = false
  continuous = false
  onresult: ((e: any) => void) | null = null
  onerror: ((e: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  started = false
  stopped = false
  start() { this.started = true }
  stop() { this.stopped = true }
}

class FakePort implements ISpeechRecognizer {
  last: FakeRec | null = null
  isSupported() { return true }
  createRecognizer(lang: string) {
    const r = new FakeRec()
    r.lang = lang
    this.last = r
    return r
  }
}

beforeAll(() => GlobalRegistrator.register())
afterAll(() => GlobalRegistrator.unregister())

describe('useMeetingDetector — 10s meeting prompt and handoff', () => {
  test('triggers meeting detected after 8+ words and hands captured words to Record now', async () => {
    const port = new FakePort()
    const started: string[] = []
    let latest: ReturnType<typeof useMeetingDetector> | null = null

    function Harness() {
      latest = useMeetingDetector({
        recognizer: port,
        lang: 'en-US',
        enabled: true,
        isRecording: false,
        onStartRecording: (text) => started.push(text),
      })
      return null
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(createElement(Harness)) })

    expect(port.last?.started).toBe(true)
    expect(latest!.watching).toBe(true)
    expect(latest!.detected).toBeNull()

    await act(async () => {
      port.last!.onresult?.({
        results: [{ isFinal: true, 0: { transcript: 'okay everyone let us start the sprint planning meeting now' } }],
      })
    })

    expect(latest!.detected).not.toBeNull()
    expect(latest!.detected!.secondsLeft).toBe(10)
    expect(latest!.detected!.capturedText).toContain('sprint planning meeting')

    await act(async () => { latest!.recordNow() })
    expect(started).toEqual(['okay everyone let us start the sprint planning meeting now'])
    expect(latest!.detected).toBeNull()
    expect(port.last!.stopped).toBe(true)

    await act(async () => { root.unmount() })
  })

  test('ignore dismisses prompt and suppresses immediate re-trigger during cooldown', async () => {
    const port = new FakePort()
    let latest: ReturnType<typeof useMeetingDetector> | null = null

    function Harness() {
      latest = useMeetingDetector({
        recognizer: port,
        lang: 'en-US',
        enabled: true,
        isRecording: false,
        onStartRecording: () => {},
      })
      return null
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(createElement(Harness)) })

    await act(async () => {
      port.last!.onresult?.({
        results: [{ isFinal: true, 0: { transcript: 'one two three four five six seven eight nine' } }],
      })
    })
    expect(latest!.detected).not.toBeNull()

    await act(async () => { latest!.ignore() })
    expect(latest!.detected).toBeNull()

    await act(async () => {
      port.last!.onresult?.({
        results: [{ isFinal: true, 0: { transcript: 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen' } }],
      })
    })
    expect(latest!.detected).toBeNull()

    await act(async () => { root.unmount() })
  })

  test('saying "don\'t do it" during countdown cancels hands-free', async () => {
    const port = new FakePort()
    const cancelled: boolean[] = []
    let latest: ReturnType<typeof useMeetingDetector> | null = null

    function Harness() {
      latest = useMeetingDetector({
        recognizer: port,
        lang: 'en-US',
        enabled: true,
        isRecording: false,
        onStartRecording: () => {},
        onCancelled: (byVoice) => cancelled.push(byVoice),
      })
      return null
    }

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(createElement(Harness)) })

    await act(async () => {
      port.last!.onresult?.({
        results: [{ isFinal: true, 0: { transcript: 'hey let us talk about launch' } }],
      })
    })
    expect(latest!.detected).not.toBeNull()

    await act(async () => {
      port.last!.onresult?.({
        results: [
          { isFinal: true, 0: { transcript: 'hey let us talk about launch' } },
          { isFinal: false, 0: { transcript: "don't do it" } },
        ],
      })
    })
    expect(latest!.detected).toBeNull()
    expect(cancelled).toEqual([true])

    await act(async () => { root.unmount() })
  })
})
