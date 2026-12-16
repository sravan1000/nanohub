// ENG-030 — speech-recognition port so NanoSummary never touches
// window.SpeechRecognition directly. Headless CI can inject a fake.
export interface SpeechResult {
  readonly isFinal: boolean
  readonly 0: { readonly transcript: string }
}
export interface SpeechResultList {
  readonly length: number
  readonly [index: number]: SpeechResult
}

export interface SpeechResultEvent {
  readonly results: SpeechResultList
}
export interface SpeechErrorEvent extends Event {
  readonly error: string
}

export interface SpeechRecognizerLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

export interface ISpeechRecognizer {
  isSupported(): boolean
  createRecognizer(lang: string): SpeechRecognizerLike | null
}
