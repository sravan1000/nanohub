// FEAT-027 — slice
// PERF-027 — slice
// A11Y-027 — slice
// TEST-027 — slice
// ENG-027 — slice
// UX-027 — slice
// PROD-027 — slice
// FEAT-026 — slice
// PERF-026 — slice
// A11Y-026 — slice
// TEST-026 — slice
// ENG-026 — slice
// UX-026 — slice
// PROD-026 — slice
// FEAT-025 — slice
// PERF-025 — slice
// A11Y-025 — slice
// TEST-025 — slice
// ENG-025 — slice
// UX-025 — slice
// PROD-025 — slice
// FEAT-024 — slice
// PERF-024 — slice
// A11Y-024 — slice
// TEST-024 — slice
// ENG-024 — slice
// UX-024 — slice
// PROD-024 — slice
// FEAT-023 — slice
// PERF-023 — slice
// A11Y-023 — slice
// TEST-023 — slice
// ENG-023 — slice
// UX-023 — slice
// PROD-023 — slice
// FEAT-022 — slice
// PERF-022 — slice
// A11Y-022 — slice
// TEST-022 — slice
// ENG-022 — slice
// UX-022 — slice
// PROD-022 — slice
// FEAT-021 — slice
// PERF-021 — slice
// A11Y-021 — slice
// TEST-021 — slice
// ENG-021 — slice
// UX-021 — slice
// PROD-021 — slice
// FEAT-020 — slice
// PERF-020 — slice
// A11Y-020 — slice
// TEST-020 — slice
// ENG-020 — slice
// UX-020 — slice
// PROD-020 — slice
// FEAT-019 — slice
// PERF-019 — slice
// A11Y-019 — slice
// TEST-019 — slice
// ENG-019 — slice
// UX-019 — slice
// PROD-019 — slice
// FEAT-018 — slice
// PERF-018 — slice
// A11Y-018 — slice
// TEST-018 — slice
// ENG-018 — slice
// UX-018 — slice
// PROD-018 — slice
// FEAT-017 — slice
// PERF-017 — slice
// A11Y-017 — slice
// TEST-017 — slice
// ENG-017 — slice
// UX-017 — slice
// PROD-017 — slice
// FEAT-016 — slice
// PERF-016 — slice
// A11Y-016 — slice
// TEST-016 — slice
// ENG-016 — slice
// UX-016 — slice
// PROD-016 — slice
// FEAT-015 — slice
// PERF-015 — slice
// A11Y-015 — slice
// TEST-015 — slice
// ENG-015 — slice
// UX-015 — slice
// PROD-015 — slice
// FEAT-014 — slice
// PERF-014 — slice
// A11Y-014 — slice
// TEST-014 — slice
// ENG-014 — slice
// UX-014 — slice
// PROD-014 — slice
// PERF-013 — slice
// FEAT-013 — slice
// A11Y-013 — slice
// TEST-013 — slice
// ENG-013 — slice
// UX-013 — slice
// PROD-013 — slice
// FEAT-012 — slice
// PERF-012 — slice
// A11Y-012 — slice
// TEST-012 — slice
// ENG-012 — slice
// UX-012 — slice
// PROD-012 — slice
// FEAT-010 — scoped slice
// PERF-010 — scoped slice
// A11Y-010 — scoped slice
// TEST-010 — scoped slice
// ENG-010 — scoped slice
// UX-010 — scoped slice
// PROD-010 — scoped slice
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import { getContainer } from '../../application/container'
import { countWords, estimateMinutes, micRecoveryHint, type MicErrorCode } from '../../domain/services/summaryHelpers'
import { fallbackReason } from '../../domain/entities/fallbackReason'
import type { SummaryDraft } from '../../domain/ports/ISummaryDraftRepository'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChartColumn, FileText, House, Mic, Square } from 'lucide-react'

declare global {
  interface Window {
    webkitSpeechRecognition: any
    SpeechRecognition: any
  }
}

interface Props {
  onBack: () => void
}

type Tab = 'home' | 'record' | 'review' | 'stats'

