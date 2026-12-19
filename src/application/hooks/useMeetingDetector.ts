import { useCallback, useEffect, useRef, useState } from 'react'
import type { ISpeechRecognizer, SpeechRecognizerLike } from '../../domain/ports/ISpeechRecognizer'
import { countWords } from '../../domain/services/summaryHelpers'
import {
  MEETING_DETECT_COOLDOWN_MS,
  MEETING_DETECT_COUNTDOWN_S,
  foldResults,
  isCancelVoiceCommand,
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
  /** Optional callback when the user cancels by voice ("don't do it") or button. */
  onCancelled?: (byVoice: boolean) => void
  /** Optional error callback (e.g. mic blocked). */
  onError?: (msg: string) => void
}

/**
 * Passive conversation watcher: when enabled and idle, listens lightly via
 * Web Speech and raises a "Voice detected — starting transcription in 10s"
 * prompt + OS notification once speech crosses the threshold. Saying
 * "don't do it" (or tapping Don't do it) stops and enters cooldown;
 * otherwise it starts recording and preserves every opening word.
 */
export function useMeetingDetector({
  recognizer,
  lang,
  enabled,
  isRecording,
  autoStartOnTimer = true,
  onStartRecording,
  onCancelled,
  onError,
}: UseMeetingDetectorOptions) {
  const [detected, setDetected] = useState<DetectedMeeting | null>(null)
  const [watching, setWatching] = useState(false)

  const onStartRef = useRef(onStartRecording)
  const onCancelledRef = useRef(onCancelled)
  const onErrorRef = useRef(onError)
  const autoStartRef = useRef(autoStartOnTimer)
  useEffect(() => {
    onStartRef.current = onStartRecording
    onCancelledRef.current = onCancelled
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

  const ignoreInternal = useCallback((byVoice: boolean) => {
    clearCountdown()
    promptOpenRef.current = false
    cooldownUntilRef.current = Date.now() + MEETING_DETECT_COOLDOWN_MS
    resetBuffer()
    setDetected(null)
    onCancelledRef.current?.(byVoice)
  }, [clearCountdown, resetBuffer])

  const ignore = useCallback(() => {
    ignoreInternal(false)
  }, [ignoreInternal])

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
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const title = 'Voice detected — starting in 10s'
    const body = preview
      ? `"${preview.slice(0, 80)}" — tap Don't do it to skip, or say "don't do it".`
      : 'Starting transcription in 10 seconds. Say or tap "Don\'t do it" to stop.'

    const showFallback = () => {
      try {
        const n = new Notification(title, {
          body,
          tag: 'nano-hub-meeting-detected',
          requireInteraction: true,
        })
        n.onclick = () => {
          try { window.focus() } catch { /* noop */ }
          n.close()
        }
      } catch { /* notification blocked */ }
    }

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration?.()
        .then((reg) => {
          if (reg?.showNotification) {
            return reg.showNotification(title, {
              body,
              icon: '/icons/icon-192.png',
              badge: '/icons/icon-192.png',
              tag: 'nano-hub-meeting-detected',
              requireInteraction: true,
              actions: [
                { action: 'record', title: 'Start now' },
                { action: 'ignore', title: "Don't do it" },
              ],
            } as NotificationOptions)
          }
          showFallback()
        })
        .catch(() => showFallback())
    } else {
      showFallback()
    }
  }, [])

  // Handle Start now / Don't do it clicks coming from the OS notification via sw.js.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; action?: string } | undefined
      if (!data || data.type !== 'MEETING_ACTION') return
      if (data.action === 'ignore') ignoreInternal(false)
      else if (data.action === 'record') recordNow()
    }
    navigator.serviceWorker.addEventListener?.('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener?.('message', onMessage)
  }, [ignoreInternal, recordNow])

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
        // Hands-free cancel: if the user says "don't do it" during the 10s countdown, stop cleanly.
        const latestChunk = fold.interim || fold.newFinals[fold.newFinals.length - 1] || ''
        if (isCancelVoiceCommand(latestChunk) || isCancelVoiceCommand(full)) {
          ignoreInternal(true)
          return
        }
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
