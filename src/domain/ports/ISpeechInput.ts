// ENG-029 — speech input behind a port (Web Speech / webkit prefix).
export interface ISpeechInput {
  isSupported(): boolean
  startListening(onResult: (transcript: string) => void): void
}
