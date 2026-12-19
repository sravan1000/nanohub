import { useCallback, useEffect, useRef, useState } from 'react'
import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../domain/ports/ISpeechRecognizer'
import { countWords } from '../../domain/services/summaryHelpers'
import {
  MEETING_DETECT_COOLDOWN_MS,
  MEETING_DETECT_COUNTDOWN_S,
  foldResults,
  restartDelay,
  shouldRestart,
  shouldTriggerMeetingPrompt,
} from './speechCore'

export interface DetectedMeeting {
  /** Opening transcript already captured while detecting the meeting. */
  capturedText: string
  /** Seconds remaining in the 10s prompt countdown. */
  secondsLeft: number
  /** Total duration of the countdown (10s). */
  totalSeconds: number
}

export interface UseMeetingDetectorOptions {
  recognizer: ISpeechRecognizer
  lang: string
  /** True when passive auto-listen mode is enabled by the user. */
  enabled: boolean
  /** True when an active full recording is already running (pauses detection cleanly). */
  isRecording: boolean
  /** If true, reaching 0s auto-starts recording; otherwise safely ignores. */
  autoStartOnTimer?: boolean
  /** Called when the user taps Record now (or timer auto-starts), with captured opening words. */
  onStartRecording: (capturedText: string) => void
  /** Optional error callback (e.g. mic blocked). */
  onError?: (msg: string) => void
}

/**
 * Passive conversation watcher: when enabled and idle, listens lightly via
 * Web Speech and raises a "Meeting detected" prompt with a 10-second timer
 * once sustained speech crosses the threshold. Tapping "Record now" hands
 * all captured opening words directly into the live recording so nothing is lost.
 */
