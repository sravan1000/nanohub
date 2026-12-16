import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../domain/ports/ISpeechRecognizer'

// ENG-030 — adapter owns window.SpeechRecognition access (no any in
// presentation). Uses webkit prefix first, typed via unknown cast.
export class SpeechRecognizer implements ISpeechRecognizer {
  isSupported(): boolean {
    if (typeof window === 'undefined') return false
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    return Boolean(SR)
  }

  createRecognizer(lang: string): SpeechRecognizerLike | null {
    if (typeof window === 'undefined') return null
    const Ctor = (window as unknown as { SpeechRecognition?: new () => SpeechRecognizerLike; webkitSpeechRecognition?: new () => SpeechRecognizerLike }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognizerLike }).webkitSpeechRecognition
    if (!Ctor) return null
    const rec = new Ctor()
    rec.lang = lang
    rec.interimResults = true
    rec.continuous = true
    return rec
  }
}
