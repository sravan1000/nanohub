// TEST-034 — pure speech decision core (no React).
// `useSpeechRecognizer` used to own these decisions inline; they are
// extracted so restart budget, result folding, and the silence condition
// are unit-testable without a DOM renderer. The hook calls these; it does
// not re-derive the rules.

export const MAX_RESTARTS = 10
export const SILENCE_AUTO_STOP_MS = 300000
export const DEFAULT_AUTO_STOP_MS = 30000
export const SILENCE_COUNTDOWN_WINDOW_MS = 10000
export const MEETING_DETECT_MIN_WORDS = 4
export const MEETING_DETECT_COUNTDOWN_S = 10
export const MEETING_DETECT_COOLDOWN_MS = 60000

const CANCEL_PHRASE_RE = /\b(don'?t\s+do\s+it|do\s+not\s+do\s+it|don'?t\s+record|do\s+not\s+record|don'?t\s+listen|stop\s+recording|cancel\s+recording|cancel\s+that|ignore\s+this|not\s+now|never\s+mind)\b/i

/** True when the speaker explicitly asks to cancel during the 10s voice-detected countdown. */
export function isCancelVoiceCommand(text: string): boolean {
  return CANCEL_PHRASE_RE.test(text.trim())
}

export const AUTO_STOP_OPTIONS = [
  { ms: 15000, label: '15s' },
  { ms: 30000, label: '30s' },
  { ms: 60000, label: '1 min' },
  { ms: 120000, label: '2 min' },
  { ms: 300000, label: '5 min' },
] as const

export function normalizeSilenceTimeoutMs(ms: number | undefined): number {
  if (typeof ms === 'number' && AUTO_STOP_OPTIONS.some((o) => o.ms === ms)) return ms
  return SILENCE_AUTO_STOP_MS
}

/** Whether passive auto-listen should raise the "Meeting detected" 10s prompt. */
export function shouldTriggerMeetingPrompt(
  wordCount: number,
  promptActive: boolean,
  cooldownUntil: number,
  now: number,
): boolean {
  if (promptActive) return false
  if (now < cooldownUntil) return false
  return wordCount >= MEETING_DETECT_MIN_WORDS
}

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
