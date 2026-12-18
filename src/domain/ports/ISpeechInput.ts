// ENG-029 — speech input behind a port (Web Speech / webkit prefix).
// UX-030 — startListening takes an onEnd so callers can show listening
// state honestly, and stopListening gives the tap-to-stop path a handle
// (previously the recognizer was fire-and-forget and unstartable twice).
export interface ISpeechInput {
  isSupported(): boolean
  // CRIT-051 — callers pass their chosen speech language; the adapter
  // no longer hard-codes en-US.
  startListening(onResult: (transcript: string) => void, onEnd?: () => void, lang?: string): void
  stopListening(): void
}
