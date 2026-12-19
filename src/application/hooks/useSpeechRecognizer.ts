import { useCallback, useEffect, useRef, useState } from 'react'
import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../domain/ports/ISpeechRecognizer'
import { countWords } from '../../domain/services/summaryHelpers'
import type { MicErrorCode } from '../../domain/services/summaryHelpers'
// TEST-034 — decisions are pinned in speechCore; the hook only calls them.
import { SILENCE_AUTO_STOP_MS, foldResults, restartDelay, shouldRestart } from './speechCore'

// ENG-030 — recorder state machine extracted from NanoSummary so the
// component only renders state. Testable with a fake ISpeechRecognizer.
export interface UseSpeechRecognizerOptions {
  recognizer: ISpeechRecognizer
  lang: string
  onTranscript: (text: string) => void
  onError: (msg: string, code: MicErrorCode | null) => void
  tab: string
  /** Fired when the silence auto-stop ends a listen (final transcript included) so the caller can save it like an explicit stop. */
  onSilenceStop?: (finalTranscript: string) => void
}

export function useSpeechRecognizer({ recognizer, lang, onTranscript, onError, tab, onSilenceStop }: UseSpeechRecognizerOptions) {
  const onSilenceStopRef = useRef(onSilenceStop)
  const onTranscriptRef = useRef(onTranscript)
  const onErrorRef = useRef(onError)
  useEffect(() => {
    onSilenceStopRef.current = onSilenceStop
    onTranscriptRef.current = onTranscript
    onErrorRef.current = onError
  })
  const [listening, setListening] = useState(false)
  const [restarting, setRestarting] = useState(false)
  // UX-030 — paused holds the session: recognizer stopped but the instance
  // and accumulator survive; resume restarts the same instance. While
  // paused, onend must not auto-restart (pausedRef guard below).
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(false)
  const recRef = useRef<SpeechRecognizerLike | null>(null)
  const wantListeningRef = useRef(false)
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const restartsRef = useRef(0)
  const finalAccumRef = useRef('')
  const seenResultsRef = useRef(0)
  const lastFoldedRef = useRef(-1)
  const pendingTextRef = useRef<string | null>(null)
  const rafRef = useRef<number | null>(null)

  const scheduleTranscript = useCallback((text: string) => {
    pendingTextRef.current = text
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        const t = pendingTextRef.current
        pendingTextRef.current = null
        if (t !== null) onTranscriptRef.current(t)
      })
    }
  }, [])

  const flushPending = useCallback(() => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    const t = pendingTextRef.current
    pendingTextRef.current = null
    if (t !== null) onTranscriptRef.current(t)
    return t
  }, [])

  // Returns the final transcript incl. any just-flushed interim, so callers
  // saving synchronously on Stop don't read a pre-flush ref and lose words.
  const stop = useCallback((currentTranscript = '') => {
    const wasListening = wantListeningRef.current
    pausedRef.current = false
    setPaused(false)
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null }
    const flushed = flushPending()
    wantListeningRef.current = false
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
    setRestarting(false)
    try { recRef.current?.stop() } catch { /* noop */ }
    setListening(false)
    if (wasListening) {
      const n = countWords(currentTranscript)
      // Announce via onError channel is not ideal; caller handles announce.
      // We just expose that the final count is available via the callback
      // side-effect of onTranscript already.
      void n
    }
    // rAF delivery clears the pending slot, so long after the last result
    // flushPending is empty — the accumulated finals are the transcript.
    // (An empty-string flush also falls through: it means finals were ''
    // at schedule time, never a longer transcript than the accumulator.)
    return flushed || (finalAccumRef.current || currentTranscript)
  }, [flushPending])

  // ENG-035 — silence means silence: every final result is speech, so
  // re-arm the auto-stop timer (a 6-min meeting must not cut at 5 min).
  // While paused the timer is cleared and this guard is belt-and-braces.
  const rearmSilence = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
    silenceTimerRef.current = setTimeout(() => {
      if (!wantListeningRef.current || pausedRef.current) return
      const finalText = stop()
      onSilenceStopRef.current?.(finalText)
    }, SILENCE_AUTO_STOP_MS)
  }, [stop])

  const pause = useCallback(() => {
    if (!wantListeningRef.current || pausedRef.current) return
    flushPending()
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null }
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
    pausedRef.current = true
    setPaused(true)
    setRestarting(false)
    try { recRef.current?.stop() } catch { /* noop */ }
  }, [flushPending])

  const resume = useCallback(() => {
    if (!wantListeningRef.current || !pausedRef.current) return
    const rec = recRef.current
    if (!rec) return
    pausedRef.current = false
    try {
      rec.start()
    } catch (err: unknown) {
      // Chrome can refuse start() while the stopped session is still
      // ending — stay paused so the user can tap Resume again.
      pausedRef.current = true
      onErrorRef.current(err instanceof Error ? err.message : String(err), null)
      return
    }
    setPaused(false)
    rearmSilence()
  }, [rearmSilence])

  const start = useCallback((reset: () => void) => {
    reset()
    if (!recognizer.isSupported()) {
      onErrorRef.current('Web Speech not in this browser — Chrome/Edge should work. You can still paste a transcript below and summarize it.', 'unsupported')
      return
    }
    try {
      const rec = recognizer.createRecognizer(lang)
      if (!rec) {
        onErrorRef.current('Web Speech not in this browser — Chrome/Edge should work. You can still paste a transcript below and summarize it.', 'unsupported')
        return
      }

      rec.onresult = (event) => {
        restartsRef.current = 0
        const results = event.results
        if (results.length < seenResultsRef.current) {
          seenResultsRef.current = 0
          lastFoldedRef.current = -1
        }
        // TEST-034 — folding is decided by the pinned core, not inline.
        const likes = []
        for (let i = 0; i < results.length; i++) {
          const r = results[i]!
          likes.push({ isFinal: r.isFinal, transcript: (r[0]?.transcript || '') })
        }
        const fold = foldResults(likes, lastFoldedRef.current)
        for (const t of fold.newFinals) {
          finalAccumRef.current = (finalAccumRef.current + ' ' + t).trim()
        }
        if (fold.newFinals.length > 0) rearmSilence()
        lastFoldedRef.current = fold.newLastFolded
        seenResultsRef.current = results.length
        scheduleTranscript(fold.interim ? (finalAccumRef.current + ' ' + fold.interim).trim() : finalAccumRef.current)
      }
      rec.onerror = (e) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          wantListeningRef.current = false
          pausedRef.current = false
          setPaused(false)
          onErrorRef.current('Microphone blocked — allow mic, or paste a transcript below.', 'blocked')
          setRestarting(false)
          setListening(false)
        } else if (e.error === 'no-speech') {
          // keep listening — Chrome fires this when quiet
        } else {
          wantListeningRef.current = false
          pausedRef.current = false
          setPaused(false)
          onErrorRef.current(`Speech error: ${e.error}`, 'speech')
          setRestarting(false)
          setListening(false)
        }
      }
      rec.onend = () => {
        if (recRef.current !== rec) return
        // UX-030 — a pause-initiated stop lands here too: hold the session
        // instead of auto-restarting or ending the listen.
        if (pausedRef.current) return
        // TEST-034 — budget + backoff are decided by the pinned core.
        if (shouldRestart(restartsRef.current, wantListeningRef.current)) {
          restartsRef.current += 1
          setRestarting(true)
          const delay = restartDelay(restartsRef.current)
          restartTimerRef.current = setTimeout(() => {
            restartTimerRef.current = null
            if (!wantListeningRef.current || recRef.current !== rec) return
            try {
              rec.start()
              setRestarting(false)
            } catch (err: unknown) {
              wantListeningRef.current = false
              pausedRef.current = false
              setPaused(false)
              onErrorRef.current(err instanceof Error ? err.message : String(err), null)
              setRestarting(false)
              setListening(false)
            }
          }, delay)
        } else {
          wantListeningRef.current = false
          setRestarting(false)
          setListening(false)
        }
      }
      recRef.current = rec
      restartsRef.current = 0
      finalAccumRef.current = ''
      seenResultsRef.current = 0
      lastFoldedRef.current = -1
      pausedRef.current = false
      setPaused(false)
      wantListeningRef.current = true
      rearmSilence()
      rec.start()
      setListening(true)
    } catch (e: unknown) {
      wantListeningRef.current = false
      pausedRef.current = false
      setPaused(false)
      onErrorRef.current(e instanceof Error ? e.message : String(e), null)
      setListening(false)
    }
  }, [recognizer, lang, scheduleTranscript, stop, rearmSilence])

  // Stop on tab leave and cleanup on unmount.
  useEffect(() => {
    if (tab !== 'record') stop()
  }, [tab, stop])

  useEffect(() => {
    return () => {
      flushPending()
      wantListeningRef.current = false
      if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null }
      if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
      try { recRef.current?.stop() } catch { /* noop */ }
      recRef.current = null
    }
  }, [flushPending])

  return { listening, restarting, paused, pause, resume, start, stop, supported: recognizer.isSupported(), flushPending }
}
