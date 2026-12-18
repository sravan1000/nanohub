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
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import { UNDO_WINDOW_MS } from '../../domain/entities/undoWindow'
import { TRANSCRIPT_MAX_CHARS } from '../../domain/services/SummaryService'
import { userFacingError } from '../../domain/entities/fallbackReason'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import CreateButton from '../components/CreateButton'
import { useToast, crudToastText } from '../components/Toast'
import { getContainer } from '../../application/container'
import { countWords, micRecoveryHint, recordingMarkdown, type MicErrorCode } from '../../domain/services/summaryHelpers'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type SortSpec } from '../../domain/services/dateRange'
import { DateSeg, ExportMenu, SearchField, SortSelect, SortTh, type DateChip } from '../components/ListTools'
import { fallbackReason } from '../../domain/entities/fallbackReason'
import type { SummaryDraft } from '../../domain/ports/ISummaryDraftRepository'
import type { SummaryRecording } from '../../domain/entities/SummaryRecording'
import { useSpeechRecognizer } from '../../application/hooks/useSpeechRecognizer'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField } from '@mui/material'
import { Bookmark, FileText, Mic, Square } from 'lucide-react'

interface Props {
  onOpenApp: (id: AppId) => void
}

// CRIT-075/076 — home + stats tabs retired (status/duplication live on
// record/saved; counts live on the common reports page).
type Tab = 'record' | 'review' | 'saved'

const SUMMARY_TABS: Tab[] = ['record', 'review', 'saved']