export function useMeetingDetector({
  recognizer,
  lang,
  enabled,
  isRecording,
  autoStartOnTimer = false,
  onStartRecording,
  onError,
}: UseMeetingDetectorOptions) {
  const [detected, setDetected] = useState<DetectedMeeting | null>(null)
  const [watching, setWatching] = useState(false)

  const onStartRef = useRef(onStartRecording)
  const onErrorRef = useRef(onError)
  const autoStartRef = useRef(autoStartOnTimer)
  useEffect(() => {
    onStartRef.current = onStartRecording
    onErrorRef.current = onError
    autoStartRef.current = autoStartOnTimer
  })

  const recRef = useRef<SpeechRecognizerLike | null>(null)
  const activeRef = useRef(false)
  const promptOpenRef = useRef(false)
  const cooldownUntilRef = useRef(0)
  const finalAccumRef = useRef('')
  const interimRef = useRef('')
  const lastFoldedRef = useRef(-1)
  const seenResultsRef = useRef(0)
  const restartsRef = useRef(0)
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const countdownTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const idleClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearCountdown = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
  }, [])

  const stopPassive = useCallback(() => {
    activeRef.current = false
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
    if (idleClearTimerRef.current) { clearTimeout(idleClearTimerRef.current); idleClearTimerRef.current = null }
    const rec = recRef.current
    recRef.current = null
    if (rec) {
      try { rec.stop() } catch { /* noop */ }
    }
    setWatching(false)
  }, [])

  const getCapturedText = useCallback(() => {
    return (interimRef.current ? `${finalAccumRef.current} ${interimRef.current}` : finalAccumRef.current).trim()
  }, [])

  const resetBuffer = useCallback(() => {
    finalAccumRef.current = ''
    interimRef.current = ''
    lastFoldedRef.current = -1
    seenResultsRef.current = 0
  }, [])

  const ignore = useCallback(() => {
    clearCountdown()
    promptOpenRef.current = false
    cooldownUntilRef.current = Date.now() + MEETING_DETECT_COOLDOWN_MS
    resetBuffer()
    setDetected(null)
  }, [clearCountdown, resetBuffer])

  const recordNow = useCallback(() => {
    const captured = getCapturedText()
    clearCountdown()
    promptOpenRef.current = false
    resetBuffer()
    setDetected(null)
    stopPassive()
    onStartRef.current(captured)
  }, [clearCountdown, getCapturedText, resetBuffer, stopPassive])

  const notifyBackground = useCallback((preview: string) => {
    if (typeof document === 'undefined' || document.visibilityState !== 'hidden') return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    try {
      const n = new Notification('Meeting detected — nano hub', {
        body: preview ? `"${preview.slice(0, 90)}" — tap to record now.` : 'Tap to start recording this conversation.',
        tag: 'nano-hub-meeting-detected',
      })
      n.onclick = () => {
        try { window.focus() } catch { /* noop */ }
        n.close()
      }
    } catch { /* notification blocked */ }
  }, [])

  const openPrompt = useCallback((capturedText: string) => {
    if (promptOpenRef.current) return
    promptOpenRef.current = true
    setDetected({
      capturedText,
      secondsLeft: MEETING_DETECT_COUNTDOWN_S,
      totalSeconds: MEETING_DETECT_COUNTDOWN_S,
    })
    notifyBackground(capturedText)

    clearCountdown()
    let left = MEETING_DETECT_COUNTDOWN_S
    countdownTimerRef.current = setInterval(() => {
      left -= 1
      if (left <= 0) {
        clearCountdown()
        if (autoStartRef.current) {
          recordNow()
        } else {
          ignore()
        }
        return
      }
      setDetected({
        capturedText: getCapturedText() || capturedText,
        secondsLeft: left,
        totalSeconds: MEETING_DETECT_COUNTDOWN_S,
      })
    }, 1000)
  }, [clearCountdown, getCapturedText, ignore, notifyBackground, recordNow])

  useEffect(() => {
    if (!enabled || isRecording) {
      clearCountdown()
      promptOpenRef.current = false
      setDetected(null)
      stopPassive()
      resetBuffer()
      return
    }
    if (!recognizer.isSupported()) {
      setWatching(false)
      return
    }

    const rec = recognizer.createRecognizer(lang)
    if (!rec) {
      setWatching(false)
      return
    }

    recRef.current = rec
    activeRef.current = true
    restartsRef.current = 0
    resetBuffer()

    rec.onresult = (event) => {
      restartsRef.current = 0
      const results = event.results
      if (results.length < seenResultsRef.current) {
        seenResultsRef.current = 0
        lastFoldedRef.current = -1
      }
      const likes = []
      for (let i = 0; i < results.length; i++) {
        const r = results[i]!
        likes.push({ isFinal: r.isFinal, transcript: r[0]?.transcript || '' })
      }
      const fold = foldResults(likes, lastFoldedRef.current)
      for (const t of fold.newFinals) {
        finalAccumRef.current = (finalAccumRef.current + ' ' + t).trim()
      }
      interimRef.current = fold.interim
      lastFoldedRef.current = fold.newLastFolded
      seenResultsRef.current = results.length

      // Clear stale fragments after 20s of quiet so stray hallway words
      // don't slowly accumulate into a false meeting trigger.
      if (idleClearTimerRef.current) clearTimeout(idleClearTimerRef.current)
      idleClearTimerRef.current = setTimeout(() => {
        if (!promptOpenRef.current) resetBuffer()
      }, 20000)

      const full = getCapturedText()
      const words = countWords(full)
      if (promptOpenRef.current) {
        setDetected((prev) => (prev ? { ...prev, capturedText: full } : prev))
      } else if (shouldTriggerMeetingPrompt(words, promptOpenRef.current, cooldownUntilRef.current, Date.now())) {
        openPrompt(full)
      }
    }

    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        activeRef.current = false
        setWatching(false)
        onErrorRef.current?.('Microphone blocked — allow mic to use auto-listen.')
      }
      // Quiet 'no-speech' and transient errors let onend auto-restart.
    }

    rec.onend = () => {
      if (recRef.current !== rec || !activeRef.current) return
      if (shouldRestart(restartsRef.current, activeRef.current)) {
        restartsRef.current += 1
        const delay = restartDelay(restartsRef.current)
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null
          if (!activeRef.current || recRef.current !== rec) return
          try { rec.start() } catch {
            activeRef.current = false
            setWatching(false)
          }
        }, delay)
      } else {
        // Keep watching across long quiet stretches by resetting restart count.
        restartsRef.current = 0
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null
          if (!activeRef.current || recRef.current !== rec) return
          try { rec.start() } catch {
            activeRef.current = false
            setWatching(false)
          }
        }, 1500)
      }
    }

    try {
      rec.start()
      setWatching(true)
    } catch {
      activeRef.current = false
      setWatching(false)
    }

    return () => {
      clearCountdown()
      promptOpenRef.current = false
      stopPassive()
    }
  }, [clearCountdown, enabled, getCapturedText, isRecording, lang, openPrompt, recognizer, resetBuffer, stopPassive])

  return {
    watching,
    detected,
    recordNow,
    ignore,
  }
}
