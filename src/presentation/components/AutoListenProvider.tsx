import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@mui/material'
import { Mic, VolumeX } from 'lucide-react'
import { getContainer } from '../../application/container'
import { DEFAULT_AUTO_STOP_MS } from '../../application/hooks/speechCore'
import { useMeetingDetector, type DetectedMeeting } from '../../application/hooks/useMeetingDetector'
import { useMicPermission, type MicPermissionState } from '../../application/hooks/useMicPermission'
import { useWakeLock } from '../../application/hooks/useWakeLock'
import { useToast } from './Toast'

export interface AutoListenContextValue {
  autoListen: boolean
  autoStartOnTimer: boolean
  silenceTimeoutMs: number
  lang: string
  watching: boolean
  supported: boolean
  micPermission: MicPermissionState
  detected: DetectedMeeting | null
  pendingSeed: string | null
  setAutoListen: (enabled: boolean) => Promise<void>
  setAutoStartOnTimer: (enabled: boolean) => void
  setSilenceTimeoutMs: (ms: number) => void
  setLang: (lang: string) => void
  requestMicrophone: () => Promise<MicPermissionState>
  refreshMicPermission: () => Promise<MicPermissionState>
  setSummaryRecording: (recording: boolean) => void
  consumePendingSeed: () => string | null
  recordNow: () => void
  ignore: () => void
}

const AutoListenContext = createContext<AutoListenContextValue | null>(null)

export function useAutoListen(): AutoListenContextValue | null {
  return useContext(AutoListenContext)
}

interface ProviderProps {
  children: ReactNode
  onOpenSummary: () => void
}

