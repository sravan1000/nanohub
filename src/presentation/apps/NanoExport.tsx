import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Button,
  ButtonBase,
  ButtonGroup,
  Checkbox,
  ListItemText,
  LinearProgress,
  Menu,
  MenuItem,
  Step,
  StepLabel,
  Stepper,
  Switch,
  TextField,
} from '@mui/material'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Download,
  LayoutGrid,
  Mic,
  NotebookPen,
  Pause,
  Pencil,
  Play,
  Presentation,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import { userFacingError } from '../../domain/entities/fallbackReason'
import type { JournalEntry } from '../../domain/entities/JournalEntry'
import {
  buildFallbackScenes,
  canMoveTo,
  deriveVideoTitle,
  dimensionsFor,
  downloadFormatOf,
  exportScriptMarkdown,
  formatOf,
  kanbanStageLabel,
  kanbanStageOf,
  kindLabel,
  kindOf,
  podcastNarrationLines,
  podcastSrt,
  totalDurationSec,
  unitLabel,
  EXPORT_KINDS,
  KANBAN_STAGES,
  VIDEO_DOWNLOAD_FORMATS,
  VIDEO_FORMATS,
  VIDEO_RESOLUTIONS,
  VIDEO_STYLES,
  stageLabel,
  type CreateVideoInput,
  type ExportKind,
  type KanbanStage,
  type VideoDownloadFormat,
  type VideoFormatId,
  type VideoProject,
  type VideoResolution,
  type VideoStyle,
} from '../../domain/entities/VideoProject'
import { getContainer } from '../../application/container'
import { useVideos } from '../../application/hooks/useVideos'
import { useStorageSync } from '../../application/hooks/useStorageSync'
import AppHelp from '../components/AppHelp'
import AppIcon from '../components/AppIcon'
import AppTabs from '../components/AppTabs'
import ConfirmDialog from '../components/ConfirmDialog'
import { triggerAnchorDownload } from '../components/downloadAnchor'
import CreateButton from '../components/CreateButton'
import EmptyState from '../components/EmptyState'
import { InlineRenameForm, LabeledField } from '../components/LabeledField'
import OptionSelector from '../components/OptionSelector'
import { ExportMenu, SearchField } from '../components/ListTools'
import StatusBanner from '../components/StatusBanner'
import VideoStage from '../components/VideoStage'
import { PageHeader, SurfaceCard } from '../components/Surface'
import { useToast, crudToastText, truncateSubject } from '../components/Toast'

interface Props {
  onOpenApp: (id: AppId) => void
}

type Tab = 'board' | 'create'
const WIZARD_STEPS = ['notes', 'format', 'details', 'review'] as const
const KANBAN_ORDER: KanbanStage[] = ['scripting', 'approval', 'generation', 'ready']

const KIND_ICONS: Record<ExportKind, typeof Clapperboard> = {
  video: Clapperboard,
  ppt: Presentation,
  podcast: Mic,
}

const PODCAST_PACES: Array<{ id: string; label: string; desc: string; rate: number }> = [
  { id: 'calm', label: 'calm', desc: 'unhurried, easy to follow', rate: 0.85 },
  { id: 'natural', label: 'natural', desc: 'the everyday speaking pace', rate: 1 },
  { id: 'brisk', label: 'brisk', desc: 'quick and to the point', rate: 1.15 },
]

function downloadTextFile(filename: string, text: string, mime = 'text/markdown') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  // GLOBAL-039 — attached-anchor click (unattached anchors are silently
  // ignored by Firefox); revoke stays on the delayed timer.
  triggerAnchorDownload(url, filename)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function slugOf(project: VideoProject): string {
  return project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export'
}

