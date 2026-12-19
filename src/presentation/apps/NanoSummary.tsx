import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, MenuItem, TextField } from '@mui/material'
import { Bookmark, Download, Ear, Mic, Pause, Pencil, Play, Square, Trash2, VolumeX } from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import { userFacingError } from '../../domain/entities/fallbackReason'
import { allUrlsInText, isSummaryNote, SUMMARY_SOURCE_TAG, type JournalEntry } from '../../domain/entities/JournalEntry'
import type { SummaryDraftEntry } from '../../domain/ports/ISummaryDraftRepository'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type SortSpec } from '../../domain/services/dateRange'
import { applySpeakerLabels, countWords, draftPreview, micRecoveryHint, recordingMarkdown, recordingTranscriptText, segmentTranscript, wordCountOf, type MicErrorCode } from '../../domain/services/summaryHelpers'
import { getContainer } from '../../application/container'
import { AUTO_STOP_OPTIONS, DEFAULT_AUTO_STOP_MS } from '../../application/hooks/speechCore'
import { useJournal } from '../../application/hooks/useJournal'
import { useMediaSession } from '../../application/hooks/useMediaSession'
import { useMeetingDetector } from '../../application/hooks/useMeetingDetector'
import { useSpeechRecognizer } from '../../application/hooks/useSpeechRecognizer'
import { useWakeLock } from '../../application/hooks/useWakeLock'
import ActionBar, { RowIconAction } from '../components/ActionBar'
import AppHelp from '../components/AppHelp'
import AppIcon from '../components/AppIcon'
import AppTabs from '../components/AppTabs'
import CollectionView from '../components/CollectionTable'
import CreateButton from '../components/CreateButton'
import EmptyState from '../components/EmptyState'
import { InlineRenameForm, LabeledField } from '../components/LabeledField'
import { DateSeg, ExportMenu, SearchField, SortSelect, SortTh, type DateChip } from '../components/ListTools'
import NoteDetailView, { NoteTagChips, notifyNoteInsightProgress } from '../components/NoteDetailView'
import StatusBanner from '../components/StatusBanner'
import { PageContainer, PageHeader, SurfaceCard } from '../components/Surface'
import { useToast, crudToastText } from '../components/Toast'

interface Props {
  onOpenApp: (id: AppId) => void
}

type Tab = 'record' | 'saved'
const SUMMARY_TABS: Tab[] = ['record', 'saved']

