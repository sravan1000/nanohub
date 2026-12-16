// TEST-034 — pure speech decision core (no React).
// `useSpeechRecognizer` used to own these decisions inline; they are
// extracted so restart budget, result folding, and the silence condition
// are unit-testable without a DOM renderer. The hook calls these; it does
// not re-derive the rules.

export const MAX_RESTARTS = 10
export const SILENCE_AUTO_STOP_MS = 300000

/** Backoff before the automatic restart: 250ms per restart, capped at 1500ms. */
export function restartDelay(restarts: number): number {
  return Math.min(250 * restarts, 1500)
}

/** Whether an `onend` should auto-restart (budget + still wanted). */
export function shouldRestart(restarts: number, wantListening: boolean): boolean {
  return wantListening && restarts < MAX_RESTARTS
}

export interface SpeechResultLike {
  isFinal: boolean
  transcript: string
}

export interface FoldOutcome {
  newFinals: string[]
  interim: string
  newLastFolded: number
}

/**
 * Decide which unseen finals to fold and what the current interim is.
 * Finals at index ≤ lastFolded were already folded (never re-folded);
 * interim is the last non-final transcript in the snapshot.
 */
export function foldResults(results: SpeechResultLike[], lastFolded: number): FoldOutcome {
  const newFinals: string[] = []
  let newLastFolded = lastFolded
  let interim = ''
  for (let i = 0; i < results.length; i++) {
    const r = results[i]!
    if (r.isFinal && i > lastFolded) {
      const t = r.transcript.trim()
      if (t) newFinals.push(t)
      newLastFolded = i
    }
  }
  for (let i = 0; i < results.length; i++) {
    const r = results[i]!
    if (!r.isFinal) interim = r.transcript.trim()
  }
  return { newFinals, interim, newLastFolded }
}

/** Silence auto-stop is due when no final arrived for the full window. */
export function isSilenceDue(now: number, lastFinalAt: number): boolean {
  return now - lastFinalAt >= SILENCE_AUTO_STOP_MS
}
