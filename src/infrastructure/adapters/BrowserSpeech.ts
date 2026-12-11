import type { ISpeechInput } from '../../domain/ports/ISpeechInput'

// ENG-029 — Web Speech behind a port (webkit prefix first, as before).
export class BrowserSpeech implements ISpeechInput {
  isSupported(): boolean {
    return typeof window !== 'undefined' && Boolean((window as any).webkitSpeechRecognition || (window as any).SpeechRecognition)
  }

  startListening(onResult: (transcript: string) => void): void {
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
    if (!SR) return
    const r = new SR()
    r.lang = 'en-US'
    r.onresult = (e: any) => onResult(e.results[0][0].transcript)
    r.start()
  }
}