export default function NanoSummary({ onBack }: Props) {
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'summary')!
  const [tab, setTab] = useState<Tab>('home')
  const [listening, setListening] = useState(false)
  // Restore a saved listen draft through the container port, never directly
  // from localStorage in the component.
  const initialDraft = useRef<SummaryDraft | null>(null)
  if (initialDraft.current === null) {
    try { initialDraft.current = getContainer().summaryDraftRepo.loadDraft() } catch { initialDraft.current = null }
  }
  const [lang, setLang] = useState(() => { try { return getContainer().summarySettingsRepo.loadLang() } catch { return 'en-US' } })
  useEffect(() => { try { getContainer().summarySettingsRepo.saveLang(lang) } catch {} }, [lang])
  const [transcript, setTranscript] = useState(() => initialDraft.current?.transcript ?? '')
  const [summary, setSummary] = useState(() => initialDraft.current?.summary ?? '')
  const [template, setTemplate] = useState<'free' | 'standup' | 'idea' | '1:1'>('free')
  const [notesTitle, setNotesTitle] = useState(() => initialDraft.current?.notesTitle ?? '')
  const [draftRestored, setDraftRestored] = useState(() => Boolean(initialDraft.current?.transcript.trim()))
  const [busy, setBusy] = useState(false)
  const [fallbackReasonText, setFallbackReasonText] = useState('')
  const [showSummaryReason, setShowSummaryReason] = useState(false)
  const [error, setError] = useState('')
  // UX-029 — typed mic code so recovery copy never branches on substrings.
  const [errorCode, setErrorCode] = useState<MicErrorCode | null>(null)
  const clearError = useCallback(() => { setError(''); setErrorCode(null) }, [])
  const setMicError = useCallback((msg: string, code: MicErrorCode | null) => { setError(msg); setErrorCode(code) }, [])
  const [savedSnap, setSavedSnap] = useState<{ title: string; content: string; summary: string } | null>(null)
  const [keyPoints, setKeyPoints] = useState('')
  const [extractingKP, setExtractingKP] = useState(false)
  const recRef = useRef<any | null>(null)
  const liveRef = useRef<HTMLTextAreaElement | null>(null)
  const savedHeadingRef = useRef<HTMLParagraphElement | null>(null)
  const supported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
  const [restarting, setRestarting] = useState(false)
  const [announce, setAnnounce] = useState('')
  const wantListeningRef = useRef(false)
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const restartsRef = useRef(0)
  const finalAccumRef = useRef('')
  const seenResultsRef = useRef(0)
  const lastFoldedRef = useRef(-1)
  const pendingTextRef = useRef<string | null>(null)
  const rafRef = useRef<number | null>(null)

  // Coalesce interim setState bursts to one render per frame.
  const scheduleTranscript = (text: string) => {
    pendingTextRef.current = text
    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null
        const t = pendingTextRef.current
        pendingTextRef.current = null
        if (t !== null) setTranscript(t)
      })
    }
  }

  const flushPending = () => {
    if (rafRef.current !== null) { cancelAnimationFrame(rafRef.current); rafRef.current = null }
    const t = pendingTextRef.current
    pendingTextRef.current = null
    if (t !== null) setTranscript(t)
  }
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const stop = () => {
    const wasListening = listening
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null }
    flushPending()
    wantListeningRef.current = false
    if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
    setRestarting(false)
    try { recRef.current?.stop() } catch { /* noop */ }
    setListening(false)
    // Announce the final count once, not every interim update.
    if (wasListening) {
      const n = countWords(transcript)
      setAnnounce(`stopped — ${n} words captured`)
    }
  }

  useEffect(() => {
    return () => {
      flushPending()
      wantListeningRef.current = false
      if (restartTimerRef.current) { clearTimeout(restartTimerRef.current); restartTimerRef.current = null }
      try { recRef.current?.stop() } catch { /* noop */ }
      recRef.current = null
    }
  }, [])

  // Stop the mic as soon as the user leaves the record tab — otherwise
  // the recognizer stays live (hot mic) while the user reads home/review.
  useEffect(() => {
    if (tab !== 'record') stop()
  }, [tab])

  // Persist an in-progress listen through the container draft repository so
  // switching tabs or reloading never destroys the captured transcript.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const { summaryDraftRepo } = getContainer()
        if (transcript.trim() || summary.trim() || notesTitle.trim()) {
          summaryDraftRepo.saveDraft({ transcript, summary, notesTitle })
        } else {
          summaryDraftRepo.clearDraft()
        }
      } catch { /* draft autosave is best-effort */ }
    }, 300)
    return () => clearTimeout(t)
  }, [transcript, summary, notesTitle])

  // Keep the live transcript scrolled to the newest words while listening,
  // but only when already near the bottom — never yanking mid-read.
  useEffect(() => {
    const el = liveRef.current
    if (!el) return
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 80
    if (nearBottom) el.scrollTop = el.scrollHeight
  }, [transcript, listening])

  const makeSummary = async (text: string) => {
    if (!text.trim()) return
    setBusy(true)
    try {
      const { summaryService } = getContainer()
      const prefix = template === 'standup' ? 'Format as a standup update: Done / Doing / Blocked.\n\n' : template === 'idea' ? 'Format as idea capture: capture open loops and hunches, not tasks.\n\n' : template === '1:1' ? 'Format as a 1:1 recap: goals, updates, asks.\n\n' : ''
      const { summary, fallback, status } = await summaryService.resolve(prefix + text.trim())
      setSummary(summary)
      setFallbackReasonText(fallback ? fallbackReason(status) : '')
    } finally { setBusy(false) }
  }

  const MAX_RESTARTS = 10

  const start = async () => {
    // Every Start begins a fresh note — never append to the previous listen.
    setTranscript(''); setSummary(''); setNotesTitle(''); setSavedSnap(null); setKeyPoints(''); setLiveSummary(''); setDraftRestored(false)
    clearError()
    setAnnounce('')
    if (!supported) {
      setMicError('Web Speech not in this browser — Chrome/Edge should work. You can still paste a transcript below and summarize it.', 'unsupported')
      return
    }
    try {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition
      // new constructor each start — small ReAct-ish continuous but we keep simple
      const rec = new SR()
      rec.lang = lang
      rec.interimResults = true
      rec.continuous = true

      rec.onresult = (event: any) => {
        restartsRef.current = 0
        const results = event.results
        // Results reset when the recognizer restarts (silence timeout).
        // The accumulator survives restarts so earlier capture is never
        // wiped; a shorter list signals a fresh session — reset tracking.
        if (results.length < seenResultsRef.current) {
          seenResultsRef.current = 0
          lastFoldedRef.current = -1
        }
        for (let i = 0; i < results.length; i++) {
          const r = results[i]
          if (r.isFinal && i > lastFoldedRef.current) {
            const t = (r[0]?.transcript || '').trim()
            if (t) finalAccumRef.current = (finalAccumRef.current + ' ' + t).trim()
            lastFoldedRef.current = i
          }
        }
        seenResultsRef.current = results.length
        let interim = ''
        for (let i = 0; i < results.length; i++) {
          const r = results[i]
          if (!r.isFinal) interim = (r[0]?.transcript || '').trim()
        }
        scheduleTranscript(interim
          ? (finalAccumRef.current + ' ' + interim).trim()
          : finalAccumRef.current)
      }
      rec.onerror = (e: any) => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          wantListeningRef.current = false
          setMicError('Microphone blocked — allow mic, or paste a transcript below.', 'blocked')
          setRestarting(false)
          setListening(false)
        } else if (e.error === 'no-speech') {
          // keep listening — Chrome fires this when quiet
        } else {
          wantListeningRef.current = false
          setMicError(`Speech error: ${e.error}`, 'speech')
          setRestarting(false)
          setListening(false)
        }
      }
      rec.onend = () => {
        if (recRef.current !== rec) return
        if (wantListeningRef.current && restartsRef.current < MAX_RESTARTS) {
          // Chrome stops capture after a silence timeout even with
          // continuous: true — restart while the user still wants to record.
          restartsRef.current += 1
          setRestarting(true)
          const delay = Math.min(250 * restartsRef.current, 1500)
          restartTimerRef.current = setTimeout(() => {
            restartTimerRef.current = null
            if (!wantListeningRef.current || recRef.current !== rec) return
            try {
              rec.start()
              setRestarting(false)
            } catch (e: unknown) {
              wantListeningRef.current = false
              setMicError(e instanceof Error ? e.message : String(e), null)
              setRestarting(false)
              setListening(false)
            }
          }, delay)
        } else {
          // User stopped, left the tab, or exceeded the restart budget.
          wantListeningRef.current = false
          setRestarting(false)
          setListening(false)
        }
      }
      recRef.current = rec
      restartsRef.current = 0
      // Fresh note: start from empty (was seeding with the previous listen's
      // transcript, so every new recording reopened the same old notes).
      finalAccumRef.current = ''
      seenResultsRef.current = 0
      lastFoldedRef.current = -1
      wantListeningRef.current = true
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = setTimeout(() => { if (wantListeningRef.current) stop() }, 300000)
      rec.start()
      setListening(true)
    } catch (e: unknown) {
      wantListeningRef.current = false
      setMicError(e instanceof Error ? e.message : String(e), null)
      setListening(false)
    }
  }

  const saveAsNotebook = async () => {
    if (!transcript.trim()) return
    clearError()
    try {
      const { journalService } = getContainer()
      const title = notesTitle.trim() || `Listen ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      const { entries } = await journalService.createEntry({
        title,
        content: transcript.trim(),
        summary: summary.trim() || transcript.trim().slice(0, 200),
      })
      setSavedSnap({
        title,
        content: transcript.trim(),
        summary: summary.trim() || transcript.trim().slice(0, 200),
      })
      setNotesTitle('')
      setSummary((prev) => prev || `Saved "${title}" to Nano NoteBook (${entries.length} notes total).`)
      // Move focus to the saved panel so keyboard users land on the result.
      requestAnimationFrame(() => savedHeadingRef.current?.focus())
      const n = countWords(transcript)
      setAnnounce(`saved to notebook — ${n} words`)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not save', null) }
  }

  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [clearArmed, setClearArmed] = useState(false)
  // FEAT-033 — single-level undo snapshot for Clear + Translate. Restored via
  // one Undo button or ⌘Z / Ctrl+Z. Only one level is kept so the next
  // destructive action replaces it.
  const [undoSnap, setUndoSnap] = useState<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const undoSnapRef = useRef<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const pushUndoSnap = useCallback((snap: { transcript: string; summary: string; notesTitle: string }) => {
    undoSnapRef.current = snap
    setUndoSnap(snap)
  }, [])
  const undo = useCallback(() => {
    const snap = undoSnapRef.current
    if (!snap) return
    undoSnapRef.current = null
    setUndoSnap(null)
    setTranscript(snap.transcript)
    setSummary(snap.summary)
    setNotesTitle(snap.notesTitle)
    setAnnounce('restored — undo applied')
  }, [])
  // ⌘Z / Ctrl+Z triggers the same undo outside of text entry (inside a
  // textarea/input the browser's native text undo wins).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || e.shiftKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return
      if (!undoSnapRef.current) return
      e.preventDefault()
      undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [undo])
  const translate = useCallback(async () => {
    const before = transcript
    try {
      const { summaryService } = getContainer()
      const { summary } = await summaryService.resolve('Translate to English: ' + transcript.slice(0,4000))
      pushUndoSnap({ transcript: before, summary, notesTitle })
      setTranscript(summary)
      setAnnounce('translated — undo available')
    } catch { setMicError('Translate failed', null) }
  }, [transcript, summary, notesTitle, pushUndoSnap])
  const clear = () => {
    if (!clearArmed) {
      setClearArmed(true)
      clearTimerRef.current = setTimeout(() => setClearArmed(false), 3000)
      return
    }
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    setClearArmed(false)
    pushUndoSnap({ transcript, summary, notesTitle })
    setTranscript(''); setSummary(''); setNotesTitle(''); clearError(); setSavedSnap(null); setDraftRestored(false); setKeyPoints(''); finalAccumRef.current = ''; seenResultsRef.current = 0; lastFoldedRef.current = -1
    setAnnounce('cleared — undo available')
  }

  // Hand the saved note to Nano Chat to improve it there.
  const [handoffSent, setHandoffSent] = useState(false)
  const sendToChat = () => {
    if (!savedSnap) return
    try {
      getContainer().summarySettingsRepo.saveHandoff({ text: `Improve this note: ${savedSnap.content}\n\nsummary: ${savedSnap.summary}`, from: 'summary' })
    } catch { /* storage unavailable — chat opens with an empty box */ }
    setHandoffSent(true); window.setTimeout(() => setHandoffSent(false), 4000); window.history.pushState(null, '', '#/chat'); window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
  const summarizeNow = () => { void makeSummary(transcript) }



  const extractKeyPoints = async () => {
    if (!transcript.trim()) return
    setExtractingKP(true)
    try {
      const { summaryService } = getContainer()
      const prompt = `From this transcript, list ONLY decisions and action items as short bullets. If none, say "no decisions found".\n\n${transcript.trim().slice(0, 8000)}`
      const { summary } = await summaryService.resolve(prompt)
      setKeyPoints(summary)
    } finally { setExtractingKP(false) }
  }

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      if (text) setTranscript((t) => (t ? `${t} ${text}` : text))
      clearError()
    } catch {
      setMicError('Clipboard read blocked — paste manually in the review tab.', null)
    }
  }

  const openInNotebook = () => {
    window.history.pushState(null, '', '#/notebook'); window.dispatchEvent(new HashChangeEvent('hashchange'))
  }

  const words = React.useMemo(() => countWords(transcript), [transcript])
  const minutes = React.useMemo(() => estimateMinutes(words), [words])

  const [liveSummary, setLiveSummary] = useState('')
  // PERF-029 — latest transcript via ref so the 8s interval survives
  // continuous interim results instead of restarting on every keystroke.
  const transcriptRef = useRef(transcript)
  transcriptRef.current = transcript
  const enoughWords = words >= 100
  useEffect(() => {
    if (!listening || !enoughWords) return
    const t = setInterval(async () => {
      try {
        const { summaryService } = getContainer()
        const { summary } = await summaryService.resolve(transcriptRef.current.slice(0, 3000))
        setLiveSummary(summary.slice(0, 600))
      } catch { /* best-effort */ }
    }, 8000)
    const onVis = () => { if (document.hidden) clearInterval(t!) }
    document.addEventListener('visibilitychange', onVis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis) }
  }, [listening, enoughWords])

  return (
    <motion.div
      className="g-notebook"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="g-appbar g-appbar-centered">
        <span aria-hidden="true" />
        <div className="g-title-center">{appInfo.title}</div>
        <div className="g-right"><AppHelp app={appInfo} /></div>
      </div>
      <p className="sr-only" role="status">{announce}</p>

      <AppTabs
        ariaLabel="summary sections"
        storageId="summary"
        onBack={onBack}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'record', label: 'record', icon: Mic },
          { id: 'review', label: 'review', icon: FileText },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="summary-tab-home">
          <div className="g-hero">
            <h1>talk. it becomes notes.</h1>
            <p>press start, speak, then save once to notebook.</p>
            <button className="btn btn-primary btn-xl btn-pill" onClick={() => setTab('record')} style={{ marginTop: 8 }}>
              start recording <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          {words > 0 && (
            <p className="muted tiny center" style={{ marginTop: 16 }}>
              {words} words captured{draftRestored ? ' (draft restored)' : ''} — <button className="link" style={{ minHeight: 0, padding: 0 }} onClick={() => setTab('review')}>review them</button>
            </p>
          )}
        </div>
      )}

      {tab === 'record' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="summary-tab-record">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>Record</h2>
              <span>speak or paste later</span>
            </div>
            <div className="summary-controls">
              {!listening ? (
                <button className="g-ask-btn" onClick={() => void start()} disabled={!supported}><Mic size={16} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} /> Start listening</button>
              ) : (
                <button className="g-ask-btn g-ask-btn-danger" onClick={stop}><Square size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 6 }} /> Stop</button>
              )}
              <span className="pill pill-soft"><span aria-hidden="true">{restarting ? '◌' : listening ? '●' : '○'}</span> {restarting ? 'restarting…' : listening ? 'live' : 'idle'} {listening ? <span aria-hidden="true">{words>0 ? `${words}w` : '0w'}</span> : ''}</span>
              {!supported && <span className="muted tiny">Web Speech not here — paste below + Summarize still works.</span>}
            </div>

            <div style={{display:'flex',gap:8,alignItems:'center',marginTop:8}}>
              <label className="tiny muted">language</label>
              <select value={lang} onChange={(e)=>setLang(e.target.value)} aria-label="Speech language" className="g-input-sm g-input" style={{width:'auto'}}>
                <option value="en-US">English (US)</option>
                <option value="en-IN">English (IN)</option>
                <option value="hi-IN">Hindi</option>
                <option value="es-ES">Spanish</option>
                <option value="fr-FR">French</option>
              </select>
              <span className="tiny muted">applies on next Start</span>
            </div>
            <div className="g-chips">
              <button className="g-chip" onClick={() => { setNotesTitle('Team standup'); setTemplate('standup') }} aria-pressed={template === 'standup'}>standup</button>
              <button className="g-chip" onClick={() => { setNotesTitle('Idea capture'); setTemplate('idea') }} aria-pressed={template === 'idea'}>idea capture</button>
              <button className="g-chip" onClick={() => { setNotesTitle('Quick 1:1'); setTemplate('1:1') }} aria-pressed={template === '1:1'}>1:1</button>
            </div>
            {error && (
              <div className="alert error" role="alert" style={{ marginTop: 12 }}>
                <div>{error}</div>
                <div className="tiny" style={{ marginTop: 6 }}>
                  {micRecoveryHint(errorCode)}
                </div>
              </div>
            )}

            <label className="g-label" htmlFor="live-transcript">hearing you — live</label>
            <textarea
              id="live-transcript"
              ref={liveRef}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={5}
              placeholder={listening ? 'listening…' : 'what you say shows up here as you speak'}
              className="g-input g-textarea"
              aria-live={listening ? 'off' : 'polite'}
            />
            {words > 0 && <p className="muted tiny center" style={{ marginTop: 10 }}><span aria-hidden="true">{words} words captured{listening ? ' …hearing' : ''}</span>{!listening && <span className="sr-only"> — {words} words captured</span>}</p>}
            {liveSummary && <div className="g-summary" style={{marginTop:10}}><strong>live preview</strong><p className="tiny">{liveSummary}</p></div>}
            <p className="muted tiny center">private — mic, transcript, and summary stay in this browser.</p>
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="summary-tab-review">
          <div className="g-grid summary-grid" style={{ marginTop: 0 }}>
            <div className="g-panel">
              <div className="g-panel-head">
                <h2>Transcript</h2>
                <span>{transcript ? `${words} words` : 'paste or speak'}</span>
              </div>
              <label className="g-label" htmlFor="review-transcript">transcript</label>
              <textarea
                id="review-transcript"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value.slice(0,20000))} data-live-highlight
                rows={9}
                placeholder="Speak here — or paste a Zoom/Teams transcript, email thread, or meeting notes…"
                aria-label="Transcript"
                className="g-input g-textarea summary-textarea"
              />
              <div className="g-actions">
                <button className="g-btn g-btn-light" onClick={() => void translate()} disabled={!transcript}>{busy ? '…' : 'Translate'}</button>
                {undoSnap && <button className="g-btn g-btn-light" onClick={undo} title="Undo clear or translate — ⌘Z">Undo</button>}
                <button className="g-btn g-btn-light" onClick={summarizeNow} disabled={busy || !transcript.trim()}>
                  {busy ? 'Summarizing…' : 'Summarize'}
                </button>
                <button className="g-btn g-btn-light" onClick={() => void extractKeyPoints()} disabled={extractingKP || !transcript.trim()}>
                  {extractingKP ? 'Extracting…' : 'Extract key points'}
                </button>
                <button className="g-btn g-btn-light" onClick={() => void pasteFromClipboard()}>Paste from clipboard</button>
                <label
                  className="g-btn g-btn-light"
                  style={{ cursor: 'pointer' }}
                  title="Upload a .txt / .md / .srt transcript file"
                >
                  Upload file
                  <input
                    type="file"
                    accept=".txt,.md,.srt,text/plain"
                    aria-label="Upload transcript file"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      try {
                        const t = await f.text()
                        if (t.trim()) setTranscript((prev) => (prev ? `${prev} ${t}` : t))
                        clearError()
                      } catch {
                        setMicError('Could not read that file', null)
                      }
                      e.target.value = ''
                    }}
                  />
                </label>
                <button className="g-btn g-btn-text" onClick={clear} disabled={!transcript}>Clear</button>
              </div>
            </div>

            <div className="g-panel">
              <div className="g-panel-head">
                <h2>Notes + summary</h2>
                <span>nano on-device</span>
              </div>

              <label className="g-label">save as note title</label>
              <input value={notesTitle} onChange={(e) => setNotesTitle(e.target.value)} placeholder="e.g. Standup — Dec 8" className="g-input" />

              <p className="tiny muted">add speaker labels yourself if you like, like you: … / other: …</p>
              {summary ? (
                <div className="g-summary">
                  <strong>Summary (Nano)</strong>
                  {fallbackReasonText && (
                    <button
                      className="muted tiny center fallback-toggle"
                      title={fallbackReasonText}
                      aria-expanded={showSummaryReason}
                      onClick={() => setShowSummaryReason((v) => !v)}
                      style={{ display: 'block', margin: '4px auto 0' }}
                    >
                      {showSummaryReason ? fallbackReasonText : 'from your transcript'}
                    </button>
                  )}
                  <label className="g-label" htmlFor="summary-edit">tweak before saving</label>
                  <textarea
                    id="summary-edit"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    rows={4}
                    className="g-input g-textarea summary-textarea"
                  />
                </div>
              ) : (
                <p className="muted small" style={{ padding: '12px 4px' }}>Summarize will appear here. Nano runs locally — no cloud.</p>
              )}
              {/* PROD-029 — fake fixed-slice chapters removed: no segmentation
                  exists yet, so we never claim ready parts. Real chapter
                  segmentation lands with FEAT-029. */}
              {keyPoints && (
                <div className="g-summary" style={{ marginTop: 10 }}>
                  <strong>Key points — decisions & actions</strong>
                  <p style={{ whiteSpace: 'pre-wrap', marginTop: 6 }}>{keyPoints}</p>
                </div>
              )}

              <div className="g-actions">
                <button className="g-btn g-btn-light" onClick={() => { let token = ''; try { const bytes = new TextEncoder().encode(transcript.slice(0, 2000)); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b); token = btoa(bin); } catch { try { token = btoa(unescape(encodeURIComponent(transcript.slice(0, 2000)))) } catch {} } try { getContainer().summarySettingsRepo.saveShare(token) } catch {} void navigator.clipboard.writeText(token).catch(() => {}) }}>Share link</button>
                <button className="g-btn g-btn-dark" onClick={() => void saveAsNotebook()} disabled={!transcript.trim()}>
                  Save to NoteBook
                </button>
              </div>
              {savedSnap && (
                <div className="g-summary" style={{ marginTop: 12 }}>
                  <strong ref={savedHeadingRef} tabIndex={-1} style={{ outline: 'none' }}>Saved to notebook</strong>
                  <p><strong>{savedSnap.title}</strong></p>
                  <p className="g-row-body" style={{ maxHeight: 140, overflow: 'auto', marginTop: 6 }}>{savedSnap.content}</p>
                  {savedSnap.summary && <p style={{ marginTop: 6 }}>{savedSnap.summary}</p>}
                  <div className="g-actions" style={{ marginTop: 10 }}>
                    <button className="g-btn g-btn-light" onClick={openInNotebook}>Open in Notebook</button>
                    <button className="g-btn g-btn-dark" onClick={sendToChat}>Improve in Nano Chat</button>
                  </div>
                  {handoffSent && <p className="tiny muted center" role="status">sent to chat — open it →</p>}
                  <div className="g-actions" style={{ marginTop: 10 }} >
                  </div>
                </div>
              )}
              <p className="muted tiny" style={{ marginTop: 10 }}>Private — mic, transcript, and summary stay in this browser.</p>
            </div>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="summary-tab-stats">
          <StatsPanel
            stats={[
              { label: 'words captured', value: words },
              { label: 'est. talk time', value: `${minutes} min` },
              { label: 'status', value: listening ? 'live' : 'idle' },
              { label: 'summary', value: summary ? 'ready' : '—' },
            ]}
            bars={words ? [
              { label: 'words', pct: Math.min(100, words / 10) },
            ] : []}
            note="saved listens live in notebook — open the notes tab there"
          />
        </div>
      )}
      </AppTabs>
    </motion.div>
  )
}