function formatDay(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatClock(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

export default function NanoExport({ onOpenApp }: Props) {
  const { notify } = useToast()
  const appInfo = APPS.find((a) => a.id === 'export')!

  const openDetailRef = useRef<(id: string) => void>(() => {})
  const lastStageRef = useRef(new Map<string, string>())
  const v = useVideos({
    onProgress: ({ stage, kanbanStage: col, project }) => {
      const status = project.status
      const signature = `${col}:${stage}:${status}`
      if (lastStageRef.current.get(project.id) === signature) return
      lastStageRef.current.set(project.id, signature)
      const who = `“${truncateSubject(project.title)}”`
      const kind = kindLabel(project.kind)
      if (status === 'failed' && col === 'scripting') {
        notify('error', `${who} — the script couldn’t be written${project.error ? ` — ${userFacingError(project.error)}` : ''}`)
      } else if (status === 'failed') {
        notify('error', `${who} — making your ${kind} needs attention${project.error ? ` — ${userFacingError(project.error)}` : ''}`)
      } else if (col === 'scripting' && stage === 'story') {
        notify('info', `${who} — writing your script from your notes`)
      } else if (col === 'scripting' && stage === 'scenes') {
        notify('info', `${who} — turning the story into ${unitLabel(project.kind)}s`)
      } else if (col === 'approval') {
        const revised = (project.thoughts?.length ?? 0) > 0
        notify(revised ? 'updated' : 'info', revised ? `${who} — script updated with your thoughts` : `${who} — your script is ready for review`, {
          actionLabel: 'Review',
          onAction: () => openDetailRef.current(project.id),
        })
      } else if (col === 'generation' && stage === 'render') {
        notify('info', `${who} — making your ${kind}`)
      } else if (col === 'ready') {
        notify('created', `${who} is ready to download`, {
          actionLabel: 'View',
          onAction: () => openDetailRef.current(project.id),
        })
      }
    },
  })

  const [tab, setTab] = useState<Tab>(() => {
    try {
      const ui = getContainer().uiStatePrefs.loadUiState()
      const saved = ui.exportTab ?? ui.videoTab
      // Pre-rename saves held saved/voice/slides — all land on the board.
      return saved === 'create' ? 'create' : 'board'
    } catch {
      return 'board'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ exportTab: tab }) } catch { /* place-keeping is best-effort */ }
  }, [tab])

  // Notebook notes to pick from (read through the container service).
  const [notes, setNotes] = useState<JournalEntry[]>(() => {
    try { return getContainer().journalService.loadEntries() } catch { return [] }
  })
  useStorageSync(() => {
    try { setNotes(getContainer().journalService.loadEntries()) } catch { /* keep current list */ }
  })

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = useMemo(
    () => v.videos.find((x) => x.id === selectedId) ?? null,
    [v.videos, selectedId],
  )

  const openExport = useCallback((id: string) => {
    setSelectedId(id)
    setTab('board')
  }, [])
  useEffect(() => {
    openDetailRef.current = openExport
  }, [openExport])

  // ---- wizard state -------------------------------------------------------
  const [step, setStep] = useState(0)
  const [pickedIds, setPickedIds] = useState<string[]>([])
  const [noteQuery, setNoteQuery] = useState('')
  const [kind, setKind] = useState<ExportKind>('video')
  const [formatId, setFormatId] = useState<VideoFormatId>('reel')
  const [resolution, setResolution] = useState<VideoResolution>('1080p')
  const [style, setStyle] = useState<VideoStyle>('calm')
  const [captions, setCaptions] = useState(true)
  const [speakerNotes, setSpeakerNotes] = useState(true)
  const [podcastPace, setPodcastPace] = useState('natural')
  const [wizardTitle, setWizardTitle] = useState('')

  const notesById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes])
  const pickedNotes = useMemo(
    () => pickedIds.map((id) => notesById.get(id)).filter((n): n is JournalEntry => Boolean(n)),
    [pickedIds, notesById],
  )
  const filteredNotes = useMemo(() => {
    try { return getContainer().journalService.filterEntries(notes, noteQuery) } catch { return notes }
  }, [notes, noteQuery])
  const dims = dimensionsFor(formatId, resolution)
  const estimatedUnits = useMemo(() => buildFallbackScenes(pickedNotes).length, [pickedNotes])
  const estimatedSeconds = useMemo(
    () => Math.round(totalDurationSec(buildFallbackScenes(pickedNotes))),
    [pickedNotes],
  )
  const podcastRate = PODCAST_PACES.find((p) => p.id === podcastPace)?.rate ?? 1

  const goCreate = useCallback(() => {
    setSelectedId(null)
    stopSpeech()
    setStep(0)
    setPickedIds([])
    setNoteQuery('')
    setWizardTitle('')
    setKind('video')
    setFormatId('reel')
    setResolution('1080p')
    setStyle('calm')
    setCaptions(true)
    setSpeakerNotes(true)
    setPodcastPace('natural')
    setTab('create')
  }, [])

  // Land focus in the first wizard field (back-office create rule).
  useEffect(() => {
    if (tab !== 'create' || step !== 0) return
    const timer = setTimeout(() => {
      document.querySelector<HTMLInputElement>('.video-wizard .bo-search input')?.focus()
    }, 60)
    return () => clearTimeout(timer)
  }, [tab, step])

  const togglePick = useCallback((id: string) => {
    setPickedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }, [])

  // ---- board state --------------------------------------------------------
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState<'all' | ExportKind>('all')
  const [confirmClear, setConfirmClear] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<VideoProject | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overStage, setOverStage] = useState<KanbanStage | null>(null)

  const visible = useMemo(() => {
    const { videoService } = getContainer()
    const searched = videoService.filterVideos(v.videos, query)
    return kindFilter === 'all' ? searched : searched.filter((x) => kindOf(x) === kindFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.videos, query, kindFilter])

  const columns = useMemo(
    () =>
      KANBAN_ORDER.map((stage) => ({
        stage,
        items: visible
          .filter((x) => kanbanStageOf(x) === stage)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      })),
    [visible],
  )

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [detailTitle, setDetailTitle] = useState('')
  const [thoughtsDraft, setThoughtsDraft] = useState('')
  const [downloading, setDownloading] = useState(false)
  const [dlFormat, setDlFormat] = useState<VideoDownloadFormat>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().videoDownloadFormat
      return saved && VIDEO_DOWNLOAD_FORMATS.some((f) => f.id === saved) ? (saved as VideoDownloadFormat) : 'mp4'
    } catch { return 'mp4' }
  })
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const [formatsOk, setFormatsOk] = useState<VideoDownloadFormat[] | null>(null)
  useEffect(() => {
    if (!selectedId) { setFormatsOk(null); return }
    let cancelled = false
    getContainer().videoService.supportedDownloadFormatsFor(selectedId)
      .then((list) => { if (!cancelled) setFormatsOk(list) })
      .catch(() => { if (!cancelled) setFormatsOk([]) })
    return () => { cancelled = true }
  }, [selectedId])
  // blobVersion ties the detail Download button to files rendered this tab.
  void v.blobVersion

  useEffect(() => {
    setDetailTitle(selected?.title ?? '')
    setThoughtsDraft('')
  }, [selected?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Podcast playback — the device voice reads the episode aloud. There
  // is no recorded audio file (browsers cannot capture speech), and the
  // detail copy says so plainly next to the script/subtitle downloads.
  const [speaking, setSpeaking] = useState(false)
  const stopSpeech = useCallback(() => {
    try { window.speechSynthesis?.cancel() } catch { /* nothing playing */ }
    setSpeaking(false)
  }, [])
  useEffect(() => stopSpeech, [stopSpeech])
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window

  const playEpisode = (project: VideoProject) => {
    if (speaking) { stopSpeech(); return }
    if (!speechAvailable) return
    const lines = podcastNarrationLines(project)
    if (lines.length === 0) return
    window.speechSynthesis.cancel()
    lines.forEach((line, idx) => {
      const utterance = new SpeechSynthesisUtterance(line)
      utterance.rate = project.podcastRate ?? 1
      if (idx === lines.length - 1) utterance.onend = () => setSpeaking(false)
      window.speechSynthesis.speak(utterance)
    })
    setSpeaking(true)
  }

  const deleteWithUndo = useCallback((project: VideoProject) => {
    const snapshot = v.deleteVideo(project.id)
    if (!snapshot) {
      notify('error', `couldn’t delete export “${truncateSubject(project.title)}”`)
      return
    }
    if (selectedId === project.id) setSelectedId(null)
    notify('deleted', crudToastText('deleted', 'export', project.title), {
      actionLabel: 'Undo',
      onAction: () => {
        if (v.restoreVideo(snapshot)) {
          notify('restored', crudToastText('restored', 'export', snapshot.title))
        } else {
          notify('error', 'couldn’t bring that export back — it may be out of space on this device')
        }
      },
    })
  }, [v, notify, selectedId])

  const moveWithToast = useCallback((project: VideoProject, target: KanbanStage) => {
    const res = v.moveCard(project.id, target)
    if (!res.ok) {
      notify('error', res.error ?? 'that move isn’t available yet')
      return
    }
    lastStageRef.current.delete(project.id)
    if (target === 'generation') {
      notify('info', `“${truncateSubject(project.title)}” — making your ${kindLabel(project.kind)}`)
    } else {
      notify('info', `“${truncateSubject(project.title)}” moved to ${kanbanStageLabel(target)}`)
    }
  }, [v, notify])

  const finishGenerate = () => {
    const input: CreateVideoInput = {
      title: wizardTitle.trim() || undefined,
      kind,
      speakerNotes: kind === 'ppt' ? speakerNotes : undefined,
      podcastRate: kind === 'podcast' ? podcastRate : undefined,
      noteIds: pickedNotes.map((n) => n.id),
      noteTitles: pickedNotes.map((n) => n.title),
      formatId,
      resolution,
      style,
      captions,
    }
    const created = v.createExport(input)
    if (!created) {
      notify('error', v.saveError || 'couldn’t start your export — pick at least one note and try again')
      return
    }
    // Land on the board: the card sits in scripting while the worker
    // writes (its stage toasts announce progress from there).
    setTab('board')
  }

  const downloadVideoFile = async (project: VideoProject, format: VideoDownloadFormat) => {
    if (downloading) return
    setDownloading(true)
    try {
      const res = await v.ensureDownload(project.id, format)
      if (!res) {
        notify('error', `couldn’t make a ${downloadFormatOf(format).label} file in this browser — try webm`)
        return
      }
      setDlFormat(format)
      try { getContainer().uiStatePrefs.saveUiState({ videoDownloadFormat: format }) } catch { /* place-keeping is best-effort */ }
      triggerAnchorDownload(res.url, res.fileName)
    } finally {
      setDownloading(false)
    }
  }

  const downloadPptx = async (project: VideoProject) => {
    if (downloading) return
    setDownloading(true)
    try {
      const res = await v.ensureDownload(project.id, 'pptx')
      if (!res) {
        notify('error', 'couldn’t build the slides file — try again')
        return
      }
      triggerAnchorDownload(res.url, res.fileName)
    } finally {
      setDownloading(false)
    }
  }

  const exportMatches = () => {
    downloadTextFile(
      `exports-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(visible, null, 2),
      'application/json',
    )
  }

  /** One honest line about where a card is and what happens next. */
  const stageLine = (project: VideoProject): string => {
    const col = kanbanStageOf(project)
    const kind = kindOf(project)
    if (project.status === 'failed') return `needs attention · ${kindLabel(kind)}`
    if (project.status === 'processing') {
      if (col === 'generation') return `making your ${kindLabel(kind)}… ${project.progress}%`
      if (col === 'approval') return 'writing your updated script…'
      return `${stageLabel(project.stage)}… ${project.progress}%`
    }
    if (col === 'approval') return 'script ready — review & accept'
    if (col === 'scripting') return project.scenes.length > 0 ? 'script ready — back in scripting' : 'waiting to start'
    if (col === 'generation') return 'accepted — ready to generate'
    return 'ready to download'
  }

  const kindTag = (project: VideoProject) => {
    const kind = kindOf(project)
    const Icon = KIND_ICONS[kind]
    return (
      <span className={`pill export-kind-tag kind-${kind}`}>
        <Icon size={13} aria-hidden="true" /> {kindLabel(kind)}
      </span>
    )
  }

  // ---- wizard panels ------------------------------------------------------
  const wizardNotesPanel = (
    <div>
      <PageHeader
        title="pick your notes"
        subtitle="the notes you saved become the export — pick at least one, in the order they should flow."
      />
      {notes.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="no notes to export yet"
          description="save a link or a few lines in your notebook first — then turn them into a video, slides, or an episode here."
          action={(
            <Button variant="outlined" className="g-btn g-btn-light" onClick={() => onOpenApp('notebook')}>
              open notebook
            </Button>
          )}
        />
      ) : (
        <>
          <SearchField value={noteQuery} onChange={setNoteQuery} placeholder="filter your notes…" ariaLabel="Filter notes to export" />
          <p className="tiny muted video-pick-hint" aria-live="polite">
            {pickedIds.length === 0
              ? 'nothing picked yet — tap a note to include it.'
              : `${pickedIds.length} picked · the script follows this order`}
          </p>
          <div className="video-note-list" role="group" aria-label="Your saved notes">
            {filteredNotes.map((note) => {
              const pickIndex = pickedIds.indexOf(note.id)
              const picked = pickIndex >= 0
              const snippet = note.summary || note.content
              return (
                <div
                  key={note.id}
                  className={`video-note-row${picked ? ' is-picked' : ''}`}
                  onClick={() => togglePick(note.id)}
                >
                  <Checkbox
                    size="small"
                    checked={picked}
                    onChange={() => togglePick(note.id)}
                    onClick={(e) => e.stopPropagation()}
                    slotProps={{ input: { 'aria-label': `Include note ${note.title} in export` } }}
                  />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span className="video-note-title">{note.title}</span>
                    <span className="video-note-snippet">
                      {note.date}{note.links.length ? ` · ${note.links.length} link${note.links.length === 1 ? '' : 's'}` : ''} · {snippet}
                    </span>
                  </span>
                  {picked && <span className="pill pill-soft" aria-label={`picked number ${pickIndex + 1}`}>{pickIndex + 1}</span>}
                </div>
              )
            })}
            {filteredNotes.length === 0 && (
              <p className="tiny muted">no notes match “{noteQuery}” — clear the filter to see them all.</p>
            )}
          </div>
        </>
      )}
    </div>
  )

  const wizardFormatPanel = (
    <div>
      <PageHeader
        title="what should it become?"
        subtitle="pick the format — the card carries this tag all the way across the board."
      />
      <div className="theme-options" role="radiogroup" aria-label="Export format">
        {EXPORT_KINDS.map((k) => {
          const selectedKind = k.id === kind
          const Icon = KIND_ICONS[k.id]
          return (
            <ButtonBase
              key={k.id}
              type="button"
              role="radio"
              aria-checked={selectedKind}
              aria-label={`${k.label} — ${k.desc}`}
              className={selectedKind ? 'theme-option is-selected export-kind-option' : 'theme-option export-kind-option'}
              onClick={() => setKind(k.id)}
              sx={{ justifyContent: 'flex-start', textAlign: 'left', borderRadius: '14px' }}
            >
              <span className="app-icon small-icon export-kind-icon" aria-hidden="true"><Icon size={18} /></span>
              <span className="theme-option-text">
                <strong>{k.label}</strong>
                <span>{k.desc}</span>
              </span>
            </ButtonBase>
          )
        })}
      </div>
    </div>
  )

  const wizardDetailsPanel = kind === 'video' ? (
    <div>
      <PageHeader
        title="choose a size"
        subtitle="the same scenes, shaped for where the video will live."
      />
      <div className="theme-options" role="radiogroup" aria-label="Video size">
        {VIDEO_FORMATS.map((fmt) => {
          const selectedFmt = fmt.id === formatId
          return (
            <ButtonBase
              key={fmt.id}
              type="button"
              role="radio"
              aria-checked={selectedFmt}
              aria-label={`${fmt.label} — ${fmt.desc}`}
              className={selectedFmt ? 'theme-option is-selected video-format-option' : 'theme-option video-format-option'}
              onClick={() => setFormatId(fmt.id)}
              sx={{ justifyContent: 'flex-start', textAlign: 'left', borderRadius: '14px' }}
            >
              <span className={`video-format-shape video-format-shape-${fmt.id}`} aria-hidden="true" />
              <span className="theme-option-text">
                <strong>{fmt.label} · {fmt.aspectLabel}</strong>
                <span>{fmt.desc}</span>
              </span>
            </ButtonBase>
          )
        })}
      </div>
      <div className="ui-field">
        <span className="g-label" id="video-resolution-label">resolution</span>
        <OptionSelector
          ariaLabelledBy="video-resolution-label"
          layout="pills"
          value={resolution}
          onChange={(val) => setResolution(val as VideoResolution)}
          options={VIDEO_RESOLUTIONS.map((r) => ({ id: r.id, label: r.label }))}
        />
        <p className="muted tiny ui-field-hint">
          {VIDEO_RESOLUTIONS.find((r) => r.id === resolution)?.desc} · this canvas: {dims.width} × {dims.height} pixels.
        </p>
      </div>
      <div className="ui-field">
        <span className="g-label" id="video-style-label">look</span>
        <OptionSelector
          ariaLabelledBy="video-style-label"
          value={style}
          onChange={(val) => setStyle(val as VideoStyle)}
          options={VIDEO_STYLES.map((s) => ({ id: s.id, label: s.label, desc: s.desc }))}
        />
        <p className="muted tiny ui-field-hint">how the words sit on screen</p>
      </div>
      <div className="video-caption-row">
        <Switch
          checked={captions}
          onChange={(e) => setCaptions(e.target.checked)}
          slotProps={{ input: { 'aria-label': 'Captions on screen' } }}
        />
        <span>
          <strong>captions on screen</strong>
          <span className="tiny muted video-caption-desc">the scene title runs along the bottom, like subtitles.</span>
        </span>
      </div>
    </div>
  ) : kind === 'ppt' ? (
    <div>
      <PageHeader
        title="set up your slides"
        subtitle="one slide per scene, widescreen 16 : 9 — a real .pptx you can present anywhere."
      />
      <div className="ui-field">
        <span className="g-label" id="ppt-theme-label">slides theme</span>
        <OptionSelector
          ariaLabelledBy="ppt-theme-label"
          value={style}
          onChange={(val) => setStyle(val as VideoStyle)}
          options={VIDEO_STYLES.map((s) => ({ id: s.id, label: s.label, desc: s.desc }))}
        />
        <p className="muted tiny ui-field-hint">the ground and ink your slides are made with</p>
      </div>
      <div className="video-caption-row">
        <Switch
          checked={speakerNotes}
          onChange={(e) => setSpeakerNotes(e.target.checked)}
          slotProps={{ input: { 'aria-label': 'Speaker notes from source notes' } }}
        />
        <span>
          <strong>speaker notes</strong>
          <span className="tiny muted video-caption-desc">each slide carries a note naming the notebook note it came from.</span>
        </span>
      </div>
    </div>
  ) : (
    <div>
      <PageHeader
        title="set up your episode"
        subtitle="your device’s voice reads the script aloud — pick the pace it speaks at."
      />
      <div className="ui-field">
        <span className="g-label" id="podcast-pace-label">speaking pace</span>
        <OptionSelector
          ariaLabelledBy="podcast-pace-label"
          value={podcastPace}
          onChange={(val) => setPodcastPace(val)}
          options={PODCAST_PACES.map((p) => ({ id: p.id, label: p.label, desc: p.desc }))}
        />
        <p className="muted tiny ui-field-hint">playback uses your browser’s built-in voice, right on this device.</p>
      </div>
      <p className="tiny muted">the ready episode downloads its script and timed subtitles — the voice itself plays live in the card, and no audio file is recorded.</p>
    </div>
  )

  const configSummary = (k: ExportKind): string => {
    if (k === 'ppt') return `${VIDEO_STYLES.find((s) => s.id === style)?.label} theme · 16 : 9 · speaker notes ${speakerNotes ? 'on' : 'off'}`
    if (k === 'podcast') return `${PODCAST_PACES.find((p) => p.id === podcastPace)?.label} pace · device voice`
    return `${formatOf(formatId).label} · ${resolution} · ${VIDEO_STYLES.find((s) => s.id === style)?.label} · captions ${captions ? 'on' : 'off'}`
  }

  const wizardReviewPanel = (
    <div>
      <PageHeader
        title="review & create"
        subtitle="creating puts the card in scripting — the script is written in the background, then waits in approval for your review."
      />
      {pickedNotes.length === 0 && (
        <StatusBanner tone="warning">no notes picked — go back a step and choose at least one note.</StatusBanner>
      )}
      <LabeledField
        id="export-title"
        label="title"
        hint="leave empty and we use your first note"
        size="small"
        fullWidth
        value={wizardTitle}
        onChange={(e) => setWizardTitle(e.target.value)}
        placeholder={deriveVideoTitle(pickedNotes.map((n) => n.title))}
        slotProps={{ input: { 'aria-label': 'Export title' } }}
      />
      <dl className="video-review">
        <div><dt>from your notes</dt><dd>{pickedNotes.map((n) => n.title).join(' · ') || '—'}</dd></div>
        <div><dt>format</dt><dd>{kindLabel(kind)}</dd></div>
        <div><dt>configuration</dt><dd>{configSummary(kind)}</dd></div>
        <div><dt>the journey</dt><dd>scripting → approval → generation → ready</dd></div>
        <div><dt>length</dt><dd>about {estimatedUnits} {unitLabel(kind)}{estimatedUnits === 1 ? '' : 's'} · ~{estimatedSeconds} seconds</dd></div>
      </dl>
    </div>
  )

  const wizardPanel = (
    <div className="tab-panel" id="export-panel-create" role="region" aria-label="Export notes">
      <SurfaceCard className="bo-panel video-wizard">
        <PageHeader
          title="export notes"
          subtitle="a few steps from saved notes to a finished file — it starts in scripting, and you approve the script before anything is made."
          actions={(
            <Button variant="text" size="small" onClick={() => { setSelectedId(null); setTab('board') }}>
              board ({v.videos.length})
            </Button>
          )}
        />
        {v.saveError && <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner>}
        <Stepper activeStep={step} alternativeLabel className="video-stepper" aria-label="Export steps">
          {WIZARD_STEPS.map((label) => (
            <Step key={label}><StepLabel>{label}</StepLabel></Step>
          ))}
        </Stepper>
        {step === 0 && wizardNotesPanel}
        {step === 1 && wizardFormatPanel}
        {step === 2 && wizardDetailsPanel}
        {step === 3 && wizardReviewPanel}
        <div className="bo-actions video-wizard-actions">
          {step > 0 && (
            <Button variant="outlined" size="small" onClick={() => setStep((s) => Math.max(0, s - 1))}>
              back
            </Button>
          )}
          {step < 3 ? (
            <Button
              variant="contained"
              size="small"
              disabled={step === 0 && (pickedNotes.length === 0 || notes.length === 0)}
              onClick={() => setStep((s) => Math.min(3, s + 1))}
            >
              continue
            </Button>
          ) : (
            <Button
              variant="contained"
              size="small"
              disabled={pickedNotes.length === 0}
              onClick={finishGenerate}
              startIcon={<Download size={16} aria-hidden="true" />}
            >
              create export
            </Button>
          )}
          {step === 0 && pickedIds.length === 0 && notes.length > 0 && (
            <span className="tiny muted">pick at least one note to continue</span>
          )}
        </div>
      </SurfaceCard>
    </div>
  )

  // ---- detail -------------------------------------------------------------
  const detailDirty = Boolean(selected && detailTitle.trim() && detailTitle.trim() !== selected.title)

  const saveDetailTitle = () => {
    if (!selected || !detailDirty) return
    if (v.renameVideo(selected.id, detailTitle)) {
      notify('updated', crudToastText('updated', 'export', detailTitle))
    } else {
      notify('error', 'couldn’t save the new title — please try again')
    }
  }

  const submitThoughts = () => {
    if (!selected) return
    const thought = thoughtsDraft.trim()
    if (!thought) return
    lastStageRef.current.delete(selected.id)
    if (v.reviseWithThoughts(selected.id, thought)) {
      setThoughtsDraft('')
      notify('info', `“${truncateSubject(selected.title)}” — rewriting your script with your thoughts`)
    } else {
      notify('error', 'couldn’t send your thoughts — please try again')
    }
  }

  /** Accept a drafted script from anywhere (detail button or the
   *  card's approve action): generation starts, toasts announce it.
   *  A card manually parked back in scripting walks through approval
   *  first — forward moves are one honest step at a time. */
  const acceptFor = (project: VideoProject) => {
    lastStageRef.current.delete(project.id)
    if (kanbanStageOf(project) === 'scripting') {
      const parked = v.moveCard(project.id, 'approval')
      if (!parked.ok) {
        notify('error', parked.error ?? 'couldn’t move that script to approval')
        return
      }
    }
    if (v.acceptAndGenerate(project.id)) {
      notify('info', `“${truncateSubject(project.title)}” — making your ${kindLabel(project.kind)}`)
    } else {
      notify('error', v.saveError || 'couldn’t start generation — please try again')
    }
  }

  const acceptScript = () => {
    if (selected) acceptFor(selected)
  }

  const moveButtons = (project: VideoProject, withLabels: boolean) => {
    const col = kanbanStageOf(project)
    const idx = KANBAN_ORDER.indexOf(col)
    const prev = KANBAN_ORDER[idx - 1]
    const next = KANBAN_ORDER[idx + 1]
    const prevVerdict = prev ? canMoveTo(project, prev) : null
    const nextVerdict = next ? canMoveTo(project, next) : null
    return (
      <>
        <Button
          variant={withLabels ? 'text' : 'outlined'}
          size="small"
          className="g-btn g-btn-text g-btn-small"
          sx={withLabels ? undefined : { minWidth: 34, px: 0.5 }}
          disabled={!prev || !prevVerdict?.ok}
          title={prev ? (prevVerdict?.ok ? `Move back to ${kanbanStageLabel(prev)}` : prevVerdict?.reason) : 'Already at scripting'}
          aria-label={prev ? `Move ${project.title} back to ${kanbanStageLabel(prev)}` : `Move ${project.title} back`}
          onClick={() => moveWithToast(project, prev!)}
          startIcon={<ChevronLeft size={15} aria-hidden="true" />}
        >
          {withLabels ? 'move back' : ''}
        </Button>
        <Button
          variant={withLabels ? 'text' : 'outlined'}
          size="small"
          className="g-btn g-btn-text g-btn-small"
          sx={withLabels ? undefined : { minWidth: 34, px: 0.5 }}
          disabled={!next || !nextVerdict?.ok}
          title={next ? (nextVerdict?.ok ? `Move forward to ${kanbanStageLabel(next)}` : nextVerdict?.reason) : 'Already in ready'}
          aria-label={next ? `Move ${project.title} forward to ${kanbanStageLabel(next)}` : `Move ${project.title} forward`}
          onClick={() => moveWithToast(project, next!)}
          endIcon={<ChevronRight size={15} aria-hidden="true" />}
        >
          {withLabels ? 'move forward' : ''}
        </Button>
      </>
    )
  }

  const detailPanel = selected ? (
    <SurfaceCard className="bo-panel">
      <div className="bo-actions" style={{ paddingTop: 0 }}>
        <Button
          variant="text"
          size="small"
          onClick={() => { stopSpeech(); setSelectedId(null) }}
          startIcon={<ArrowLeft size={15} aria-hidden="true" />}
          aria-label="Back to the export board"
        >
          export board
        </Button>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
          {kindTag(selected)}
          <span className="pill pill-soft">{kanbanStageLabel(kanbanStageOf(selected))}</span>
        </span>
      </div>
      <PageHeader
        title={selected.title}
        subtitle={`${stageLine(selected)} · made ${formatDay(selected.createdAt)} at ${formatClock(selected.createdAt)}`}
      />
      {v.saveError && <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner>}

      {selected.status === 'failed' && (
        <StatusBanner
          tone="error"
          actionLabel="try again"
          onAction={() => { lastStageRef.current.delete(selected.id); v.retryCard(selected.id) }}
        >
          {selected.error || 'this export couldn’t be made. try again, or add your thoughts in scripting.'}
        </StatusBanner>
      )}

      {selected.status === 'processing' && kanbanStageOf(selected) === 'scripting' && (
        <>
          <StatusBanner tone="info">
            {stageLabel(selected.stage)}… {selected.progress}% — the script is being written in the background; you can leave this card and it keeps going.
          </StatusBanner>
          <LinearProgress variant="determinate" value={selected.progress} className="video-progress" aria-label={`${stageLabel(selected.stage)}, ${selected.progress} percent`} />
        </>
      )}
      {selected.status === 'processing' && kanbanStageOf(selected) === 'approval' && (
        <StatusBanner tone="info">writing your updated script with your thoughts…</StatusBanner>
      )}
      {selected.status === 'processing' && kanbanStageOf(selected) === 'generation' && (
        <>
          <StatusBanner tone="info">
            making your {kindLabel(selected.kind)}… {selected.progress}% — it lands in ready when the file is made.
          </StatusBanner>
          <LinearProgress variant="determinate" value={selected.progress} className="video-progress" aria-label={`making your ${kindLabel(selected.kind)}, ${selected.progress} percent`} />
        </>
      )}

      {selected.story && selected.story.chapters.length > 0 && (
        <div className="video-story-block">
          <h3 className="video-story-head">the story</h3>
          {selected.story.logline && <p className="video-story-logline">{selected.story.logline}</p>}
          <ol className="video-story-chapters">
            {selected.story.chapters.map((chapter) => (
              <li key={chapter.id}>
                <strong>{chapter.title}</strong>
                <span>{chapter.body}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {selected.status !== 'ready' && selected.scenes.length > 0 && (
        <div className="video-story-block">
          <h3 className="video-story-head">the {unitLabel(selected.kind)}s</h3>
          <ol className="video-story-chapters">
            {selected.scenes.map((scene) => (
              <li key={scene.id}>
                <strong>{scene.title}</strong>
                {scene.body && <span>{scene.body}</span>}
                {scene.bullets.length > 0 && (
                  <span>{scene.bullets.join(' · ')}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {(kanbanStageOf(selected) === 'approval' || kanbanStageOf(selected) === 'scripting') && selected.scenes.length > 0 && (
        <div className="export-approval-box">
          <h3 className="video-story-head">review the script</h3>
          <p className="tiny muted" style={{ marginTop: 0 }}>
            read it over, add your thoughts and the script is rewritten around them — or accept it and the {kindLabel(selected.kind)} is made.
          </p>
          {(selected.thoughts?.length ?? 0) > 0 && (
            <ul className="export-thoughts-list" aria-label="Your thoughts so far">
              {selected.thoughts!.map((thought, i) => (
                <li key={`${selected.id}-thought-${i}`} className="tiny muted">“{thought}”</li>
              ))}
            </ul>
          )}
          <TextField
            id="export-thoughts"
            label="your thoughts"
            placeholder="make the opening punchier, keep the harbour story…"
            multiline
            rows={3}
            fullWidth
            size="small"
            value={thoughtsDraft}
            onChange={(e) => setThoughtsDraft(e.target.value)}
            slotProps={{ input: { 'aria-label': 'Your thoughts on the script' } }}
          />
          <div className="bo-actions">
            <Button
              variant="outlined"
              size="small"
              disabled={!thoughtsDraft.trim() || selected.status === 'processing'}
              onClick={submitThoughts}
            >
              update script with my thoughts
            </Button>
            <Button
              variant="contained"
              size="small"
              disabled={selected.status === 'processing'}
              onClick={acceptScript}
            >
              accept script &amp; generate
            </Button>
          </div>
        </div>
      )}

      {selected.status === 'ready' && kindOf(selected) === 'video' && <VideoStage project={selected} />}
      {selected.status === 'ready' && kindOf(selected) === 'ppt' && (
        <div className="export-slides-preview" aria-label={`${selected.title} slides preview`}>
          {selected.scenes.map((scene, i) => (
            <div key={scene.id} className={`export-slide-thumb video-stage-${selected.style}`}>
              <span className="tiny muted">slide {i + 1}</span>
              <strong>{scene.title}</strong>
              {scene.body && <span className="tiny">{scene.body}</span>}
              {scene.bullets.length > 0 && <span className="tiny muted">{scene.bullets.join(' · ')}</span>}
            </div>
          ))}
        </div>
      )}
      {selected.status === 'ready' && kindOf(selected) === 'podcast' && (
        <div className="export-episode-preview">
          <p className="tiny muted" style={{ marginTop: 0 }}>
            played with your device voice, right here — the script and timed subtitles download below.
          </p>
          <ol className="video-story-chapters">
            {selected.scenes.map((scene) => (
              <li key={scene.id}>
                <strong>{scene.title}</strong>
                {scene.body && <span>{scene.body}</span>}
              </li>
            ))}
          </ol>
        </div>
      )}

      <LabeledField
        id="export-detail-title"
        label="title"
        hint="renaming saves right away"
        size="small"
        fullWidth
        value={detailTitle}
        onChange={(e) => setDetailTitle(e.target.value)}
        slotProps={{ input: { 'aria-label': 'Export title' } }}
      />
      <div className="bo-actions" style={{ paddingTop: 6 }}>
        {detailDirty && (
          <Button variant="contained" size="small" onClick={saveDetailTitle}>
            Save changes
          </Button>
        )}
      </div>

      <dl className="video-review">
        <div><dt>format</dt><dd>{kindOf(selected) === 'video' ? `${formatOf(selected.formatId).label} · ${selected.resolution} · ${selected.width} × ${selected.height}px` : kindOf(selected) === 'ppt' ? `slides · widescreen 16 : 9 · ${selected.style} theme${selected.speakerNotes ? ' · speaker notes on' : ''}` : `podcast episode · pace ${selected.podcastRate ?? 1}`}</dd></div>
        <div><dt>from your notes</dt><dd>{selected.noteTitles.join(' · ') || '—'}</dd></div>
        <div><dt>{unitLabel(selected.kind)}s</dt><dd>{selected.scenes.length} · ~{Math.round(totalDurationSec(selected.scenes))} seconds</dd></div>
        <div><dt>your thoughts</dt><dd>{selected.thoughts?.length ?? 0} shared with the script</dd></div>
        <div><dt>stage</dt><dd>{kanbanStageLabel(kanbanStageOf(selected))} · updated {formatDay(selected.updatedAt)} at {formatClock(selected.updatedAt)}</dd></div>
      </dl>

      <div className="bo-actions video-detail-actions">
        {selected.status === 'ready' && kindOf(selected) === 'video' && (
          <>
            <ButtonGroup variant="contained" size="small" aria-label="Download video">
              <Button
                disabled={downloading}
                onClick={() => void downloadVideoFile(selected, dlFormat)}
                startIcon={<Download size={16} aria-hidden="true" />}
              >
                {downloading ? `making ${downloadFormatOf(dlFormat).label.toLowerCase()}…` : `download ${downloadFormatOf(dlFormat).label.toLowerCase()}`}
              </Button>
              <Button
                aria-label="Choose download format"
                aria-haspopup="menu"
                aria-expanded={menuAnchor !== null}
                disabled={downloading}
                onClick={(e) => setMenuAnchor(e.currentTarget)}
                sx={{ px: 0.75 }}
              >
                <ChevronDown size={16} aria-hidden="true" />
              </Button>
            </ButtonGroup>
            <Menu anchorEl={menuAnchor} open={menuAnchor !== null} onClose={() => setMenuAnchor(null)} aria-label="Download format">
              {VIDEO_DOWNLOAD_FORMATS.map((f) => {
                const off = formatsOk !== null && !formatsOk.includes(f.id)
                return (
                  <MenuItem
                    key={f.id}
                    disabled={off}
                    selected={f.id === dlFormat}
                    onClick={() => { setMenuAnchor(null); void downloadVideoFile(selected, f.id) }}
                  >
                    <ListItemText primary={f.label} secondary={off ? 'not in this browser' : f.desc} />
                  </MenuItem>
                )
              })}
            </Menu>
          </>
        )}
        {selected.status === 'ready' && kindOf(selected) === 'ppt' && (
          <Button
            variant="contained"
            size="small"
            disabled={downloading}
            onClick={() => void downloadPptx(selected)}
            startIcon={<Download size={16} aria-hidden="true" />}
          >
            {downloading ? 'building your slides…' : 'download pptx'}
          </Button>
        )}
        {selected.status === 'ready' && kindOf(selected) === 'podcast' && (
          <Button
            variant="contained"
            size="small"
            disabled={!speechAvailable}
            onClick={() => playEpisode(selected)}
            startIcon={speaking ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
          >
            {speaking ? 'stop episode' : speechAvailable ? 'play episode' : 'voice playback not in this browser'}
          </Button>
        )}
        <Button
          variant="outlined"
          size="small"
          disabled={selected.scenes.length === 0}
          onClick={() => downloadTextFile(`${slugOf(selected)}-script.md`, exportScriptMarkdown(selected))}
        >
          download script
        </Button>
        {selected.status === 'ready' && kindOf(selected) === 'podcast' && (
          <Button
            variant="outlined"
            size="small"
            onClick={() => downloadTextFile(`${slugOf(selected)}.srt`, podcastSrt(selected), 'text/plain')}
          >
            download subtitles
          </Button>
        )}
        <Button
          variant="outlined"
          size="small"
          disabled={selected.status === 'processing'}
          onClick={() => { lastStageRef.current.delete(selected.id); v.makeAgain(selected.id) }}
          startIcon={<RefreshCw size={15} aria-hidden="true" />}
        >
          make again
        </Button>
        {moveButtons(selected, true)}
        <Button variant="text" size="small" color="error" onClick={() => setPendingDelete(selected)} startIcon={<Trash2 size={15} aria-hidden="true" />}>
          delete
        </Button>
      </div>
    </SurfaceCard>
  ) : null

  // ---- board --------------------------------------------------------------
  const doClearAll = () => {
    const snapshot = v.clearAllVideos()
    setConfirmClear(false)
    setSelectedId(null)
    if (snapshot.length === 0) return
    notify('deleted', `${snapshot.length} export${snapshot.length === 1 ? '' : 's'} deleted`, {
      actionLabel: 'Undo',
      onAction: () => {
        if (v.undoClearAll(snapshot)) {
          notify('restored', `${snapshot.length} export${snapshot.length === 1 ? '' : 's'} restored`)
        } else {
          notify('error', 'couldn’t bring your exports back — they may be out of space on this device')
        }
      },
    })
  }

  const renderCard = (project: VideoProject) => {
    const kind = kindOf(project)
    const working = project.status === 'processing'
    const col = kanbanStageOf(project)
    const colIdx = KANBAN_ORDER.indexOf(col)
    const prevStage = KANBAN_ORDER[colIdx - 1]
    const nextStage = KANBAN_ORDER[colIdx + 1]
    const prevVerdict = prevStage ? canMoveTo(project, prevStage) : null
    const nextVerdict = nextStage ? canMoveTo(project, nextStage) : null
    const canApprove = col === 'approval' && project.status === 'awaiting-approval'
    return (
      <article
        key={project.id}
        className={`export-card kind-${kind}${dragId === project.id ? ' is-dragging' : ''}${project.status === 'failed' ? ' is-failed' : ''}`}
        draggable={!working}
        onDragStart={(e) => {
          setDragId(project.id)
          e.dataTransfer.setData('text/plain', project.id)
          e.dataTransfer.effectAllowed = 'move'
        }}
        onDragEnd={() => { setDragId(null); setOverStage(null) }}
        aria-label={`${project.title} — ${kindLabel(kind)}, ${kanbanStageLabel(kanbanStageOf(project))}`}
      >
        <div className="export-card-top">
          {kindTag(project)}
          <span className="tiny muted export-card-date">{formatDay(project.updatedAt)}</span>
        </div>
        {renamingId === project.id ? (
          <InlineRenameForm
            value={renameDraft}
            onChange={setRenameDraft}
            onSave={() => {
              const title = renameDraft.trim()
              if (title && v.renameVideo(project.id, title)) {
                notify('updated', crudToastText('updated', 'export', title))
              } else if (title) {
                notify('error', 'couldn’t save the new title — please try again')
              }
              setRenamingId(null)
            }}
            onCancel={() => setRenamingId(null)}
            ariaLabel={`Rename export ${project.title}`}
          />
        ) : (
          <button type="button" className="export-card-title" onClick={() => openExport(project.id)} aria-label={`Open ${project.title}`} title={project.title}>
            {project.title}
          </button>
        )}
        <p className="tiny muted export-card-meta">{stageLine(project)}</p>
        {working && (
          <LinearProgress variant="determinate" value={project.progress} className="video-progress export-card-progress" aria-label={`${stageLine(project)}`} />
        )}
        {project.status === 'failed' && project.error && (
          <p className="tiny export-card-error">{project.error}</p>
        )}
        <p className="tiny muted export-card-meta">
          from {project.noteTitles[0] || 'your notes'}{project.noteTitles.length > 1 ? ` +${project.noteTitles.length - 1} more` : ''}
          {project.scenes.length > 0 ? ` · ${project.scenes.length} ${unitLabel(kind)}${project.scenes.length === 1 ? '' : 's'}` : ''}
          {(project.thoughts?.length ?? 0) > 0 ? ` · ${project.thoughts!.length} thought${project.thoughts!.length === 1 ? '' : 's'}` : ''}
        </p>
        <div className="export-card-actions">
          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => openExport(project.id)} aria-label={`Open ${project.title}`} title={`Open ${project.title}`}>
            <ArrowUpRight size={17} aria-hidden="true" />
          </Button>
          <Button
            variant="outlined"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            disabled={!prevStage || !prevVerdict?.ok}
            title={prevStage ? (prevVerdict?.ok ? `Move back to ${kanbanStageLabel(prevStage)}` : prevVerdict?.reason) : 'Already at scripting'}
            aria-label={prevStage ? `Move ${project.title} back to ${kanbanStageLabel(prevStage)}` : `Move ${project.title} back`}
            onClick={() => moveWithToast(project, prevStage!)}
          >
            <ChevronLeft size={17} aria-hidden="true" />
          </Button>
          <Button
            variant="outlined"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            disabled={!nextStage || !nextVerdict?.ok}
            title={nextStage ? (nextVerdict?.ok ? `Move forward to ${kanbanStageLabel(nextStage)}` : nextVerdict?.reason) : 'Already in ready'}
            aria-label={nextStage ? `Move ${project.title} forward to ${kanbanStageLabel(nextStage)}` : `Move ${project.title} forward`}
            onClick={() => moveWithToast(project, nextStage!)}
          >
            <ChevronRight size={17} aria-hidden="true" />
          </Button>
          <Button
            variant={canApprove ? 'contained' : 'outlined'}
            color={canApprove ? 'success' : 'inherit'}
            size="small"
            className="g-btn g-btn-small"
            disabled={!canApprove}
            title={canApprove ? 'Approve this script and start generation' : 'Approve from the approval column, once the script is drafted'}
            aria-label={`Approve ${project.title}`}
            onClick={() => acceptFor(project)}
          >
            <Check size={17} aria-hidden="true" />
          </Button>
          <Button
            variant="text"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            onClick={() => { setRenamingId(project.id); setRenameDraft(project.title) }}
            aria-label={`Rename ${project.title}`}
            title={`Rename ${project.title}`}
          >
            <Pencil size={17} aria-hidden="true" />
          </Button>
          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" color="error" onClick={() => setPendingDelete(project)} aria-label={`Delete ${project.title}`} title={`Delete ${project.title}`}>
            <Trash2 size={17} aria-hidden="true" />
          </Button>
        </div>
      </article>
    )
  }

  const boardPanel = selected ? detailPanel : (
    <div className="tab-panel" id="export-panel-board" role="tabpanel" aria-labelledby="export-tab-board">
      <div className="export-board-head">
        <PageHeader
          title="your exports"
          subtitle="scripting writes the script, approval is your review, generation makes the file — drag a card, or use its arrows, to move it."
        />
        {v.saveError && <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner>}
        <div className="bo-listbar">
          <SearchField value={query} onChange={setQuery} placeholder="filter exports…" ariaLabel="Filter exports" />
          <TextField
            select
            size="small"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as 'all' | ExportKind)}
            slotProps={{ select: { 'aria-label': 'Filter exports by format' } }}
          >
            <MenuItem value="all">all formats</MenuItem>
            {EXPORT_KINDS.map((k) => (
              <MenuItem key={k.id} value={k.id}>{k.label}</MenuItem>
            ))}
          </TextField>
          <ExportMenu items={[
            { label: 'export matches', title: 'Download the exports shown now as JSON', onClick: exportMatches },
            { label: 'scripts (.md)', title: 'Download every shown script as markdown', onClick: () => downloadTextFile(`export-scripts-${new Date().toISOString().slice(0, 10)}.md`, visible.map((x) => exportScriptMarkdown(x)).join('\n\n---\n\n')) },
          ]} />
        </div>
      </div>

      {v.videos.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="no exports yet"
          description="tap export notes above, pick a few notes, and choose video, ppt, or podcast — the card starts in scripting."
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title="no exports match"
          description="clear the filter to see the whole board again."
        />
      ) : (
        <div className="export-board" role="group" aria-label="Export board">
          {columns.map(({ stage, items }) => {
            const info = KANBAN_STAGES.find((s) => s.id === stage)!
            return (
              <section
                key={stage}
                className={`export-column${overStage === stage ? ' is-over' : ''}`}
                data-stage={stage}
                aria-label={`${info.label} column, ${items.length} card${items.length === 1 ? '' : 's'}`}
                onDragOver={(e) => { e.preventDefault(); setOverStage(stage) }}
                onDragLeave={() => setOverStage((cur) => (cur === stage ? null : cur))}
                onDrop={(e) => {
                  e.preventDefault()
                  const id = dragId ?? e.dataTransfer.getData('text/plain')
                  setDragId(null)
                  setOverStage(null)
                  const project = id ? v.videos.find((x) => x.id === id) : undefined
                  if (project && kanbanStageOf(project) !== stage) moveWithToast(project, stage)
                }}
              >
                <header className="export-column-head">
                  <strong>{info.label}</strong>
                  <span className="pill pill-soft export-column-count">{items.length}</span>
                  <span className="tiny muted export-column-desc">{info.desc}</span>
                </header>
                <div className="export-column-cards">
                  {items.map(renderCard)}
                  {items.length === 0 && (
                    <p className="tiny muted export-column-empty">nothing here yet</p>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      )}

      {v.videos.length > 0 && (
        <div className="bo-actions">
          <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => setConfirmClear(true)} aria-label="Clear all exports">
            clear all exports
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={confirmClear}
        title={`delete ${v.videos.length} export${v.videos.length === 1 ? '' : 's'}?`}
        description="they’ll be gone from the board. you can undo right after."
        confirmLabel="delete all exports"
        onConfirm={doClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )

  return (
    <>
    <AppTabs
      ariaLabel="export sections"
      storageId="export"
      title={appInfo.title}
      subtitle={appInfo.why}
      icon={<AppIcon id="export" fallback={appInfo.icon} />}
      createButton={<CreateButton label="Export notes" shortLabel="Export" onClick={goCreate} ariaLabel="Export notes" />}
      helpButton={<AppHelp app={appInfo} />}
      value={tab}
      onChange={(id) => { stopSpeech(); setSelectedId(null); setTab(id as Tab) }}
      tabs={[
        { id: 'board', label: `board (${v.videos.length})`, icon: LayoutGrid },
      ]}
    >
      {tab === 'create' && wizardPanel}
      {tab === 'board' && boardPanel}
    </AppTabs>
    <ConfirmDialog
      open={pendingDelete !== null}
      title={pendingDelete ? `delete “${pendingDelete.title}”?` : 'delete export?'}
      description="it leaves the board right away — you can still undo from the toast after."
      confirmLabel="delete export"
      onConfirm={() => {
        const target = pendingDelete
        setPendingDelete(null)
        if (target) deleteWithUndo(target)
      }}
      onCancel={() => setPendingDelete(null)}
    />
    </>
  )
}

