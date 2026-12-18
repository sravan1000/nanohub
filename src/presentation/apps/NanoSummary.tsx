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
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import { getContainer } from '../../application/container'
import { countWords, estimateMinutes, micRecoveryHint, type MicErrorCode } from '../../domain/services/summaryHelpers'
import { fallbackReason } from '../../domain/entities/fallbackReason'
import type { SummaryDraft } from '../../domain/ports/ISummaryDraftRepository'
import type { SummaryRecording } from '../../domain/entities/SummaryRecording'
import { useSpeechRecognizer } from '../../application/hooks/useSpeechRecognizer'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, Bookmark, ChartColumn, FileText, House, Mic, Pencil, Square, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

type Tab = 'home' | 'record' | 'review' | 'saved' | 'stats'

export default function NanoSummary({ onBack }: Props) {
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'summary')!
  const [tab, setTab] = useState<Tab>('home')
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
  // Saved recordings library (CRUD parity): the draft slot above is the
  // working copy; recordings are what the user deliberately saves.
  const [recordings, setRecordings] = useState<SummaryRecording[]>(() => {
    try { return getContainer().summaryService.loadRecordings() } catch { return [] }
  })
  const [openRecordingId, setOpenRecordingId] = useState<string | null>(null)
  const [savedQuery, setSavedQuery] = useState('')
  const [renamingRecordingId, setRenamingRecordingId] = useState<string | null>(null)
  const [renameRecordingDraft, setRenameRecordingDraft] = useState('')
  const [deletedRecording, setDeletedRecording] = useState<SummaryRecording | null>(null)
  const [clearedRecordings, setClearedRecordings] = useState<SummaryRecording[] | null>(null)
  const [clearAllArmed, setClearAllArmed] = useState(false)
  const [recordingFlash, setRecordingFlash] = useState<string | null>(null)
  const clearAllTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const recordingFlashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const visibleRecordings = useMemo(() => {
    try { return getContainer().summaryService.filterRecordings(recordings, savedQuery) } catch { return recordings }
  }, [recordings, savedQuery])
  const [keyPoints, setKeyPoints] = useState('')
  const [extractingKP, setExtractingKP] = useState(false)
  const liveRef = useRef<HTMLTextAreaElement | null>(null)
  const savedHeadingRef = useRef<HTMLParagraphElement | null>(null)
  const [announce, setAnnounce] = useState('')
  const transcriptStateRef = useRef(transcript)
  transcriptStateRef.current = transcript

  // ENG-030 — recorder lives in the hook; component only renders state.
  const { listening, restarting, supported, start: hookStart, stop: hookStop, flushPending } = useSpeechRecognizer({
    recognizer: getContainer().speechRecognizer,
    lang,
    onTranscript: setTranscript,
    onError: setMicError,
    tab,
  })

  const [liveSummary, setLiveSummary] = useState('')
  const stop = useCallback(() => {
    const was = listening
    hookStop(transcriptStateRef.current)
    if (was) {
      const n = countWords(transcriptStateRef.current)
      // A11Y-035 — Stop is also the moment the silent preview becomes
      // hearable, once, as a word count (no timer spam while listening).
      setAnnounce(liveSummary.trim() ? `stopped — ${n} words captured — live preview — ${countWords(liveSummary)} words` : `stopped — ${n} words captured`)
    }
  }, [hookStop, listening, liveSummary])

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
      // ENG-032 — templates map to structured opts (standup = bulleted).
      const opts = template === 'standup' ? { format: 'bulleted' as const, type: 'key-points' as const } : undefined
      const { summary, fallback, status } = await summaryService.resolve(prefix + text.trim(), opts)
      setSummary(summary)
      setFallbackReasonText(fallback ? fallbackReason(status) : '')
      // A11Y-034 — completion is announced once (fallback notes itself).
      setAnnounce(fallback ? `${fallbackReason(status)} — summary ready in plain words — ${countWords(summary)} words` : `summary ready — ${countWords(summary)} words`)
    } finally { setBusy(false) }
  }

  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [clearArmed, setClearArmed] = useState(false)
  // FEAT-033 — single-level undo snapshot for Clear + Translate + Start.
  // Restored via one Undo button or ⌘Z / Ctrl+Z. Only one level is kept so
  // the next destructive action replaces it. Declared before `start` so
  // Start can snapshot the current draft before it wipes the transcript.
  const [undoSnap, setUndoSnap] = useState<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const undoSnapRef = useRef<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const pushUndoSnap = useCallback((snap: { transcript: string; summary: string; notesTitle: string }) => {
    undoSnapRef.current = snap
    setUndoSnap(snap)
  }, [])

  const start = useCallback(() => {
    // Every Start begins a fresh note — never append to the previous listen.
    // PROD-034 — Start wipes the draft via reset, so snapshot first: one
    // Undo click recovers a transcript typed/pasted before Start.
    if (transcript.trim() || summary.trim()) {
      pushUndoSnap({ transcript, summary, notesTitle })
    }
    clearError()
    setAnnounce('')
    flushPending()
    hookStart(() => {
      setTranscript(''); setSummary(''); setNotesTitle(''); setSavedSnap(null); setKeyPoints(''); setLiveSummary(''); setDraftRestored(false); setOpenRecordingId(null)
    })
  }, [hookStart, flushPending, clearError, transcript, summary, notesTitle, pushUndoSnap])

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
    setTranscript(''); setSummary(''); setNotesTitle(''); clearError(); setSavedSnap(null); setDraftRestored(false); setKeyPoints(''); setOpenRecordingId(null)
    setAnnounce('cleared — undo available')
  }

  // CRUD for saved recordings, through SummaryService (never the repo
  // directly, except undo restores which reuse the draft-repo pattern).
  const flashRecording = (msg: string) => {
    setRecordingFlash(msg)
    if (recordingFlashTimer.current) clearTimeout(recordingFlashTimer.current)
    recordingFlashTimer.current = setTimeout(() => setRecordingFlash(null), 4000)
  }

  const saveRecording = () => {
    if (!transcript.trim()) return
    clearError()
    try {
      const svc = getContainer().summaryService
      const title = notesTitle.trim()
      if (openRecordingId) {
        const res = svc.updateRecording(openRecordingId, {
          transcript: transcript.trim(),
          summary: summary.trim(),
          ...(title ? { title } : {}),
          template,
          lang,
        })
        if (!res.ok) { setMicError(`Couldn't save recording: ${res.error}`, null); return }
        setRecordings(res.recordings)
        flashRecording('recording updated')
        setAnnounce('recording updated')
      } else {
        const res = svc.createRecording({ transcript: transcript.trim(), summary: summary.trim(), title: title || undefined, template, lang })
        if (!res.ok) { setMicError(`Couldn't save recording: ${res.error}`, null); return }
        setRecordings(res.recordings)
        setOpenRecordingId(res.recording.id)
        flashRecording('recording saved')
        setAnnounce('recording saved')
      }
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not save recording', null) }
  }

  const openRecording = (rec: SummaryRecording) => {
    if (listening) stop()
    clearError()
    setTranscript(rec.transcript)
    setSummary(rec.summary)
    setNotesTitle(rec.title)
    setTemplate(rec.template)
    setLang(rec.lang)
    setOpenRecordingId(rec.id)
    setSavedSnap(null)
    setKeyPoints('')
    setDraftRestored(false)
    setTab('review')
    setAnnounce(`opened “${rec.title.slice(0, 40)}”`)
  }

  const renameRecording = (id: string) => {
    const name = renameRecordingDraft.trim()
    setRenamingRecordingId(null)
    if (!name) return
    try {
      const res = getContainer().summaryService.updateRecording(id, { title: name })
      if (!res.ok) { setMicError(`Couldn't rename recording: ${res.error}`, null); return }
      setRecordings(res.recordings)
      if (id === openRecordingId) setNotesTitle(name)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not rename recording', null) }
  }

  const deleteRecording = (rec: SummaryRecording) => {
    try {
      const res = getContainer().summaryService.deleteRecording(rec.id)
      if (!res.ok) { setMicError(`Couldn't delete recording: ${res.error}`, null); return }
      setRecordings(res.recordings)
      if (openRecordingId === rec.id) setOpenRecordingId(null)
      setDeletedRecording(rec)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not delete recording', null) }
  }

  const undoDeleteRecording = () => {
    const snap = deletedRecording
    if (!snap) return
    try {
      const repo = getContainer().summaryRecordingRepo
      const current = repo.loadRecordings()
      if (current.some((r) => r.id === snap.id)) { setDeletedRecording(null); return }
      const r = repo.saveRecordings([snap, ...current])
      if (!r.ok) { setMicError(`Couldn't undo delete: ${r.error}`, null); return }
      setRecordings(repo.loadRecordings())
      setDeletedRecording(null)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not undo delete', null) }
  }

  const clearAllRecordings = () => {
    if (!clearAllArmed) {
      setClearAllArmed(true)
      clearAllTimerRef.current = setTimeout(() => setClearAllArmed(false), 3000)
      return
    }
    if (clearAllTimerRef.current) clearTimeout(clearAllTimerRef.current)
    setClearAllArmed(false)
    try {
      const snapshot = recordings
      const res = getContainer().summaryService.clearAllRecordings()
      if (!res.ok) { setMicError(`Couldn't clear recordings: ${res.error}`, null); return }
      setRecordings(res.recordings)
      setOpenRecordingId(null)
      setClearedRecordings(snapshot)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not clear recordings', null) }
  }

  const undoClearAllRecordings = () => {
    const snap = clearedRecordings
    if (!snap) return
    try {
      const repo = getContainer().summaryRecordingRepo
      const current = repo.loadRecordings()
      const snapIds = new Set(snap.map((r) => r.id))
      const merged = [...snap, ...current.filter((r) => !snapIds.has(r.id))]
      const r = repo.saveRecordings(merged)
      if (!r.ok) { setMicError(`Couldn't undo clear all: ${r.error}`, null); return }
      setRecordings(merged)
      setClearedRecordings(null)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not undo clear all', null) }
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
      const { summary } = await summaryService.resolve(prompt, { type: 'key-points', format: 'bulleted' })
      setKeyPoints(summary)
      // A11Y-034 — same completion announcement for extraction.
      setAnnounce(`key points ready — ${countWords(summary)} words`)
    } finally { setExtractingKP(false) }
  }

  const pasteFromClipboard = async () => {
    // ENG-034 — clipboard reads go through the port (mockable, consistent
    // with Chat); null means blocked/unavailable.
    const text = await getContainer().clipboard.readText()
    if (text === null) {
      setMicError('Clipboard read blocked — paste manually in the review tab.', null)
      return
    }
    if (text) setTranscript((t) => (t ? `${t} ${text}` : text))
    clearError()
  }

  const openInNotebook = () => {
    window.history.pushState(null, '', '#/notebook'); window.dispatchEvent(new HashChangeEvent('hashchange'))
  }

  // ENG-033 — TextEncoder/base64 share token with one visible error path
  // (.alert.error via setMicError, matching saveAsNotebook). Clipboard
  // failures used to be silent (`void` write + swallowed saveShare).
  const handleShareLink = async () => {
    clearError()
    try {
      const bytes = new TextEncoder().encode(transcript.slice(0, 2000))
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      const token = btoa(bin)
      getContainer().summarySettingsRepo.saveShare(token)
      const ok = await getContainer().clipboard.writeText(token)
      if (!ok) {
        setMicError('Could not copy the share link — copy it manually and try again.', null)
        return
      }
      setAnnounce('share link copied')
    } catch (e: unknown) {
      setMicError(e instanceof Error ? e.message : 'Could not create share link', null)
    }
  }

  const words = React.useMemo(() => countWords(transcript), [transcript])
  const minutes = React.useMemo(() => estimateMinutes(words), [words])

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
          { id: 'saved', label: `saved (${recordings.length})`, icon: Bookmark },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" id="summary-panel-home" role="tabpanel" aria-labelledby="summary-tab-home">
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
          {recordings.length > 0 && (
            <p className="muted tiny center" style={{ marginTop: 8 }}>
              {recordings.length} saved recording{recordings.length === 1 ? '' : 's'} — <button className="link" style={{ minHeight: 0, padding: 0 }} onClick={() => setTab('saved')}>open saved</button>
            </p>
          )}
        </div>
      )}

      {tab === 'record' && (
        <div className="tab-panel" id="summary-panel-record" role="tabpanel" aria-labelledby="summary-tab-record">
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
            {liveSummary && <div className="g-summary" style={{marginTop:10}} role="region" aria-label="live summary preview"><strong>live preview</strong><p className="tiny">{liveSummary}</p></div>}
            <p className="muted tiny center">private — mic, transcript, and summary stay in this browser.</p>
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="tab-panel" id="summary-panel-review" role="tabpanel" aria-labelledby="summary-tab-review">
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
                {undoSnap && <button className="g-btn g-btn-light" onClick={undo} title="Undo start, clear, or translate — ⌘Z">Undo</button>}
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
                <button className="g-btn g-btn-light" onClick={() => void handleShareLink()}>Share link</button>
                <button className="g-btn g-btn-light" onClick={saveRecording} disabled={!transcript.trim()}>
                  {openRecordingId ? 'Update recording' : 'Save recording'}
                </button>
                <button className="g-btn g-btn-dark" onClick={() => void saveAsNotebook()} disabled={!transcript.trim()}>
                  Save to NoteBook
                </button>
              </div>
              {recordingFlash && <p className="tiny muted center" role="status" style={{ marginTop: 8 }}>{recordingFlash} — <button className="link" style={{ minHeight: 0, padding: 0 }} onClick={() => setTab('saved')}>see saved</button></p>}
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

      {tab === 'saved' && (
        <div className="tab-panel" id="summary-panel-saved" role="tabpanel" aria-labelledby="summary-tab-saved">
          <div className="g-panel" style={{ maxWidth: 760, margin: '0 auto' }}>
            <div className="g-panel-head spread">
              <h2>Saved recordings ({visibleRecordings.length})</h2>
              <div className="g-sources-tools">
                <input
                  value={savedQuery}
                  onChange={(e) => setSavedQuery(e.target.value)}
                  placeholder="Search saved"
                  aria-label="Search saved recordings"
                  className="g-input g-input-sm"
                  style={{ width: 160 }}
                />
                {recordings.length > 0 && (
                  <button className="g-btn g-btn-text g-btn-small" aria-pressed={clearAllArmed} onClick={clearAllRecordings}>
                    {clearAllArmed ? 'Tap again to clear all' : 'clear all'}
                  </button>
                )}
              </div>
            </div>
            {error && (
              <div className="alert error" role="alert" style={{ marginBottom: 12 }}>
                <div>{error}</div>
                <div className="tiny" style={{ marginTop: 6 }}>{micRecoveryHint(errorCode)}</div>
              </div>
            )}
            <div className="g-list">
              {visibleRecordings.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><Bookmark size={22} aria-hidden="true" /></div>
                  <p className="empty-title">{savedQuery.trim() ? 'no recordings match' : 'no saved recordings yet'}</p>
                  <p className="empty-sub">{savedQuery.trim() ? 'try a different search.' : 'record something, then save it here to find it again.'}</p>
                  {!savedQuery.trim() && <button className="g-btn g-btn-dark" onClick={() => setTab('record')}>start recording</button>}
                </div>
              )}
              {visibleRecordings.map((rec) => (
                <article key={rec.id} className="g-row">
                  {renamingRecordingId === rec.id ? (
                    <div>
                      <input
                        value={renameRecordingDraft}
                        onChange={(e) => setRenameRecordingDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') renameRecording(rec.id)
                          if (e.key === 'Escape') setRenamingRecordingId(null)
                        }}
                        className="g-input"
                        style={{ minHeight: 44 }}
                        aria-label="Recording title"
                        autoFocus
                      />
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <button className="g-btn g-btn-light g-btn-small" onClick={() => renameRecording(rec.id)}>Save</button>
                        <button className="g-btn g-btn-text g-btn-small" onClick={() => setRenamingRecordingId(null)}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="g-row-top">
                        <strong>{rec.title}</strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="g-x" onClick={() => { setRenamingRecordingId(rec.id); setRenameRecordingDraft(rec.title) }} aria-label={`Rename ${rec.title}`}><Pencil size={14} aria-hidden="true" /></button>
                          <button className="g-x" onClick={() => deleteRecording(rec)} aria-label={`Delete ${rec.title}`}><Trash2 size={14} aria-hidden="true" /></button>
                        </div>
                      </div>
                      {rec.summary && <p className="g-row-summary">{rec.summary.slice(0, 200)}</p>}
                      <p className="g-row-body">{rec.transcript.slice(0, 240)}</p>
                      <div className="g-row-meta">
                        {new Date(rec.createdAt).toLocaleDateString()} • {countWords(rec.transcript)} words • {rec.template}{rec.id === openRecordingId ? ' • open now' : ''} • <button className="link" onClick={() => openRecording(rec)} aria-label={`Open ${rec.title}`} style={{ minHeight: 0, padding: 0 }}>open</button>
                      </div>
                    </>
                  )}
                </article>
              ))}
            </div>
            {deletedRecording && (
              <div className="saved-flash" role="status" aria-live="polite" style={{ marginTop: 12 }}>
                deleted “{deletedRecording.title.slice(0, 40)}” — <button className="link" onClick={undoDeleteRecording} style={{ minHeight: 0, padding: 0 }}>undo</button>
              </div>
            )}
            {clearedRecordings && clearedRecordings.length > 0 && (
              <div className="saved-flash" role="status" aria-live="polite" style={{ marginTop: 12 }}>
                cleared {clearedRecordings.length} recordings — <button className="link" onClick={undoClearAllRecordings} style={{ minHeight: 0, padding: 0 }}>undo</button>
              </div>
            )}
            <p className="muted tiny center">Stored locally — private.</p>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" id="summary-panel-stats" role="tabpanel" aria-labelledby="summary-tab-stats">
          <StatsPanel
            stats={[
              { label: 'words captured', value: words },
              { label: 'est. talk time', value: `${minutes} min` },
              { label: 'status', value: listening ? 'live' : 'idle' },
              { label: 'summary', value: summary ? 'ready' : '—' },
              { label: 'saved recordings', value: recordings.length },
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