export function AutoListenProvider({ children, onOpenSummary }: ProviderProps) {
  const { notify } = useToast()
  const container = getContainer()
  const mic = useMicPermission()
  const supported = container.speechRecognizer.isSupported()

  const [autoListen, setAutoListenState] = useState<boolean>(() => {
    try { return container.summarySettingsRepo.loadAutoListen?.() ?? false } catch { return false }
  })
  const [autoStartOnTimer, setAutoStartState] = useState<boolean>(() => {
    try { return container.summarySettingsRepo.loadAutoStartOnTimer?.() ?? true } catch { return true }
  })
  const [silenceTimeoutMs, setSilenceState] = useState<number>(() => {
    try { return container.summarySettingsRepo.loadSilenceTimeoutMs?.() ?? DEFAULT_AUTO_STOP_MS } catch { return DEFAULT_AUTO_STOP_MS }
  })
  const [lang, setLangState] = useState<string>(() => {
    try { return container.summarySettingsRepo.loadLang() } catch { return 'en-US' }
  })
  const [summaryRecording, setSummaryRecording] = useState(false)
  const [pendingSeed, setPendingSeed] = useState<string | null>(null)
  const pendingSeedRef = useRef<string | null>(null)

  const setAutoListen = useCallback(async (enabled: boolean) => {
    if (enabled) {
      if (!supported) {
        notify('error', 'voice listening is not supported in this browser — use chrome or edge.')
        return
      }
      // Request microphone access directly inside the user click so the
      // browser prompts immediately instead of failing silently later.
      const perm = await mic.requestMicrophone()
      if (perm === 'denied') {
        notify('error', 'microphone is blocked — allow mic in browser/app settings, then turn auto-listen on.')
        setAutoListenState(false)
        try { container.summarySettingsRepo.saveAutoListen?.(false) } catch { /* noop */ }
        return
      }
      setAutoListenState(true)
      try { container.summarySettingsRepo.saveAutoListen?.(true) } catch { /* noop */ }
      notify('info', 'auto-listen is on — start talking anywhere in the app.')
    } else {
      setAutoListenState(false)
      try { container.summarySettingsRepo.saveAutoListen?.(false) } catch { /* noop */ }
      notify('info', 'auto-listen turned off.')
    }
  }, [container.summarySettingsRepo, mic, notify, supported])

  const setAutoStartOnTimer = useCallback((enabled: boolean) => {
    setAutoStartState(enabled)
    try { container.summarySettingsRepo.saveAutoStartOnTimer?.(enabled) } catch { /* noop */ }
  }, [container.summarySettingsRepo])

  const setSilenceTimeoutMs = useCallback((ms: number) => {
    setSilenceState(ms)
    try { container.summarySettingsRepo.saveSilenceTimeoutMs?.(ms) } catch { /* noop */ }
  }, [container.summarySettingsRepo])

  const setLang = useCallback((next: string) => {
    setLangState(next)
    try { container.summarySettingsRepo.saveLang(next) } catch { /* noop */ }
  }, [container.summarySettingsRepo])

  const consumePendingSeed = useCallback((): string | null => {
    const out = pendingSeedRef.current
    pendingSeedRef.current = null
    setPendingSeed(null)
    return out
  }, [])

  const meeting = useMeetingDetector({
    recognizer: container.speechRecognizer,
    lang,
    enabled: autoListen && supported && !summaryRecording,
    isRecording: summaryRecording,
    autoStartOnTimer,
    onStartRecording: (capturedText) => {
      pendingSeedRef.current = capturedText
      setPendingSeed(capturedText)
      onOpenSummary()
      notify('info', 'starting transcription — your words are saved when you stop talking.')
    },
    onCancelled: (byVoice) => {
      if (byVoice) notify('info', 'heard "don\'t do it" — skipped recording.')
      else notify('info', 'skipped recording.')
    },
    onError: (msg) => {
      setAutoListenState(false)
      try { container.summarySettingsRepo.saveAutoListen?.(false) } catch { /* noop */ }
      notify('error', msg)
      void mic.refresh()
    },
  })

  // Keep mobile screens awake while passively watching for speech.
  useWakeLock(autoListen && meeting.watching && !summaryRecording)

  // Surface voice-detected countdown in the window title when not recording.
  useEffect(() => {
    if (typeof document === 'undefined' || summaryRecording) return
    if (meeting.detected) {
      document.title = `◐ voice detected (${meeting.detected.secondsLeft}s) — nano hub`
      return () => { document.title = 'nano hub' }
    }
    return undefined
  }, [meeting.detected, summaryRecording])

  const value: AutoListenContextValue = {
    autoListen,
    autoStartOnTimer,
    silenceTimeoutMs,
    lang,
    watching: meeting.watching,
    supported,
    micPermission: mic.permission,
    detected: meeting.detected,
    pendingSeed,
    setAutoListen,
    setAutoStartOnTimer,
    setSilenceTimeoutMs,
    setLang,
    requestMicrophone: mic.requestMicrophone,
    refreshMicPermission: mic.refresh,
    setSummaryRecording,
    consumePendingSeed,
    recordNow: meeting.recordNow,
    ignore: meeting.ignore,
  }

  return (
    <AutoListenContext.Provider value={value}>
      {children}
      {meeting.detected && (
        <div
          className="voice-float-prompt"
          role="alertdialog"
          aria-labelledby="global-voice-detected-title"
          aria-live="assertive"
        >
          <div className="meeting-alert-head">
            <span className="meeting-alert-dot" aria-hidden="true" />
            <strong id="global-voice-detected-title">
              voice detected — {autoStartOnTimer ? `starting transcription in ${meeting.detected.secondsLeft}s` : `waiting (${meeting.detected.secondsLeft}s)`}
            </strong>
          </div>
          <p className="muted small meeting-alert-preview">
            {meeting.detected.capturedText
              ? `“${meeting.detected.capturedText.slice(0, 120)}${meeting.detected.capturedText.length > 120 ? '…' : ''}”`
              : 'say "don\'t do it" or tap below to stop.'}
          </p>
          <div className="meeting-countdown-track" aria-hidden="true">
            <div
              className="meeting-countdown-fill"
              style={{ width: `${Math.max(0, Math.min(100, (meeting.detected.secondsLeft / meeting.detected.totalSeconds) * 100))}%` }}
            />
          </div>
          <div className="meeting-alert-actions">
            <Button variant="contained" onClick={meeting.recordNow} startIcon={<Mic size={16} aria-hidden="true" />}>
              Start now
            </Button>
            <Button variant="outlined" onClick={meeting.ignore} startIcon={<VolumeX size={15} aria-hidden="true" />}>
              Don&apos;t do it
            </Button>
            <span className="tiny muted meeting-alert-hint">
              say &ldquo;don&apos;t do it&rdquo; to stop
            </span>
          </div>
        </div>
      )}
    </AutoListenContext.Provider>
  )
}
