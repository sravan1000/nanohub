import type { ISpeechInput } from '../../domain/ports/ISpeechInput'

// ENG-029 — Web Speech behind a port (webkit prefix first, as before).
// UX-030 — the adapter now owns one recognizer at a time: starting again
// stops the previous one (a second start() on a live recognizer throws
// InvalidStateError), stopListening stops it, and onend always clears
// the handle so the UI's listening state cannot stick on.
type RecognizerLike = {
  lang: string
  onresult: ((e: any) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

export class BrowserSpeech implements ISpeechInput {
  private active: RecognizerLike | null = null

  isSupported(): boolean {
    return typeof window !== 'undefined' && Boolean((window as any).webkitSpeechRecognition || (window as any).SpeechRecognition)
  }

  startListening(onResult: (transcript: string) => void, onEnd?: () => void, lang?: string): void {
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
    if (!SR) return
    this.stopListening()
    const r: RecognizerLike = new SR()
    r.lang = lang || 'en-US'
    r.onresult = (e: any) => onResult(e.results[0][0].transcript)
    r.onend = () => {
      if (this.active === r) this.active = null
      onEnd?.()
    }
    this.active = r
    try {
      r.start()
    } catch {
      // Already-started / not-allowed: clear the handle and report end so
      // the caller's listening state resets instead of sticking on.
      if (this.active === r) this.active = null
      onEnd?.()
    }
  }

  stopListening(): void {
    const r = this.active
    if (!r) return
    this.active = null
    try {
      r.stop()
    } catch {
      // stopping an ended recognizer — nothing to do
    }
  }
}