export default function NanoSummary({ onOpenApp }: Props) {
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'summary')!
  // CRIT-039 — reopen on the tab you left (validated against this app's ids).
  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().summaryTab
      return saved && (SUMMARY_TABS as string[]).includes(saved) ? (saved as Tab) : 'record'
    } catch {
      return 'record'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ summaryTab: tab }) } catch { /* place-keeping is best-effort */ }
  }, [tab])
  // Restore a saved listen draft through the container port, never directly
  // from localStorage in the component.
  const initialDraft = useRef<SummaryDraft | null>(null)
  if (initialDraft.current === null) {
    try { initialDraft.current = getContainer().summaryDraftRepo.loadDraft() } catch { initialDraft.current = null }
  }
  const [lang, setLang] = useState(() => { try { return getContainer().summarySettingsRepo.loadLang() } catch { return 'en-US' } })
  useEffect(() => { try { getContainer().summarySettingsRepo.saveLang(lang) } catch {} }, [lang])
  const [transcript, setTranscript] = useState(() => initialDraft.current?.transcript ?? '')
  // CRIT-035 — every transcript entry surface goes through this one
  // named cap; over-cap input is announced, never silently cut.
  const [trimNotice, setTrimNotice] = useState(false)
  const applyTranscript = (next: string) => {
    if (next.length > TRANSCRIPT_MAX_CHARS) {
      setTranscript(next.slice(0, TRANSCRIPT_MAX_CHARS))
      setTrimNotice(true)
    } else {
      setTranscript(next)
      setTrimNotice(false)
    }
  }
  const [summary, setSummary] = useState(() => initialDraft.current?.summary ?? '')
  const [template, setTemplate] = useState<'free' | 'standup' | 'idea' | '1:1'>(() => {
    try {
      const saved = getContainer().summarySettingsRepo.loadTemplate()
      return (['free', 'standup', 'idea', '1:1'] as const).includes(saved as never) ? (saved as 'free' | 'standup' | 'idea' | '1:1') : 'free'
    } catch { return 'free' }
  })
  useEffect(() => { try { getContainer().summarySettingsRepo.saveTemplate(template) } catch {} }, [template])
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
  // CRIT-067 — clear-all confirms via Dialog like every other app
  // (the two-tap arm was summary's private friction pattern).
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [recordingFlash, setRecordingFlash] = useState<string | null>(null)
  const recordingFlashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Back-office list controls: sort + inclusive date range over createdAt.
  const [savedSort, setSavedSort] = useState<SortSpec>({ key: 'date', dir: 'desc' })
  const [dateChip, setDateChip] = useState<DateChip>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const applyDatePreset = (preset: 'all' | 'today' | 'yesterday' | 'last7') => {
    const range = dateRangePreset(preset)
    setDateFrom(range.from ?? '')
    setDateTo(range.to ?? '')
    setDateChip(preset)
  }
  // Recording detail (opened from the saved list): transcript / summary /
  // action items in separate tabs, each editable, saved via the service.
  const [selectedRecordingId, setSelectedRecordingId] = useState<string | null>(null)
  const [detailTitle, setDetailTitle] = useState('')
  const [detailTranscript, setDetailTranscript] = useState('')
  const [detailSummary, setDetailSummary] = useState('')
  const [detailActions, setDetailActions] = useState('')
  const [regenerating, setRegenerating] = useState(false)
  // Dirty tracking: baseline = last saved/opened values. Save changes only
  // appears when a field actually differs — clean details ask for nothing.
  // CRIT-018 — this baseline reconciles background worker fills against
  // typing (generation-time), unlike the notebook detail's saved-baseline
  // dirty tracking (save-time): different jobs, deliberately separate.
  const [detailBaseline, setDetailBaseline] = useState({ title: '', transcript: '', summary: '', actions: '' })
  const isDetailDirty =
    detailTitle.trim() !== detailBaseline.title.trim() ||
    detailTranscript.trim() !== detailBaseline.transcript.trim() ||
    detailSummary.trim() !== detailBaseline.summary.trim() ||
    detailActions.trim() !== detailBaseline.actions.trim()
  // Recordings currently being processed by the insights worker.
  const [generatingIds, setGeneratingIds] = useState<ReadonlySet<string>>(new Set())
  const selectedRecording = selectedRecordingId ? recordings.find((r) => r.id === selectedRecordingId) ?? null : null
  const visibleRecordings = useMemo(() => {
    let list: SummaryRecording[]
    try { list = getContainer().summaryService.filterRecordings(recordings, savedQuery) } catch { list = recordings }
    list = list.filter((r) => withinDateRange(r.createdAt, { from: dateFrom, to: dateTo }))
    return sortItems(list, savedSort, (r) => r.createdAt, (r) => r.title, (r) => countWords(r.transcript))
  }, [recordings, savedQuery, savedSort, dateFrom, dateTo])
  // CRIT-037 — bound mounted recording rows (reveal 100 at a time, notebook parity).
  const [recReveal, setRecReveal] = useState(100)
  useEffect(() => { setRecReveal(100) }, [savedQuery, dateFrom, dateTo])
  // CRIT-047 — another tab's writes refresh this list without reload;
  // detail/draft state derives from the list and heals by id.
  useEffect(() => {
    const onStorage = () => {
      try { setRecordings(getContainer().summaryService.loadRecordings()) } catch { /* keep current list */ }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const shownRecordings = visibleRecordings.slice(0, recReveal)
  const [keyPoints, setKeyPoints] = useState('')
  const [extractingKP, setExtractingKP] = useState(false)
  const liveRef = useRef<HTMLTextAreaElement | null>(null)
  const savedHeadingRef = useRef<HTMLParagraphElement | null>(null)
  const [announce, setAnnounce] = useState('')
  const transcriptStateRef = useRef(transcript)
  useEffect(() => { transcriptStateRef.current = transcript })

  // ENG-030 — recorder lives in the hook; component only renders state.
  const { listening, restarting, supported, start: hookStart, stop: hookStop, flushPending } = useSpeechRecognizer({
    recognizer: getContainer().speechRecognizer,
    lang,
    onTranscript: applyTranscript,
    onError: setMicError,
    tab,
    // Silence auto-stop ends the listen like a meeting ending: save it in
    // the background exactly like pressing Stop & save.
    onSilenceStop: (finalText) => {
      const text = finalText.trim() ? finalText : transcriptStateRef.current
      transcriptStateRef.current = text
      saveCurrentListen(text)
    },
  })

  // Open a saved recording into the detail view (saved tab, sub-tabs).
  // Loads fresh from the service so toasts/background writes are reflected.
  const openRecordingById = (id: string) => {
    if (listening) hookStop(transcriptStateRef.current)
    let rec: SummaryRecording | undefined
    try { rec = getContainer().summaryService.getRecording(id) } catch { rec = undefined }
    if (!rec) {
      notify('error', 'Recording not found — it may have been deleted')
      return
    }
    clearError()
    setSavedSnap(null)
    setKeyPoints('')
    setSelectedRecordingId(rec.id)
    setDetailTitle(rec.title)
    setDetailTranscript(rec.transcript)
    setDetailSummary(rec.summary)
    setDetailActions(rec.actionItems ?? '')
    setDetailBaseline({ title: rec.title, transcript: rec.transcript, summary: rec.summary, actions: rec.actionItems ?? '' })
    setTab('saved')
    setAnnounce(`opened “${rec.title.slice(0, 40)}”`)
  }

  // Save-time worker: after a recording lands, fill any missing summary +
  // action items from its transcript (service), persist, announce once.
  const generateInsightsInBackground = async (savedId: string, force = false) => {
    setGeneratingIds((prev) => new Set(prev).add(savedId))
    try {
      const svc = getContainer().summaryService
      const res = await svc.generateRecordingInsights(savedId, { force })
      if (!res.ok || !res.recording) return
      setRecordings(svc.loadRecordings())
      if (savedId === selectedRecordingId) {
        const rec = res.recording
        // Refresh only fields untouched since generation started — never
        // overwrite something the user typed while the worker ran.
        setDetailTitle((cur) => (cur === detailTitle ? rec.title : cur))
        setDetailTranscript((cur) => (cur === detailTranscript ? rec.transcript : cur))
        setDetailSummary((cur) => (cur === detailSummary ? rec.summary : cur))
        setDetailActions((cur) => (cur === detailActions ? (rec.actionItems ?? '') : cur))
        setDetailBaseline((prev) => ({
          title: detailTitle === prev.title ? rec.title : prev.title,
          transcript: detailTranscript === prev.transcript ? rec.transcript : prev.transcript,
          summary: detailSummary === prev.summary ? rec.summary : prev.summary,
          actions: detailActions === prev.actions ? (rec.actionItems ?? '') : prev.actions,
        }))
      }
      if (res.generated) notify('updated', 'recording updated — summary & action items ready')
    } catch { /* background generation is best-effort; the recording itself is saved */ }
    finally {
      setGeneratingIds((prev) => { const next = new Set(prev); next.delete(savedId); return next })
    }
  }

  const [liveSummary, setLiveSummary] = useState('')
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [clearArmed, setClearArmed] = useState(false)
  // FEAT-033 — single-level undo snapshot for Clear + Translate + Start.
  // Restored via one Undo button or ⌘Z / Ctrl+Z. Only one level is kept so
  // the next destructive action replaces it. Declared before `stop`/`start`
  // so both can snapshot the draft before wiping it for a fresh surface.
  const [undoSnap, setUndoSnap] = useState<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const undoSnapRef = useRef<{ transcript: string; summary: string; notesTitle: string } | null>(null)
  const pushUndoSnap = useCallback((snap: { transcript: string; summary: string; notesTitle: string }) => {
    undoSnapRef.current = snap
    setUndoSnap(snap)
  }, [])

  // Save the current listen as a recording, then hand back a blank surface.
  // Shared by Stop & save and the record tab's Save meeting button (the
  // latter rescues listens the mic already stopped on its own — silence
  // auto-stop or a tab switch — where no Stop button exists anymore).
  // A failed save keeps the transcript in place (never wiped, announced).
  const saveCurrentListen = useCallback((textOverride?: string) => {
    const raw = textOverride ?? transcriptStateRef.current
    const text = raw.trim()
    const n = countWords(raw)
    if (!text) {
      setAnnounce(`stopped — ${n} words captured`)
      return false
    }
    pushUndoSnap({ transcript: raw, summary, notesTitle })
    clearError()
    try {
      const svc = getContainer().summaryService
      const title = notesTitle.trim()
      let savedId = ''
      if (openRecordingId) {
        const res = svc.updateRecording(openRecordingId, { transcript: text, summary: summary.trim(), ...(title ? { title } : {}), template, lang })
        if (!res.ok) {
          setMicError(`Couldn't save recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null)
          setAnnounce(`stopped — ${n} words captured — saving failed, your text is still here`)
          return false
        }
        setRecordings(res.recordings)
        savedId = openRecordingId
      } else {
        const res = svc.createRecording({ transcript: text, summary: summary.trim(), title: title || undefined, template, lang })
        if (!res.ok) {
          setMicError(`Couldn't save recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null)
          setAnnounce(`stopped — ${n} words captured — saving failed, your text is still here`)
          return false
        }
        setRecordings(res.recordings)
        savedId = res.recording.id
      }
      notify('created', 'meeting recorded', {
        actionLabel: 'View',
        onAction: () => openRecordingById(savedId),
      })
      setAnnounce(`meeting recorded — ${n} words`)
      setTranscript(''); setSummary(''); setNotesTitle(''); setKeyPoints(''); setLiveSummary('')
      setSavedSnap(null); setDraftRestored(false); setOpenRecordingId(null)
      if (tab === 'record') window.setTimeout(() => liveRef.current?.focus(), 0)
      void generateInsightsInBackground(savedId)
      return true
    } catch (e: unknown) {
      setMicError(e instanceof Error ? e.message : 'Could not save recording', null)
      setAnnounce(`stopped — ${n} words captured — saving failed, your text is still here`)
      return false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary, notesTitle, template, lang, openRecordingId, tab, notify, pushUndoSnap, clearError, setMicError])

  // Stop = save + fresh surface. hookStop returns the flushed final
  // transcript so the last interim words are saved too, not lost to a
  // stale ref. Only an explicit Stop saves — tab-leave/unmount stop the
  // mic in the hook without saving.
  const stop = useCallback(() => {
    const was = listening
    const finalText = hookStop(transcriptStateRef.current)
    transcriptStateRef.current = finalText
    if (was) saveCurrentListen(finalText)
  }, [hookStop, listening, saveCurrentListen])

  // Persist an in-progress listen through the container draft repository so
  // switching tabs or reloading never destroys the captured transcript.
  // CRIT-027 — a failed save is shown, never silently swallowed: the words
  // stay on screen while this tab is open, but they are NOT saved.
  const [draftError, setDraftError] = useState('')
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const { summaryDraftRepo } = getContainer()
        if (transcript.trim() || summary.trim() || notesTitle.trim()) {
          const res = summaryDraftRepo.saveDraft({ transcript, summary, notesTitle })
          setDraftError(res.ok ? '' : 'couldn’t save your draft — this device storage may be full. your words stay here while this tab is open, but they are not saved yet.')
        } else {
          summaryDraftRepo.clearDraft()
          setDraftError('')
        }
      } catch { /* storage unavailable — draftError stays as-is */ }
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
      notify('created', crudToastText('created', 'note', title))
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
    notify('restored', 'draft restored')
  }, [notify])

  // CREATE entry point (app bar + page heads): a blank recording surface,
  // with the previous draft kept one Undo away.
  const startNewRecording = () => {
    if (listening) stop()
    const hadDraft = Boolean(transcript.trim() || summary.trim() || notesTitle.trim())
    if (hadDraft) pushUndoSnap({ transcript, summary, notesTitle })
    clearError()
    setTranscript(''); setSummary(''); setNotesTitle(''); setKeyPoints(''); setLiveSummary('')
    setSavedSnap(null); setDraftRestored(false); setOpenRecordingId(null)
    setTab('record')
    setAnnounce('new recording')
    if (hadDraft) {
      notify('info', 'new recording started — previous draft cleared', { actionLabel: 'Undo', onAction: () => undo() })
    } else {
      notify('info', 'new recording — press Start listening, or paste text in review')
    }
    window.setTimeout(() => liveRef.current?.focus(), 0)
  }

  // Every mic/write failure also announces as a toast (inline alert keeps
  // the recovery hint); deduped so repeated identical errors don't stack.
  const summaryErrorToastRef = useRef('')
  useEffect(() => {
    if (error && error !== summaryErrorToastRef.current) {
      summaryErrorToastRef.current = error
      notify('error', error)
    } else if (!error) summaryErrorToastRef.current = ''
  }, [error, notify])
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
      notify('updated', 'transcript translated to English', { actionLabel: 'Undo', onAction: () => undo() })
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
    // UX-034 — clear() was the one wipe path that left the live-summary
    // preview behind, showing a stale preview over a blank record tab.
    setTranscript(''); setSummary(''); setNotesTitle(''); clearError(); setSavedSnap(null); setDraftRestored(false); setKeyPoints(''); setLiveSummary(''); setOpenRecordingId(null)
    setAnnounce('cleared — undo available')
    notify('deleted', 'draft cleared', { actionLabel: 'Undo', onAction: () => undo() })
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
          ...(keyPoints.trim() ? { actionItems: keyPoints.trim() } : {}),
          ...(title ? { title } : {}),
          template,
          lang,
        })
        if (!res.ok) { setMicError(`Couldn't save recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
        setRecordings(res.recordings)
        flashRecording('recording updated')
        setAnnounce('recording updated')
        notify('updated', crudToastText('updated', 'recording', title || undefined))
        void generateInsightsInBackground(openRecordingId)
      } else {
        const res = svc.createRecording({ transcript: transcript.trim(), summary: summary.trim(), title: title || undefined, actionItems: keyPoints.trim() || undefined, template, lang })
        if (!res.ok) { setMicError(`Couldn't save recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
        setRecordings(res.recordings)
        setOpenRecordingId(res.recording.id)
        flashRecording('recording saved')
        setAnnounce('recording saved')
        notify('created', crudToastText('created', 'recording', res.recording.title))
        void generateInsightsInBackground(res.recording.id)
      }
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not save recording', null) }
  }

  // Detail-view writes: every field editable, saved through the service,
  // then the background worker fills any summary/action gaps.
  const saveDetailChanges = () => {
    if (!selectedRecording) return
    try {
      const res = getContainer().summaryService.updateRecording(selectedRecording.id, {
        transcript: detailTranscript.trim(),
        summary: detailSummary.trim(),
        actionItems: detailActions.trim(),
        ...(detailTitle.trim() ? { title: detailTitle.trim() } : {}),
      })
      if (!res.ok) { setMicError(`Couldn't save recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      setDetailBaseline({ title: detailTitle.trim(), transcript: detailTranscript.trim(), summary: detailSummary.trim(), actions: detailActions.trim() })
      notify('updated', crudToastText('updated', 'recording', detailTitle.trim() || selectedRecording.title))
      void generateInsightsInBackground(selectedRecording.id)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not save recording', null) }
  }

  // PROD-035 — duplicate-save guard: in-flight ids block re-entry, and a
  // successful save's fingerprint (id + updatedAt + transcript length)
  // keeps both Save-to-notes buttons disabled until the recording changes.
  const [savingNoteIds, setSavingNoteIds] = useState<ReadonlySet<string>>(new Set())
  const [savedNotePrints, setSavedNotePrints] = useState<ReadonlySet<string>>(new Set())
  const savingNoteRef = useRef<Set<string>>(new Set())
  const notePrint = (rec: SummaryRecording) => `${rec.id}@${rec.updatedAt}#${rec.transcript.length}`

  const saveRecordingToNotes = async (rec: SummaryRecording) => {
    if (savingNoteRef.current.has(rec.id)) return
    savingNoteRef.current.add(rec.id)
    setSavingNoteIds((prev) => new Set(prev).add(rec.id))
    try {
      const { journalService } = getContainer()
      const { ok, error } = await journalService.createEntry({ title: rec.title, content: rec.transcript, summary: rec.summary ?? '' })
      if (!ok) {
        notify('error', `Couldn't save to notes${error ? `: ${userFacingError(error)}` : ''}`)
        return
      }
      setSavedNotePrints((prev) => new Set(prev).add(notePrint(rec)))
      notify('created', crudToastText('created', 'note', rec.title), { actionLabel: 'open notebook', onAction: () => onOpenApp('notebook') })
    } catch (e: unknown) {
      notify('error', `Couldn't save to notes: ${userFacingError(e instanceof Error ? e.message : String(e))}`)
    } finally {
      savingNoteRef.current.delete(rec.id)
      setSavingNoteIds((prev) => { const next = new Set(prev); next.delete(rec.id); return next })
    }
  }

  // CRIT-044 — recordings egress parity (notebook/chat export): one
  // recording as Markdown, all recordings as JSON.
  const exportRecording = (rec: SummaryRecording) => {
    const date = new Date().toISOString().slice(0, 10)
    const safe = rec.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 50) || 'untitled'
    getContainer().chatShare.downloadText(`recording-${date}-${safe.slice(0, 24)}.md`, recordingMarkdown(rec), 'text/markdown')
    notify('info', `recording “${rec.title.slice(0, 40)}” exported`)
  }

  const exportAllRecordings = () => {
    const date = new Date().toISOString().slice(0, 10)
    getContainer().chatShare.downloadText(`summary-recordings-${date}.json`, JSON.stringify(recordings, null, 2), 'application/json')
    notify('info', `${recordings.length} recording${recordings.length === 1 ? '' : 's'} exported`)
  }

  const regenerateDetail = async () => {
    if (!selectedRecording || regenerating) return
    setRegenerating(true)
    try {
      await generateInsightsInBackground(selectedRecording.id, true)
    } finally {
      setRegenerating(false)
    }
  }

  const renameRecording = (id: string) => {
    const name = renameRecordingDraft.trim()
    setRenamingRecordingId(null)
    if (!name) return
    try {
      const res = getContainer().summaryService.updateRecording(id, { title: name })
      if (!res.ok) { setMicError(`Couldn't rename recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      if (id === openRecordingId) setNotesTitle(name)
      notify('updated', `recording renamed — “${name.slice(0, 40)}”`)
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not rename recording', null) }
  }

  const deleteRecording = (rec: SummaryRecording) => {
    try {
      const res = getContainer().summaryService.deleteRecording(rec.id)
      if (!res.ok) { setMicError(`Couldn't delete recording${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      if (openRecordingId === rec.id) setOpenRecordingId(null)
      if (selectedRecordingId === rec.id) setSelectedRecordingId(null)
      setDeletedRecording(rec)
      notify('deleted', crudToastText('deleted', 'recording', rec.title), {
        actionLabel: 'Undo',
        onAction: () => undoRecordingRef.current(),
      })
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not delete recording', null) }
  }

  const undoDeleteRecording = () => {
    const snap = deletedRecording
    if (!snap) return
    try {
      const res = getContainer().summaryService.restoreRecordings([snap])
      if (!res.ok) { setMicError(`Couldn't undo delete${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      setDeletedRecording(null)
      notify('restored', crudToastText('restored', 'recording', snap.title))
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not undo delete', null) }
  }

  const clearAllRecordings = () => {
    try {
      const snapshot = recordings
      const res = getContainer().summaryService.clearAllRecordings()
      if (!res.ok) { setMicError(`Couldn't clear recordings${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      setOpenRecordingId(null)
      setClearedRecordings(snapshot)
      notify('deleted', crudToastText('deleted', `${snapshot.length} recording${snapshot.length === 1 ? '' : 's'}`), {
        actionLabel: 'Undo',
        onAction: () => undoClearAllRef.current(),
      })
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not clear recordings', null) }
  }

  const undoClearAllRecordings = () => {
    const snap = clearedRecordings
    if (!snap) return
    try {
      const res = getContainer().summaryService.restoreRecordings(snap)
      if (!res.ok) { setMicError(`Couldn't undo clear all${res.error ? `: ${userFacingError(res.error)}` : ''}`, null); return }
      setRecordings(res.recordings)
      setClearedRecordings(null)
      notify('restored', crudToastText('restored', `${snap.length} recording${snap.length === 1 ? '' : 's'}`))
    } catch (e: unknown) { setMicError(e instanceof Error ? e.message : 'Could not undo clear all', null) }
  }

  // Toast Undo actions fire after their render — call the latest handlers
  // (they read the post-delete snapshots), never a stale closure.
  const undoRecordingRef = useRef(undoDeleteRecording)
  const undoClearAllRef = useRef(undoClearAllRecordings)
  useEffect(() => {
    undoRecordingRef.current = undoDeleteRecording
    undoClearAllRef.current = undoClearAllRecordings
  })

  // CRIT-042 — snapshots expire on UNDO_WINDOW_MS, the toast's clock.
  useEffect(() => {
    if (!deletedRecording) return
    const t = setTimeout(() => setDeletedRecording(null), UNDO_WINDOW_MS)
    return () => clearTimeout(t)
  }, [deletedRecording])
  useEffect(() => {
    if (!clearedRecordings) return
    const t = setTimeout(() => setClearedRecordings(null), UNDO_WINDOW_MS)
    return () => clearTimeout(t)
  }, [clearedRecordings])

  // Hand the saved note to Nano Chat to improve it there.
  const [handoffSent, setHandoffSent] = useState(false)
  const sendToChat = () => {
    if (!savedSnap) return
    try {
      getContainer().summarySettingsRepo.saveHandoff({ text: `Improve this note: ${savedSnap.content}\n\nsummary: ${savedSnap.summary}`, from: 'summary' })
    } catch { /* storage unavailable — chat opens with an empty box */ }
    setHandoffSent(true); window.setTimeout(() => setHandoffSent(false), 4000)
    notify('info', 'note sent to Nano Chat — it is in the message box')
    // CRIT-021 — navigate through the shell callback (atomic setView + hash),
    // never pushState + a synthetic hashchange event.
    onOpenApp('chat')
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
      setMicError('Clipboard read blocked — paste manually into the transcript below.', null)
      return
    }
    if (text) applyTranscript(transcript ? `${transcript} ${text}` : text)
    clearError()
  }

  const openInNotebook = () => {
    onOpenApp('notebook')
  }

  const words = React.useMemo(() => countWords(transcript), [transcript])

  // PERF-029 — latest transcript via ref so the 8s interval survives
  // continuous interim results instead of restarting on every keystroke.
  const transcriptRef = useRef(transcript)
  useEffect(() => { transcriptRef.current = transcript })
  // CRIT-017 — never re-resolve the same preview text twice.
  const lastPreviewRef = useRef('')
  const enoughWords = words >= 100
  useEffect(() => {
    if (!listening || !enoughWords) return
    const t = setInterval(async () => {
      const previewText = transcriptRef.current.slice(0, 3000)
      if (previewText === lastPreviewRef.current) return
      lastPreviewRef.current = previewText
      try {
        const { summaryService } = getContainer()
        const { summary } = await summaryService.resolve(previewText)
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
      <p className="sr-only" role="status">{announce}</p>

      <AppTabs
        ariaLabel="summary sections"
        storageId="summary"
        title={appInfo.title}
        createButton={<CreateButton label="New recording" shortLabel="New" onClick={startNewRecording} ariaLabel="Create a new recording" />}
        helpButton={<AppHelp app={appInfo} />}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'record', label: 'record', icon: Mic },
          { id: 'review', label: 'review', icon: FileText },
          { id: 'saved', label: `saved (${recordings.length})`, icon: Bookmark },
        ]}
      >

      {tab === 'record' && (
        <div className="tab-panel" id="summary-panel-record" role="tabpanel" aria-labelledby="summary-tab-record">
          <div className="g-panel bo-panel">
            <div className="bo-pagehead">
              <div>
                <h2>new recording</h2>
                <p>press start listening, talk, then stop &amp; save — your meeting records itself.</p>
              </div>
            </div>
            <div className="summary-controls">
              {!listening ? (
                <Button variant="contained" className="g-ask-btn" onClick={() => void start()} disabled={!supported}><Mic size={16} aria-hidden="true" style={{ verticalAlign: -3, marginRight: 6 }} /> Start listening</Button>
              ) : (
                <Button variant="contained" color="error" className="g-ask-btn g-ask-btn-danger" onClick={stop}><Square size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 6 }} /> Stop &amp; save</Button>
              )}
              <span className="pill pill-soft"><span className={listening && !restarting ? 'waveform waveform-live' : 'waveform'} aria-hidden="true"><span /><span /><span /><span /><span /></span> {restarting ? 'restarting…' : listening ? 'live' : 'idle'} {listening ? <span aria-hidden="true">{words>0 ? `${words}w` : '0w'}</span> : ''}</span>
              {!supported && <span className="muted tiny">no mic support in this browser — paste a transcript below instead.</span>}
              {!listening && transcript.trim() && (
                <Button variant="outlined" className="g-btn bo-save-btn" onClick={() => saveCurrentListen()}>Save meeting</Button>
              )}
            </div>

            <div style={{display:'flex',gap:8,alignItems:'center',marginTop:8}}>
              <label className="tiny muted">language</label>
              <TextField select size="small" value={lang} onChange={(e)=>setLang(e.target.value)} style={{width:'auto'}} slotProps={{ select: { 'aria-label': "Speech language" } }}>
                <MenuItem value="en-US">English (US)</MenuItem>
                <MenuItem value="en-IN">English (IN)</MenuItem>
                <MenuItem value="hi-IN">Hindi</MenuItem>
                <MenuItem value="es-ES">Spanish</MenuItem>
                <MenuItem value="fr-FR">French</MenuItem>
              </TextField>
            </div>
            <div className="g-chips" style={{ alignItems: 'center' }}>
              <span className="tiny muted">template</span>
              <Button variant="outlined" className="g-chip" onClick={() => { if (!notesTitle.trim()) setNotesTitle('Team standup'); setTemplate('standup') }} aria-pressed={template === 'standup'}>standup</Button>
              <Button variant="outlined" className="g-chip" onClick={() => { if (!notesTitle.trim()) setNotesTitle('Idea capture'); setTemplate('idea') }} aria-pressed={template === 'idea'}>idea capture</Button>
              <Button variant="outlined" className="g-chip" onClick={() => { if (!notesTitle.trim()) setNotesTitle('Quick 1:1'); setTemplate('1:1') }} aria-pressed={template === '1:1'}>1:1</Button>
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
            <TextField
              multiline
              fullWidth
              id="live-transcript"
              inputRef={liveRef}
              value={transcript}
              onChange={(e) => applyTranscript(e.target.value)}
              rows={5}
              placeholder={listening ? 'listening…' : 'what you say shows up here as you speak'}
              aria-live={listening ? 'off' : 'polite'}
            />
            {trimNotice && transcript.length >= TRANSCRIPT_MAX_CHARS && <p className="tiny muted" role="status" style={{ marginTop: 8 }}>trimmed to {TRANSCRIPT_MAX_CHARS.toLocaleString()} characters — the rest didn&apos;t fit.</p>}
            {words > 0 && <p className="muted tiny" style={{ marginTop: 10 }}><span aria-hidden="true">{words} words captured{draftRestored ? ' (draft restored)' : ''}{listening ? ' …hearing' : ''}</span>{!listening && <span className="sr-only"> — {words} words captured</span>}</p>}
            <div className="g-actions">
                <Button variant="text" className="g-btn g-btn-text" onClick={() => void pasteFromClipboard()}>Paste from clipboard</Button>
                <Button
                  variant="text"
                  className="g-btn g-btn-text"
                  component="label"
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
                        if (t.trim()) applyTranscript(transcript ? `${transcript} ${t}` : t)
                        clearError()
                      } catch {
                        setMicError('Could not read that file', null)
                      }
                      e.target.value = ''
                    }}
                  />
                </Button>
            </div>
            {liveSummary && <div className="g-summary" style={{marginTop:10}} role="region" aria-label="live summary preview"><strong>live preview</strong><p className="tiny">{liveSummary}</p></div>}
          </div>
        </div>
      )}

      {tab === 'review' && (
        <div className="tab-panel" id="summary-panel-review" role="tabpanel" aria-labelledby="summary-tab-review">
          <div className="g-grid summary-grid" style={{ marginTop: 0 }}>
            <div className="g-panel bo-panel-wide">
              <div className="g-panel-head">
                <h2>transcript</h2>
                <span>{transcript ? `${words} words` : 'paste or speak'}</span>
              </div>
              <TextField
                multiline
                fullWidth
                id="review-transcript"
                value={transcript}
                onChange={(e) => applyTranscript(e.target.value)}
                rows={9}
                placeholder="Speak here — or paste a Zoom/Teams transcript, email thread, or meeting notes…"
               
               slotProps={{ input: { 'aria-label': "Transcript" } }} />
              {trimNotice && transcript.length >= TRANSCRIPT_MAX_CHARS && <p className="tiny muted" role="status" style={{ marginTop: 8 }}>trimmed to {TRANSCRIPT_MAX_CHARS.toLocaleString()} characters — the rest didn&apos;t fit.</p>}
              {draftError && <div className="alert error" role="alert" style={{ marginTop: 10 }}>{draftError}</div>}
              <div className="g-actions">
                <Button variant="contained" className="g-btn g-btn-dark" onClick={summarizeNow} disabled={busy || !transcript.trim()}>
                  {busy ? 'Summarizing…' : 'Summarize'}
                </Button>
                <Button variant="text" className="g-btn g-btn-text" onClick={() => void translate()} disabled={!transcript}>{busy ? '…' : 'Translate'}</Button>
                {undoSnap && <Button variant="text" className="g-btn g-btn-text" onClick={undo} title="Undo start, clear, or translate — ⌘Z">Undo</Button>}
                <Button variant="text" className="g-btn g-btn-text" onClick={() => void extractKeyPoints()} disabled={extractingKP || !transcript.trim()}>
                  {extractingKP ? 'Extracting…' : 'Extract key points'}
                </Button>
                <Button variant="text" className="g-btn g-btn-text" onClick={clear} disabled={!transcript}>Clear</Button>
              </div>
            </div>

            <div className="g-panel bo-panel-wide">
              <div className="g-panel-head">
                <h2>notes + summary</h2>
                <span>on this device</span>
              </div>

              <label className="g-label">save as note title</label>
              <TextField fullWidth value={notesTitle} onChange={(e) => setNotesTitle(e.target.value)} placeholder="e.g. Standup — Dec 8" />

              <p className="tiny muted">add speaker labels yourself if you like, like you: … / other: …</p>
              {summary ? (
                <div className="g-summary">
                  <strong>Summary (Nano)</strong>
                  {fallbackReasonText && (
                    <Button variant="outlined"
                      className="muted tiny center fallback-toggle"
                      title={fallbackReasonText}
                      aria-expanded={showSummaryReason}
                      onClick={() => setShowSummaryReason((v) => !v)}
                      style={{ display: 'block', margin: '4px auto 0' }}
                    >
                      {showSummaryReason ? fallbackReasonText : 'from your transcript'}
                    </Button>
                  )}
                  <label className="g-label" htmlFor="summary-edit">tweak before saving</label>
                  <TextField
                    multiline
                    fullWidth
                    id="summary-edit"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    rows={4}
                  />
                </div>
              ) : (
                <p className="muted small" style={{ padding: '12px 4px' }}>your summary will appear here — it stays on this device.</p>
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
                <Button variant="contained" className="g-btn g-btn-dark bo-save-btn" onClick={saveRecording} disabled={!transcript.trim()}>
                  {openRecordingId ? 'Update recording' : 'Save recording'}
                </Button>
                <Button variant="outlined" className="g-btn g-btn-light" onClick={() => void saveAsNotebook()} disabled={!transcript.trim()}>
                  Save to notes
                </Button>
              </div>
              {recordingFlash && <p className="tiny muted center" role="status" style={{ marginTop: 8 }}>{recordingFlash} — <Button variant="text" className="link" style={{ minHeight: 0, padding: 0 }} onClick={() => setTab('saved')}>see saved</Button></p>}
              {savedSnap && (
                <div className="g-summary" style={{ marginTop: 12 }}>
                  <strong ref={savedHeadingRef} tabIndex={-1}>Saved to notebook</strong>
                  <p><strong>{savedSnap.title}</strong></p>
                  <p className="g-row-body" style={{ maxHeight: 140, overflow: 'auto', marginTop: 6 }}>{savedSnap.content}</p>
                  {savedSnap.summary && <p style={{ marginTop: 6 }}>{savedSnap.summary}</p>}
                  <div className="g-actions" style={{ marginTop: 10 }}>
                    <Button variant="outlined" className="g-btn g-btn-light" onClick={openInNotebook}>Open in Notebook</Button>
                    <Button variant="contained" className="g-btn g-btn-dark" onClick={sendToChat}>Improve in Nano Chat</Button>
                  </div>
                  {handoffSent && <p className="tiny muted center" role="status">sent to chat — open it →</p>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'saved' && (
        <div className="tab-panel" id="summary-panel-saved" role="tabpanel" aria-labelledby="summary-tab-saved">
          <div className="g-panel bo-panel">
            {!selectedRecording && (<>
            <div className="bo-pagehead">
              <h2>saved recordings ({visibleRecordings.length})</h2>
            </div>
            <div className="bo-listbar">
              <SearchField value={savedQuery} onChange={setSavedQuery} placeholder="filter saved recordings…" ariaLabel="Filter saved recordings" />
              <SortSelect spec={savedSort} onSortKey={(k) => setSavedSort(nextSort(savedSort, k))} ariaLabel="Sort recordings" options={[{ key: 'title', label: 'title' }, { key: 'count', label: 'words' }, { key: 'date', label: 'recorded' }]} />
              <DateSeg
                chip={dateChip}
                onPreset={applyDatePreset}
                onCustom={() => setDateChip('custom')}
                from={dateFrom}
                to={dateTo}
                onFrom={(v) => { setDateFrom(v); setDateChip('custom') }}
                onTo={(v) => { setDateTo(v); setDateChip('custom') }}
                idPrefix="rec"
                fromLabel="Recordings from date"
                toLabel="Recordings to date"
                groupLabel="Filter recordings by date"
              />
              {recordings.length > 0 && <ExportMenu items={[{ label: 'Export all', onClick: exportAllRecordings }]} />}
            </div>
            </>)}
            {error && (
              <div className="alert error" role="alert" style={{ marginBottom: 12 }}>
                <div>{error}</div>
                <div className="tiny" style={{ marginTop: 6 }}>{micRecoveryHint(errorCode)}</div>
              </div>
            )}
            {selectedRecording && (
              <div className="recording-detail">
                {/* Same detail pager as notebook's note detail (← all / ← prev / n of m / next →). */}
                <div style={{display:'flex',gap:6,marginBottom:8,alignItems:'center'}}>
                  <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => setSelectedRecordingId(null)}>← all recordings</Button>
                  <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-label="previous recording" disabled={(() => { const i = visibleRecordings.findIndex((x) => x.id === selectedRecording.id); return i <= 0 })()} onClick={() => { const i = visibleRecordings.findIndex((x) => x.id === selectedRecording.id); const prev = visibleRecordings[i - 1]; if (prev) openRecordingById(prev.id) }}>← prev</Button>
                  <span className="tiny muted" role="status" aria-label={`recording ${visibleRecordings.findIndex((x) => x.id === selectedRecording.id) + 1} of ${visibleRecordings.length}`}>{visibleRecordings.findIndex((x) => x.id === selectedRecording.id) + 1} of {visibleRecordings.length}</span>
                  <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-label="next recording" disabled={(() => { const i = visibleRecordings.findIndex((x) => x.id === selectedRecording.id); return i < 0 || i >= visibleRecordings.length - 1 })()} onClick={() => { const i = visibleRecordings.findIndex((x) => x.id === selectedRecording.id); const next = visibleRecordings[i + 1]; if (next) openRecordingById(next.id) }}>next →</Button>
                </div>
                <label className="g-label" htmlFor="rec-detail-title">title</label>
                <TextField id="rec-detail-title" fullWidth value={detailTitle} onChange={(e) => setDetailTitle(e.target.value)} placeholder="recording title" />
                <p className="muted tiny" style={{ marginTop: 6 }}>
                  {new Date(selectedRecording.createdAt).toLocaleString()} • {countWords(selectedRecording.transcript)} words • {selectedRecording.template}
                </p>
                {generatingIds.has(selectedRecording.id) && (
                  <p className="tiny muted" role="status" style={{ marginTop: 4 }}>
                    <span className="typing-dots" aria-hidden="true"><span /><span /><span /></span> getting ready — summary &amp; action items are being prepared…
                  </p>
                )}
                <>
                    <label className="g-label" htmlFor="rec-detail-transcript">transcript (editable)</label>
                    <TextField multiline fullWidth id="rec-detail-transcript" value={detailTranscript} onChange={(e) => setDetailTranscript(e.target.value)} rows={10} placeholder="nothing captured yet" />
                </>
                <>
                    <label className="g-label" htmlFor="rec-detail-summary">summary (editable)</label>
                    <TextField multiline fullWidth id="rec-detail-summary" value={detailSummary} onChange={(e) => setDetailSummary(e.target.value)} rows={8} placeholder={generatingIds.has(selectedRecording.id) ? 'getting ready — summary is being prepared…' : 'no summary yet — press Regenerate, or write one here'} />
                </>
                <>
                    <label className="g-label" htmlFor="rec-detail-actions">action items (editable, one per line)</label>
                    <TextField multiline fullWidth id="rec-detail-actions" value={detailActions} onChange={(e) => setDetailActions(e.target.value)} rows={8} placeholder={generatingIds.has(selectedRecording.id) ? 'getting ready — action items are being prepared…' : 'no action items yet — press Regenerate, or write them here'} />
                </>
                <p className="muted tiny">summary &amp; action items are made from this transcript when a recording saves — regenerate after big transcript edits.</p>
                <div className="g-actions">
                  {isDetailDirty && (<>
                    <span className="tiny muted" role="status">unsaved changes</span>
                    <Button variant="contained" className="g-btn g-btn-dark bo-save-btn" onClick={saveDetailChanges}>save changes</Button>
                  </>)}
                  <Button variant="text" className="g-btn g-btn-text" onClick={() => void saveRecordingToNotes(selectedRecording)} disabled={savingNoteIds.has(selectedRecording.id) || savedNotePrints.has(notePrint(selectedRecording))}>Save to notes</Button>
                  <Button variant="text" className="g-btn g-btn-text" onClick={() => exportRecording(selectedRecording)} aria-label={`Export ${selectedRecording.title}`}>Export</Button>
                  <Button variant="text" className="g-btn g-btn-text" onClick={() => void regenerateDetail()} disabled={regenerating}>{regenerating ? 'Working…' : 'Regenerate summary & action items'}</Button>
                  <Button variant="text" className="g-btn g-btn-text" onClick={() => deleteRecording(selectedRecording)}>delete</Button>
                </div>
              </div>
            )}
            {!selectedRecording && (<>
              {visibleRecordings.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><Bookmark size={22} aria-hidden="true" /></div>
                  <p className="empty-title">{savedQuery.trim() ? 'no recordings match' : (dateFrom || dateTo) ? 'no recordings in this date range' : 'no saved recordings yet'}</p>
                  <p className="empty-sub">{savedQuery.trim() ? 'try a different search.' : (dateFrom || dateTo) ? 'try last week, or pick all dates.' : 'record something, then save it here to find it again.'}</p>
                  {(dateFrom || dateTo) && <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyDatePreset('all')}>clear dates</Button>}
                </div>
              )}
              {visibleRecordings.length > 0 && (
                <div className="bo-thead bo-row-recs">
                  <SortTh label="title" sortKey="title" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} />
                  <SortTh label="words" sortKey="count" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} className="bo-col-sm" />
                  <SortTh label="recorded" sortKey="date" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} className="bo-col-sm" />
                  <span className="sr-only">actions</span>
                </div>
              )}
              {shownRecordings.map((rec) => (
                <article key={rec.id} className="g-row bo-row bo-row-recs">
                  {renamingRecordingId === rec.id ? (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <TextField
                        fullWidth
                        size="small"
                        value={renameRecordingDraft}
                        onChange={(e) => setRenameRecordingDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') renameRecording(rec.id)
                          if (e.key === 'Escape') setRenamingRecordingId(null)
                        }}
                       
                        autoFocus
                       slotProps={{ input: { 'aria-label': "Recording title" } }} />
                      <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                        <Button variant="contained" size="small" onClick={() => renameRecording(rec.id)}>Save</Button>
                        <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => setRenamingRecordingId(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div style={{ minWidth: 0 }}>
                        <button type="button" className="bo-open" onClick={() => openRecordingById(rec.id)} aria-label={`Open ${rec.title}`} title={rec.title}>
                          {rec.title}
                        </button>
                        <p className="bo-preview">
                          {generatingIds.has(rec.id) ? 'getting ready — summary & action items…' : rec.summary ? rec.summary.slice(0, 140) : rec.transcript.slice(0, 140)}
                          <span className="bo-only-sm"> · {new Date(rec.createdAt).toLocaleDateString()} · {countWords(rec.transcript)} words</span>
                        </p>
                      </div>
                      <span className="bo-cell-num bo-col-sm">{countWords(rec.transcript)}</span>
                      <span className="bo-cell-date bo-col-sm">{new Date(rec.createdAt).toLocaleDateString()} · {rec.template}</span>
                      <div className="bo-row-actions">
                        <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => void saveRecordingToNotes(rec)} disabled={savingNoteIds.has(rec.id) || savedNotePrints.has(notePrint(rec))} aria-label={`Save ${rec.title} to notes`}>Save to notes</Button>
                        <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => exportRecording(rec)} aria-label={`Export ${rec.title}`}>Export</Button>
                        <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => { setRenamingRecordingId(rec.id); setRenameRecordingDraft(rec.title) }} aria-label={`Rename ${rec.title}`}>Rename</Button>
                        <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => deleteRecording(rec)} aria-label={`Delete ${rec.title}`}>Delete</Button>
                      </div>
                    </>
                  )}
                </article>
              ))}
              {visibleRecordings.length > shownRecordings.length && (
                <div style={{ textAlign: 'center', marginTop: 10 }}>
                  <Button variant="text" size="small" onClick={() => setRecReveal((n) => n + 100)}>show more recordings ({visibleRecordings.length - shownRecordings.length} more)</Button>
                </div>
              )}
              {recordings.length > 0 && (
                <div className="bo-actions" style={{ marginTop: 14 }}>
                  <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-haspopup="dialog" onClick={() => setConfirmClearAll(true)}>
                    clear all
                  </Button>
                </div>
              )}
            </>)}
          </div>
        </div>
      )}


      <Dialog open={confirmClearAll} onClose={() => setConfirmClearAll(false)} aria-labelledby="summary-clearall-title">
        <DialogTitle id="summary-clearall-title">clear all recordings?</DialogTitle>
        <DialogContent>
          all {recordings.length} saved recordings will be removed from this device. you can undo right after.
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setConfirmClearAll(false)} autoFocus>cancel</Button>
          <Button variant="contained" color="error" onClick={() => { setConfirmClearAll(false); clearAllRecordings() }}>clear all recordings</Button>
        </DialogActions>
      </Dialog>
      </AppTabs>
    </motion.div>
  )
}