export default function NanoSummary({ onOpenApp }: Props) {
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'summary')!

  const openNoteByIdRef = useRef<(id: string) => void>(() => {})
  const j = useJournal({
    onInsightProgress: ({ stage, entry }) => {
      notifyNoteInsightProgress(notify, stage, entry, (target) => {
        setTab('saved')
        openNoteByIdRef.current(target.id)
      })
    },
  })

  // FEAT-030 — draft list: the newest entry is the active draft restored
  // into the editor; older entries park in the restore list below.
  const initialDrafts = useRef<SummaryDraftEntry[] | null>(null)
  if (initialDrafts.current === null) {
    try { initialDrafts.current = getContainer().summaryDraftRepo.loadDrafts() } catch { initialDrafts.current = [] }
  }

  const [tab, setTab] = useState<Tab>(() => {
    // UX-033 — a restored draft waits on the record surface; land there so
    // finishing it is the first thing seen instead of hiding behind the
    // persisted saved tab from the last visit.
    if (initialDrafts.current?.[0]?.transcript.trim()) return 'record'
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
  const [drafts, setDrafts] = useState<SummaryDraftEntry[]>(() => initialDrafts.current ?? [])
  const [activeDraftId, setActiveDraftId] = useState<string | null>(() => initialDrafts.current?.[0]?.id ?? null)
  const activeDraftIdRef = useRef<string | null>(activeDraftId)
  const setActiveDraft = useCallback((id: string | null) => {
    activeDraftIdRef.current = id
    setActiveDraftId(id)
  }, [])
  const reloadDrafts = useCallback(() => {
    try { setDrafts(getContainer().summaryDraftRepo.loadDrafts()) } catch { /* in-memory state stands */ }
  }, [])
  const mintDraftId = useCallback(() =>
    `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`, [])
  const [lang, setLang] = useState(() => { try { return getContainer().summarySettingsRepo.loadLang() } catch { return 'en-US' } })
  const [silenceTimeoutMs, setSilenceTimeoutMs] = useState<number>(() => {
    try { return getContainer().summarySettingsRepo.loadSilenceTimeoutMs?.() ?? DEFAULT_AUTO_STOP_MS } catch { return DEFAULT_AUTO_STOP_MS }
  })
  const [autoListen, setAutoListen] = useState<boolean>(() => {
    try { return getContainer().summarySettingsRepo.loadAutoListen?.() ?? false } catch { return false }
  })
  const [autoStartOnTimer, setAutoStartOnTimer] = useState<boolean>(() => {
    try { return getContainer().summarySettingsRepo.loadAutoStartOnTimer?.() ?? false } catch { return false }
  })
  // ENG-036 — surface a refused language write instead of silently
  // reverting next launch; the ref keeps mount/no-op saves toast-free.
  const savedLangRef = useRef(lang)
  useEffect(() => {
    if (lang === savedLangRef.current) return
    if (getContainer().summarySettingsRepo.saveLang(lang)) savedLangRef.current = lang
    else notify('error', 'couldn’t save that language')
  }, [lang, notify])
  const updateSilenceTimeout = useCallback((ms: number) => {
    setSilenceTimeoutMs(ms)
    try { getContainer().summarySettingsRepo.saveSilenceTimeoutMs?.(ms) } catch { /* best-effort */ }
  }, [])
  const toggleAutoListen = useCallback(() => {
    setAutoListen((prev) => {
      const next = !prev
      try { getContainer().summarySettingsRepo.saveAutoListen?.(next) } catch { /* best-effort */ }
      if (next) notify('info', 'auto-listen on — we will alert you when talking starts')
      return next
    })
  }, [notify])
  const toggleAutoStartOnTimer = useCallback(() => {
    setAutoStartOnTimer((prev) => {
      const next = !prev
      try { getContainer().summarySettingsRepo.saveAutoStartOnTimer?.(next) } catch { /* best-effort */ }
      return next
    })
  }, [])

  const [transcript, setTranscript] = useState(() => initialDrafts.current?.[0]?.transcript ?? '')
  const applyTranscript = useCallback((next: string) => {
    setTranscript(next)
  }, [])

  const [draftRestored, setDraftRestored] = useState(() => Boolean(initialDrafts.current?.[0]?.transcript.trim()))
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState<MicErrorCode | null>(null)
  const clearError = useCallback(() => { setError(''); setErrorCode(null) }, [])
  const setMicError = useCallback((msg: string, code: MicErrorCode | null) => { setError(msg); setErrorCode(code) }, [])

  const [savedQuery, setSavedQuery] = useState('')
  const [renamingNoteId, setRenamingNoteId] = useState<string | null>(null)
  const [renameNoteDraft, setRenameNoteDraft] = useState('')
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

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)
  const [updating, setUpdating] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [updateFlash, setUpdateFlash] = useState<string | null>(null)

  const summaryNotes = useMemo(
    () => j.entries.filter((e) => !e.archived && isSummaryNote(e)),
    [j.entries],
  )
  const selectedNote = selectedNoteId ? summaryNotes.find((r) => r.id === selectedNoteId) ?? null : null

  const visibleNotes = useMemo(() => {
    let list: JournalEntry[]
    try { list = getContainer().journalService.filterEntries(summaryNotes, savedQuery) } catch { list = summaryNotes }
    list = list.filter((r) => withinDateRange(r.createdAt, { from: dateFrom, to: dateTo }))
    return sortItems(list, savedSort, (r) => r.createdAt, (r) => r.title, (r) => wordCountOf(r))
  }, [summaryNotes, savedQuery, savedSort, dateFrom, dateTo])

  const [recReveal, setRecReveal] = useState(100)
  useEffect(() => { setRecReveal(100) }, [savedQuery, dateFrom, dateTo])
  const shownNotes = visibleNotes.slice(0, recReveal)

  const liveRef = useRef<HTMLTextAreaElement | null>(null)
  // FEAT-029 — chapter index over the live transcript: segments recompute
  // from the text; tapping one selects its range in the textarea. The
  // active marker keys on the segment's source offsets, so edits that
  // shift the text deactivate it automatically.
  const segments = useMemo(() => segmentTranscript(transcript), [transcript])
  const [activeSegment, setActiveSegment] = useState<{ start: number; end: number } | null>(null)
  // FEAT-030 — parked drafts are every saved entry except the active one.
  const parkedDrafts = drafts.filter((d) => d.id !== activeDraftId)
  const jumpToSegment = useCallback((start: number, end: number) => {
    const el = liveRef.current
    if (!el) return
    el.focus()
    // A focused textarea scrolls the caret (and selection) into view.
    el.setSelectionRange(start, end)
    setActiveSegment({ start, end })
  }, [])
  const [announce, setAnnounce] = useState('')
  const transcriptStateRef = useRef(transcript)
  // PERF-032 — the committed frame's memoized word count, mirrored for
  // Stop & save so the announce reuses it instead of recounting.
  const countedWordsRef = useRef<{ text: string; n: number }>({ text: '', n: 0 })
  useEffect(() => { transcriptStateRef.current = transcript })

  const openNoteById = useCallback((id: string) => {
    clearError()
    setUpdateFlash(null)
    setSelectedNoteId(id)
    setTab('saved')
  }, [clearError])
  useEffect(() => { openNoteByIdRef.current = openNoteById }, [openNoteById])

  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [clearArmed, setClearArmed] = useState(false)
  const undoDraftRef = useRef<string | null>(null)

  const saveCurrentListen = useCallback(async (textOverride?: string, reason: 'manual' | 'silence' = 'manual') => {
    const raw = textOverride ?? transcriptStateRef.current
    const text = raw.trim()
    // PERF-032 — reuse the committed frame's count when the saved string
    // is the one already counted; count fresh only for a different string.
    const n = countedWordsRef.current.text === raw ? countedWordsRef.current.n : countWords(raw)
    if (!text) {
      setAnnounce(`stopped — ${n} words captured`)
      return false
    }
    clearError()
    const links = allUrlsInText(text)
    const res = await j.createNote({
      content: text,
      links,
      tags: [SUMMARY_SOURCE_TAG],
      generateTitle: true,
    })
    if (!res.ok || !res.entry) {
      const msg = res.error ? userFacingError(res.error) : 'Could not save recording'
      setMicError(msg, null)
      return false
    }
    const createdId = res.entry.id
    notify('created', reason === 'silence' ? 'quiet pause — meeting auto-saved' : 'meeting recorded', {
      actionLabel: 'View',
      onAction: () => openNoteById(createdId),
    })
    setAnnounce(`${reason === 'silence' ? 'meeting auto-saved' : 'meeting recorded'} — ${n} words`)
    setTranscript('')
    setDraftRestored(false)
    if (tab === 'record') window.setTimeout(() => liveRef.current?.focus(), 0)
    return true
  }, [clearError, j, notify, openNoteById, setMicError, tab])

  const {
    listening,
    restarting,
    paused,
    silenceRemainingSec,
    keepListening,
    pause: hookPause,
    resume: hookResume,
    supported,
    start: hookStart,
    stop: hookStop,
    flushPending,
  } = useSpeechRecognizer({
    recognizer: getContainer().speechRecognizer,
    lang,
    onTranscript: applyTranscript,
    onError: setMicError,
    tab,
    silenceTimeoutMs,
    onSilenceStop: (finalText) => {
      const text = finalText.trim() ? finalText : transcriptStateRef.current
      transcriptStateRef.current = text
      void saveCurrentListen(text, 'silence')
    },
  })

  const stop = useCallback(() => {
    const was = listening
    const finalText = hookStop(transcriptStateRef.current)
    transcriptStateRef.current = finalText
    if (was) void saveCurrentListen(finalText)
  }, [hookStop, listening, saveCurrentListen])

  const [draftError, setDraftError] = useState('')
  // PERF-030 — one flush path for the debounce, tab-hide, and page-close:
  // reads refs so listeners never act on stale text. The 300ms debounce
  // alone lost the tail when the tab closed right after the last word.
  const flushDraftSave = useCallback(() => {
    const text = transcriptStateRef.current
    try {
      const { summaryDraftRepo } = getContainer()
      if (text.trim()) {
        const id = activeDraftIdRef.current ?? mintDraftId()
        const res = summaryDraftRepo.upsertDraft({ id, transcript: text, summary: '', notesTitle: '', updatedAt: Date.now() })
        if (res.ok) {
          setActiveDraft(id)
          setDraftError('')
          reloadDrafts()
        } else {
          setDraftError('couldn’t save your draft — this device storage may be full. your words stay here while this tab is open, but they are not saved yet.')
        }
      } else {
        const id = activeDraftIdRef.current
        if (id) {
          summaryDraftRepo.deleteDraft(id)
          setActiveDraft(null)
          reloadDrafts()
        }
        setDraftError('')
      }
    } catch { /* storage unavailable */ }
  }, [mintDraftId, reloadDrafts, setActiveDraft])

  useEffect(() => {
    const t = setTimeout(flushDraftSave, 300)
    return () => clearTimeout(t)
  }, [transcript, flushDraftSave])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushDraftSave()
    }
    const onPageHide = () => flushDraftSave()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
    }
  }, [flushDraftSave])

  // FEAT-030 — synchronously park the editor's current text as its draft
  // entry, so starting a new listen/recording or restoring another draft
  // never loses unsaved words (the old single slot was just overwritten).
  const parkCurrentDraft = useCallback(() => {
    if (!transcriptStateRef.current.trim()) return
    flushDraftSave()
  }, [flushDraftSave])

  const restoreDraft = useCallback((entry: SummaryDraftEntry) => {
    parkCurrentDraft()
    setActiveDraft(entry.id)
    setTranscript(entry.transcript)
    setDraftRestored(true)
    clearError()
    window.setTimeout(() => liveRef.current?.focus(), 0)
    notify('restored', 'draft restored')
  }, [parkCurrentDraft, setActiveDraft, clearError, notify])

  const discardDraft = useCallback((entry: SummaryDraftEntry) => {
    try {
      const res = getContainer().summaryDraftRepo.deleteDraft(entry.id)
      if (!res.ok) {
        setDraftError('couldn’t discard that draft — this device storage may be full.')
        return
      }
    } catch { /* storage unavailable */ }
    reloadDrafts()
    notify('deleted', 'draft discarded', {
      actionLabel: 'Undo',
      onAction: () => {
        try { getContainer().summaryDraftRepo.upsertDraft(entry) } catch { /* storage unavailable */ }
        reloadDrafts()
      },
    })
  }, [notify, reloadDrafts])

  useEffect(() => {
    const el = liveRef.current
    if (!el) return
    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 80
    if (nearBottom) el.scrollTop = el.scrollHeight
  }, [transcript, listening])

  const start = useCallback((seedText = '') => {
    clearError()
    setAnnounce('')
    flushPending()
    hookStart(() => {
      // FEAT-030 — park the previous listen as a restorable draft
      // instead of silently overwriting the single draft slot.
      parkCurrentDraft()
      setActiveDraft(null)
      setTranscript(seedText.trim())
      setDraftRestored(false)
    }, seedText)
  }, [hookStart, flushPending, clearError, parkCurrentDraft, setActiveDraft])

  const meeting = useMeetingDetector({
    recognizer: getContainer().speechRecognizer,
    lang,
    enabled: autoListen && tab === 'record' && supported,
    isRecording: listening,
    autoStartOnTimer,
    onStartRecording: (capturedText) => {
      setAnnounce('meeting detected — recording started')
      start(capturedText)
    },
    onError: (msg) => {
      setAutoListen(false)
      try { getContainer().summarySettingsRepo.saveAutoListen?.(false) } catch { /* noop */ }
      setMicError(msg, 'blocked')
    },
  })

  // Keep mobile screen awake while actively recording or watching for a meeting.
  const wakeLockActive = useWakeLock((listening && !paused) || (autoListen && meeting.watching))

  // Wire OS / mobile lock-screen media controls while recording.
  useMediaSession({
    active: listening,
    paused,
    title: paused ? 'Recording paused' : 'Listening to meeting…',
    subtitle: 'nano hub summary',
    onPause: hookPause,
    onResume: hookResume,
    onStop: stop,
  })

  // Surface live recording / detection state in the tab/window title.
  useEffect(() => {
    if (typeof document === 'undefined') return
    if (listening && !paused) {
      document.title = '● listening — nano hub'
    } else if (meeting.detected) {
      document.title = `◐ meeting detected (${meeting.detected.secondsLeft}s) — nano hub`
    } else if (paused) {
      document.title = '❚❚ paused — nano hub'
    } else {
      document.title = 'nano hub'
    }
    return () => { document.title = 'nano hub' }
  }, [listening, paused, meeting.detected])

  const restoreClearedDraft = useCallback(() => {
    if (undoDraftRef.current === null) return
    setTranscript(undoDraftRef.current)
    undoDraftRef.current = null
    notify('restored', 'draft restored')
  }, [notify])

  const startNewRecording = () => {
    if (listening) stop()
    // FEAT-030 — park the current text as a restorable draft (the one-shot
    // in-memory undo ref alone lost it on reload / second new recording).
    if (transcript.trim()) {
      parkCurrentDraft()
      setActiveDraft(null)
    }
    clearError()
    setTranscript('')
    setDraftRestored(false)
    setSelectedNoteId(null)
    setTab('record')
    window.setTimeout(() => liveRef.current?.focus(), 0)
  }

  // UX-032 — Discard on the restore note: same executed branch as Clear
  // (undoable), without the arm-then-confirm dance.
  const discardRestoredDraft = () => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    setClearArmed(false)
    undoDraftRef.current = transcript
    setTranscript('')
    clearError()
    setDraftRestored(false)
    notify('deleted', 'draft discarded', { actionLabel: 'Undo', onAction: restoreClearedDraft })
  }

  const clearDraft = () => {
    if (!clearArmed) {
      setClearArmed(true)
      clearTimerRef.current = setTimeout(() => setClearArmed(false), 3000)
      return
    }
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
    setClearArmed(false)
    undoDraftRef.current = transcript
    setTranscript('')
    clearError()
    setDraftRestored(false)
    notify('deleted', 'draft cleared', { actionLabel: 'Undo', onAction: restoreClearedDraft })
  }

  const summaryErrorToastRef = useRef('')
  useEffect(() => {
    if (error && error !== summaryErrorToastRef.current) {
      summaryErrorToastRef.current = error
      notify('error', error)
    } else if (!error) summaryErrorToastRef.current = ''
  }, [error, notify])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's' && tab === 'record') {
        e.preventDefault()
        if (!listening && transcriptStateRef.current.trim()) void saveCurrentListen()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tab, listening, saveCurrentListen])

  const saveTitleEdit = async (nextTitle: string) => {
    if (!selectedNote) return false
    setUpdating(true)
    const ok = await j.updateNote(selectedNote.id, selectedNote.content, false, nextTitle)
    setUpdating(false)
    if (ok) {
      setUpdateFlash('title saved')
      notify('updated', crudToastText('updated', 'note', nextTitle))
      window.setTimeout(() => setUpdateFlash(null), 4000)
      return true
    }
    notify('error', "Couldn't save changes")
    return false
  }

  const saveContentEdit = async (nextContent: string) => {
    if (!selectedNote) return false
    setUpdating(true)
    const ok = await j.updateNote(selectedNote.id, nextContent, false)
    setUpdating(false)
    if (ok) {
      setUpdateFlash('saved — updating summary & action items')
      notify('updated', crudToastText('updated', 'note', selectedNote.title))
      window.setTimeout(() => setUpdateFlash(null), 4000)
      void j.runEntryInsights(selectedNote.id, { forceInsights: true, generateTitle: false })
      return true
    }
    notify('error', "Couldn't save changes")
    return false
  }

  const regenerateDetail = async () => {
    if (!selectedNote || regenerating) return
    setRegenerating(true)
    try {
      await j.runEntryInsights(selectedNote.id, { force: true, generateTitle: true })
    } finally {
      setRegenerating(false)
    }
  }

  const starWithToast = (id: string) => {
    const entry = summaryNotes.find((e) => e.id === id)
    if (!entry || !j.toggleStar(id)) return
    notify('updated', entry.starred ? crudToastText('updated', 'note', entry.title) : `${crudToastText('updated', 'note', entry.title)} — starred`)
  }

  const renameNote = async (id: string) => {
    const target = summaryNotes.find((e) => e.id === id)
    const name = renameNoteDraft.trim()
    setRenamingNoteId(null)
    if (!target || !name) return
    const ok = await j.updateNote(id, target.content, false, name)
    if (ok) notify('updated', crudToastText('updated', 'note', name))
  }

  const deleteNoteWithUndo = (entry: JournalEntry) => {
    j.handleDelete(entry.id)
    if (selectedNoteId === entry.id) setSelectedNoteId(null)
    notify('deleted', crudToastText('deleted', 'note', entry.title), {
      actionLabel: 'Undo',
      onAction: () => {
        if (!j.restoreEntry(entry).ok) return
        notify('restored', crudToastText('restored', 'note', entry.title))
      },
    })
  }

  useEffect(() => () => {
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current)
  }, [])

  // FEAT-031 — review downloads: full transcript .txt + summary-led .md
  // (domain builders; the old single Export used a local markdown copy).
  const recordingFileBase = (entry: JournalEntry) => {
    const date = new Date().toISOString().slice(0, 10)
    const safe = entry.title.replace(/[\\/:*?"<>|]/g, '').trim() || 'recording'
    return `recording-${date}-${safe}`
  }

  const downloadTranscript = (entry: JournalEntry) => {
    getContainer().chatShare.downloadText(`${recordingFileBase(entry)}-transcript.txt`, recordingTranscriptText(entry.content), 'text/plain')
    notify('info', 'transcript downloaded')
  }

  const downloadSummaryMd = (entry: JournalEntry) => {
    getContainer().chatShare.downloadText(`${recordingFileBase(entry)}.md`, recordingMarkdown({
      title: entry.title,
      transcript: entry.content,
      summary: entry.summary,
      actionItems: entry.actionItems,
      createdAt: entry.createdAt,
    }), 'text/markdown')
    notify('info', 'summary downloaded')
  }

  const exportAllSummaryNotes = () => {
    const date = new Date().toISOString().slice(0, 10)
    getContainer().chatShare.downloadText(`summary-notes-${date}.json`, JSON.stringify(summaryNotes, null, 2), 'application/json')
    notify('info', `${summaryNotes.length} note${summaryNotes.length === 1 ? '' : 's'} exported`)
  }

  const pasteFromClipboard = async () => {
    const text = await getContainer().clipboard.readText()
    if (text === null) {
      setMicError('Clipboard read blocked — paste manually into the box below.', null)
      return
    }
    if (text) applyTranscript(transcript ? `${transcript} ${text}` : text)
    clearError()
  }

  // FEAT-032 — speaker names for the You/Other turn heuristic; kept as
  // plain draft state (the names live in the transcript text once applied).
  const [speakerFirst, setSpeakerFirst] = useState('You')
  const [speakerSecond, setSpeakerSecond] = useState('Other')
  const labelSpeakers = () => {
    const next = applySpeakerLabels(transcript, speakerFirst, speakerSecond)
    if (next === transcript) {
      notify('info', 'no turn breaks found — put each speaker on their own line, then label again')
      return
    }
    applyTranscript(next)
    notify('info', 'speakers labeled — names live in the text, edit them anytime')
  }

  const words = React.useMemo(() => countWords(transcript), [transcript])
  useEffect(() => { countedWordsRef.current = { text: transcript, n: words } }, [transcript, words])
  const selectedIndex = selectedNote ? visibleNotes.findIndex((x) => x.id === selectedNote.id) : -1

  return (
    <motion.div
      className="g-notebook"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <p className="sr-only" role="status">{announce}</p>
      <PageContainer>
        <AppTabs
          ariaLabel="summary sections"
          storageId="summary"
          title={appInfo.title}
          subtitle={appInfo.why}
          icon={<AppIcon id="summary" fallback={appInfo.icon} />}
          createButton={<CreateButton label="New recording" shortLabel="New" onClick={startNewRecording} ariaLabel="Create a new recording" />}
          helpButton={<AppHelp app={appInfo} />}
          value={tab}
          onChange={(id) => { setSelectedNoteId(null); setTab(id as Tab) }}
          tabs={[
            { id: 'record', label: 'record', icon: Mic },
            { id: 'saved', label: `saved (${summaryNotes.length})`, icon: Bookmark },
          ]}
        >
          {tab === 'record' && (
            <div className="tab-panel" id="summary-panel-record" role="tabpanel" aria-labelledby="summary-tab-record">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="new recording"
                  subtitle="speak or paste your meeting notes below — saved straight to your notes with AI title, summary, and action items."
                  actions={(
                    <span className="pill pill-soft">
                      <span className={listening && !restarting && !paused ? 'waveform waveform-live' : 'waveform'} aria-hidden="true">
                        <span /><span /><span /><span /><span />
                      </span>
                      {restarting ? 'restarting…' : paused ? 'paused' : listening ? 'live' : 'idle'}
                      {listening ? <span aria-hidden="true">{words > 0 ? `${words}w` : '0w'}</span> : null}
                    </span>
                  )}
                />

                {meeting.detected && (
                  <div className="meeting-alert-card" role="alertdialog" aria-labelledby="meeting-detected-title" aria-live="assertive">
                    <div className="meeting-alert-head">
                      <span className="meeting-alert-dot" aria-hidden="true" />
                      <strong id="meeting-detected-title">meeting detected</strong>
                      <span className="meeting-alert-timer" aria-label={`${meeting.detected.secondsLeft} seconds remaining`}>
                        {meeting.detected.secondsLeft}s
                      </span>
                    </div>
                    <p className="muted small meeting-alert-preview">
                      {meeting.detected.capturedText
                        ? `“${meeting.detected.capturedText.slice(0, 140)}${meeting.detected.capturedText.length > 140 ? '…' : ''}”`
                        : 'conversation heard — want to record and auto-save it?'}
                    </p>
                    <div className="meeting-countdown-track" aria-hidden="true">
                      <div
                        className="meeting-countdown-fill"
                        style={{ width: `${Math.max(0, Math.min(100, (meeting.detected.secondsLeft / meeting.detected.totalSeconds) * 100))}%` }}
                      />
                    </div>
                    <div className="meeting-alert-actions">
                      <Button variant="contained" onClick={meeting.recordNow} startIcon={<Mic size={16} aria-hidden="true" />}>
                        Record now
                      </Button>
                      <Button variant="outlined" onClick={meeting.ignore} startIcon={<VolumeX size={15} aria-hidden="true" />}>
                        Ignore
                      </Button>
                      <span className="tiny muted meeting-alert-hint">
                        {autoStartOnTimer ? 'auto-starts at 0s' : 'ignores at 0s'}
                      </span>
                    </div>
                  </div>
                )}

                {listening && !paused && silenceRemainingSec !== null && (
                  <div className="silence-bar" role="status" aria-live="polite">
                    <span className="small">
                      quiet — stopping &amp; auto-saving in <strong>{silenceRemainingSec}s</strong>…
                    </span>
                    <Button type="button" variant="text" className="g-btn g-btn-text" onClick={keepListening}>
                      Keep listening
                    </Button>
                  </div>
                )}

                <ActionBar className="summary-controls">
                  {!listening ? (
                    <Button variant="contained" className="g-ask-btn" onClick={() => void start()} disabled={!supported} startIcon={<Mic size={16} aria-hidden="true" />}>
                      Start listening
                    </Button>
                  ) : paused ? (
                    <>
                      <Button variant="contained" className="g-ask-btn" onClick={hookResume} aria-label="Resume listening" startIcon={<Play size={16} aria-hidden="true" />}>
                        Resume
                      </Button>
                      <Button variant="contained" color="error" className="g-ask-btn g-ask-btn-danger" onClick={stop} startIcon={<Square size={14} aria-hidden="true" />}>
                        Stop &amp; save
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button variant="contained" className="g-ask-btn" onClick={hookPause} aria-label="Pause listening" startIcon={<Pause size={16} aria-hidden="true" />}>
                        Pause
                      </Button>
                      <Button variant="contained" color="error" className="g-ask-btn g-ask-btn-danger" onClick={stop} startIcon={<Square size={14} aria-hidden="true" />}>
                        Stop &amp; save
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    variant={autoListen ? 'contained' : 'outlined'}
                    color={autoListen ? 'success' : 'primary'}
                    className="summary-auto-btn"
                    onClick={toggleAutoListen}
                    disabled={!supported}
                    aria-pressed={autoListen}
                    startIcon={<Ear size={16} aria-hidden="true" />}
                  >
                    {autoListen ? (meeting.watching ? 'Auto-listen on' : 'Auto-listen ready') : 'Auto-listen'}
                  </Button>
                  <TextField
                    id="summary-silence-select"
                    select
                    size="small"
                    value={String(silenceTimeoutMs)}
                    onChange={(e) => updateSilenceTimeout(Number(e.target.value))}
                    style={{ width: 'auto' }}
                    slotProps={{ select: { 'aria-label': 'Auto-save after silence' } }}
                  >
                    {AUTO_STOP_OPTIONS.map((opt) => (
                      <MenuItem key={opt.ms} value={String(opt.ms)}>Auto-save: {opt.label}</MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    id="summary-lang-select"
                    select
                    size="small"
                    value={lang}
                    onChange={(e) => setLang(e.target.value)}
                    style={{ width: 'auto' }}
                    slotProps={{ select: { 'aria-label': 'Speech language' } }}
                  >
                    <MenuItem value="en-US">English (US)</MenuItem>
                    <MenuItem value="en-IN">English (IN)</MenuItem>
                    <MenuItem value="hi-IN">Hindi</MenuItem>
                    <MenuItem value="es-ES">Spanish</MenuItem>
                    <MenuItem value="fr-FR">French</MenuItem>
                  </TextField>
                </ActionBar>

                {(autoListen || wakeLockActive) && (
                  <div className="summary-auto-bar tiny muted">
                    {autoListen && (
                      <label className="summary-auto-check">
                        <input
                          type="checkbox"
                          checked={autoStartOnTimer}
                          onChange={toggleAutoStartOnTimer}
                        />
                        <span>auto-start recording when 10s prompt ends</span>
                      </label>
                    )}
                    {wakeLockActive && (
                      <span className="pill pill-soft" aria-label="Screen kept awake while listening">
                        screen kept awake
                      </span>
                    )}
                  </div>
                )}

                {error && (
                  <StatusBanner tone="error">
                    <div>{error}</div>
                    <div className="tiny" style={{ marginTop: 4 }}>{micRecoveryHint(errorCode)}</div>
                  </StatusBanner>
                )}
                {draftError && <StatusBanner tone="error">{draftError}</StatusBanner>}

                <LabeledField
                  id="live-transcript"
                  label="meeting transcript or notes"
                  multiline
                  rows={6}
                  inputRef={liveRef}
                  value={transcript}
                  onChange={(e) => applyTranscript(e.target.value)}
                  placeholder={paused ? 'paused — tap Resume to keep going…' : listening ? 'listening…' : 'speak or paste a meeting transcript, summary, or notes here…'}
                  aria-live={listening && !paused ? 'off' : 'polite'}
                  hint={words > 0 ? (
                    <>
                      <span aria-hidden="true">{words} words captured{draftRestored ? ' (draft restored)' : ''}{paused ? ' …paused' : listening ? ' …hearing' : ''}</span>
                      {!listening && <span className="sr-only"> — {words} words captured</span>}
                    </>
                  ) : undefined}
                />

                {draftRestored && (
                  <div className="draft-restore-note" role="status">
                    <span>draft restored — this text was autosaved on this device.</span>
                    <Button
                      type="button"
                      variant="text"
                      className="g-btn g-btn-text"
                      aria-label="Discard restored draft"
                      onClick={discardRestoredDraft}
                    >
                      Discard
                    </Button>
                  </div>
                )}

                {segments.length >= 2 && (
                  <div className="segment-index" role="group" aria-label={`transcript chapters, ${segments.length} parts`}>
                    <span className="segment-index-label tiny" aria-hidden="true">in this transcript</span>
                    {segments.map((seg, i) => (
                      <Button
                        key={`${seg.start}-${seg.end}`}
                        type="button"
                        variant="text"
                        className="bo-chip segment-chip"
                        aria-pressed={activeSegment !== null && activeSegment.start === seg.start && activeSegment.end === seg.end}
                        aria-label={`chapter ${i + 1} of ${segments.length}: ${seg.heading}`}
                        title={seg.heading}
                        onClick={() => jumpToSegment(seg.start, seg.end)}
                      >
                        <span className="segment-chip-text">{seg.heading}</span>
                      </Button>
                    ))}
                  </div>
                )}

                {transcript.trim() && !listening && (
                  <div className="speaker-labels" role="group" aria-label="label speakers">
                    <span className="speaker-labels-label tiny" aria-hidden="true">speakers</span>
                    <LabeledField
                      id="speaker-first-name"
                      label="first speaker"
                      size="small"
                      value={speakerFirst}
                      onChange={(e) => setSpeakerFirst(e.target.value)}
                    />
                    <LabeledField
                      id="speaker-second-name"
                      label="second speaker"
                      size="small"
                      value={speakerSecond}
                      onChange={(e) => setSpeakerSecond(e.target.value)}
                    />
                    <Button variant="text" className="g-btn g-btn-text" onClick={labelSpeakers}>
                      label speakers
                    </Button>
                  </div>
                )}

                {parkedDrafts.length > 0 && (
                  <div className="draft-list" role="group" aria-label="earlier drafts">
                    <span className="tiny draft-list-label" aria-hidden="true">earlier drafts</span>
                    {parkedDrafts.map((d) => {
                      const preview = draftPreview(d.transcript) || 'untitled draft'
                      return (
                        <span className="draft-row" key={d.id}>
                          <span className="draft-preview" title={preview}>{preview}</span>
                          <Button
                            type="button"
                            variant="text"
                            className="g-btn g-btn-text"
                            aria-label={`Restore draft: ${preview}`}
                            onClick={() => restoreDraft(d)}
                          >
                            Restore
                          </Button>
                          <Button
                            type="button"
                            variant="text"
                            className="g-btn g-btn-text"
                            aria-label={`Discard draft: ${preview}`}
                            onClick={() => discardDraft(d)}
                          >
                            Discard
                          </Button>
                        </span>
                      )
                    })}
                  </div>
                )}

                <ActionBar>
                  <Button
                    variant="contained"
                    className="g-btn g-btn-dark bo-save-btn"
                    onClick={() => void saveCurrentListen()}
                    disabled={listening || !transcript.trim()}
                  >
                    Save meeting <kbd>⌘S</kbd>
                  </Button>
                  <Button variant="text" className="g-btn g-btn-text" onClick={() => void pasteFromClipboard()}>
                    Paste from clipboard
                  </Button>
                  {transcript.trim() && (
                    <Button
                      variant="text"
                      className="g-btn g-btn-text"
                      aria-pressed={clearArmed}
                      onClick={clearDraft}
                      onKeyDown={(e) => { if (e.key === 'Escape' && clearArmed) setClearArmed(false) }}
                    >
                      {clearArmed ? 'Tap again to clear' : 'Clear'}
                    </Button>
                  )}
                </ActionBar>
              </SurfaceCard>
            </div>
          )}

          {tab === 'saved' && (
            <div className="tab-panel" id="summary-panel-saved" role="tabpanel" aria-labelledby="summary-tab-saved">
              {selectedNote ? (
                <NoteDetailView
                  entry={selectedNote}
                  backLabel="all recordings"
                  onBack={() => setSelectedNoteId(null)}
                  pager={{
                    index: selectedIndex,
                    total: visibleNotes.length,
                    itemLabel: 'recording',
                    onPrev: () => { const prev = visibleNotes[selectedIndex - 1]; if (prev) openNoteById(prev.id) },
                    onNext: () => { const next = visibleNotes[selectedIndex + 1]; if (next) openNoteById(next.id) },
                  }}
                  subtitle={`${selectedNote.starred ? '★ starred • ' : ''}${selectedNote.date} • ${wordCountOf(selectedNote)} words`}
                  generating={j.generatingIds.has(selectedNote.id)}
                  updating={updating}
                  updateFlash={updateFlash}
                  alerts={error ? (
                    <StatusBanner tone="error">
                      <div>{error}</div>
                      <div className="tiny" style={{ marginTop: 4 }}>{micRecoveryHint(errorCode)}</div>
                    </StatusBanner>
                  ) : undefined}
                  onSaveTitle={saveTitleEdit}
                  onSaveNote={saveContentEdit}
                  onCopy={async (txt) => {
                    // UX-032 — truthful copy outcome (mirrors NoteBook).
                    const ok = await j.copyText(txt)
                    if (ok) {
                      setUpdateFlash('copied')
                      window.setTimeout(() => setUpdateFlash(null), 4000)
                    } else {
                      notify('error', 'couldn’t copy — select it manually')
                    }
                    return ok
                  }}
                  onRestoreVersion={async (snap) => {
                    const ok = await j.updateNote(selectedNote.id, snap.content, false, undefined, snap.summary)
                    if (ok) notify('restored', 'previous version restored')
                  }}
                  actions={(
                    <>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => { if (!getContainer().uiStatePrefs.saveUiState({ notebookTab: 'notes', notebookOpenId: selectedNote.id })) notify('error', 'couldn’t open that note in your notebook — find it in the notes list'); onOpenApp('notebook') }}>
                        Open in NoteBook
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => downloadTranscript(selectedNote)} disabled={!selectedNote.content.trim()} aria-label={`Download transcript (.txt) for ${selectedNote.title}`}>
                        Download transcript
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => downloadSummaryMd(selectedNote)} disabled={!selectedNote.summary.trim() && !selectedNote.actionItems?.trim()} aria-label={`Download summary (.md) for ${selectedNote.title}`}>
                        Download summary
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => void regenerateDetail()} disabled={regenerating}>
                        {regenerating ? 'Working…' : 'Regenerate'}
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => starWithToast(selectedNote.id)}>
                        {selectedNote.starred ? '★ starred' : '☆ star'}
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => deleteNoteWithUndo(selectedNote)}>
                        delete
                      </Button>
                    </>
                  )}
                />
              ) : (
                <CollectionView
                  title={`saved meeting notes (${visibleNotes.length})`}
                  alerts={error ? (
                    <StatusBanner tone="error">
                      <div>{error}</div>
                      <div className="tiny" style={{ marginTop: 4 }}>{micRecoveryHint(errorCode)}</div>
                    </StatusBanner>
                  ) : undefined}
                  toolbar={(
                    <>
                      <SearchField value={savedQuery} onChange={setSavedQuery} placeholder="filter saved meetings…" ariaLabel="Filter saved meetings" />
                      <SortSelect spec={savedSort} onSortKey={(k) => setSavedSort(nextSort(savedSort, k))} ariaLabel="Sort meetings" options={[{ key: 'title', label: 'title' }, { key: 'count', label: 'words' }, { key: 'date', label: 'date' }]} />
                      <DateSeg
                        chip={dateChip}
                        onPreset={applyDatePreset}
                        onCustom={() => setDateChip('custom')}
                        from={dateFrom}
                        to={dateTo}
                        onFrom={(v) => { setDateFrom(v); setDateChip('custom') }}
                        onTo={(v) => { setDateTo(v); setDateChip('custom') }}
                        idPrefix="rec"
                        fromLabel="Meetings from date"
                        toLabel="Meetings to date"
                        groupLabel="Filter meetings by date"
                      />
                      {summaryNotes.length > 0 && <ExportMenu items={[{ label: 'Export all', onClick: exportAllSummaryNotes }]} />}
                    </>
                  )}
                  isEmpty={visibleNotes.length === 0}
                  emptyState={(
                    <EmptyState
                      icon={Bookmark}
                      title={savedQuery.trim() ? 'no meetings match' : (dateFrom || dateTo) ? 'no meetings in this date range' : 'no saved meetings yet'}
                      description={savedQuery.trim() ? 'try a different search.' : (dateFrom || dateTo) ? 'try last week, or pick all dates.' : 'record or paste a meeting — it saves to your notes with the Summary tag.'}
                      action={(dateFrom || dateTo) ? (
                        <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyDatePreset('all')}>clear dates</Button>
                      ) : undefined}
                    />
                  )}
                  tableHeader={(
                    <div className="bo-thead bo-row-recs">
                      <SortTh label="title" sortKey="title" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} />
                      <SortTh label="words" sortKey="count" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} className="bo-col-sm" />
                      <SortTh label="date" sortKey="date" spec={savedSort} onSort={(k) => setSavedSort(nextSort(savedSort, k))} className="bo-col-sm" />
                      <span className="sr-only">actions</span>
                    </div>
                  )}
                  hasMore={visibleNotes.length > shownNotes.length}
                  moreLabel={`show more (${visibleNotes.length - shownNotes.length} more)`}
                  onShowMore={() => setRecReveal((n) => n + 100)}
                >
                  {shownNotes.map((rec) => (
                    <article key={rec.id} className="g-row bo-row bo-row-recs">
                      {renamingNoteId === rec.id ? (
                        <InlineRenameForm
                          value={renameNoteDraft}
                          onChange={setRenameNoteDraft}
                          onSave={() => void renameNote(rec.id)}
                          onCancel={() => setRenamingNoteId(null)}
                          ariaLabel="Note title"
                        />
                      ) : (
                        <>
                          <div style={{ minWidth: 0 }}>
                            <button type="button" className="bo-open" onClick={() => openNoteById(rec.id)} aria-label={`Open ${rec.title}`} title={rec.title}>
                              {rec.title}
                            </button>
                            <p className="bo-preview">
                              {j.generatingIds.has(rec.id)
                                ? 'getting ready — title, summary & action items…'
                                : rec.summary || rec.content}
                              <span className="bo-only-sm"> · {rec.date} · {wordCountOf(rec)} words</span>
                            </p>
                            <NoteTagChips tags={rec.tags} />
                          </div>
                          <span className="bo-cell-num bo-col-sm">{wordCountOf(rec)}</span>
                          <span className="bo-cell-date bo-col-sm">{rec.date}</span>
                          <div className="bo-row-actions">
                            <RowIconAction
                              label="Export summary"
                              tooltip="Download summary (.md)"
                              ariaLabel={`Download summary (.md) for ${rec.title}`}
                              onClick={() => downloadSummaryMd(rec)}
                              icon={<Download size={16} aria-hidden="true" />}
                            />
                            <RowIconAction
                              label="Rename"
                              tooltip="Rename meeting"
                              ariaLabel={`Rename ${rec.title}`}
                              onClick={() => { setRenamingNoteId(rec.id); setRenameNoteDraft(rec.title) }}
                              icon={<Pencil size={16} aria-hidden="true" />}
                            />
                            <RowIconAction
                              label="Delete"
                              tooltip="Delete meeting"
                              ariaLabel={`Delete ${rec.title}`}
                              onClick={() => deleteNoteWithUndo(rec)}
                              icon={<Trash2 size={16} aria-hidden="true" />}
                            />
                          </div>
                        </>
                      )}
                    </article>
                  ))}
                </CollectionView>
              )}
            </div>
          )}
        </AppTabs>
      </PageContainer>
    </motion.div>
  )
}
