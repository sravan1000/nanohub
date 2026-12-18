import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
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
  Bookmark,
  ChevronDown,
  Clapperboard,
  Download,
  Mic,
  NotebookPen,
  Presentation,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import { userFacingError } from '../../domain/entities/fallbackReason'
import type { JournalEntry } from '../../domain/entities/JournalEntry'
import {
  buildFallbackScenes,
  deriveVideoTitle,
  downloadFormatOf,
  dimensionsFor,
  formatOf,
  totalDurationSec,
  videoScriptMarkdown,
  VIDEO_DOWNLOAD_FORMATS,
  VIDEO_FORMATS,
  VIDEO_RESOLUTIONS,
  stageLabel,
  VIDEO_STYLES,
  type CreateVideoInput,
  type VideoDownloadFormat,
  type VideoFormatId,
  type VideoProject,
  type VideoResolution,
  type VideoStyle,
} from '../../domain/entities/VideoProject'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type DateRange, type SortSpec } from '../../domain/services/dateRange'
import { getContainer } from '../../application/container'
import { useVideos } from '../../application/hooks/useVideos'
import { useStorageSync } from '../../application/hooks/useStorageSync'
import ActionBar from '../components/ActionBar'
import AppHelp from '../components/AppHelp'
import AppIcon from '../components/AppIcon'
import AppTabs from '../components/AppTabs'
import CollectionView from '../components/CollectionTable'
import ConfirmDialog from '../components/ConfirmDialog'
import CreateButton from '../components/CreateButton'
import EmptyState from '../components/EmptyState'
import { InlineRenameForm, LabeledField } from '../components/LabeledField'
import OptionSelector from '../components/OptionSelector'
import { DateSeg, ExportMenu, SearchField, SortSelect, SortTh, type DateChip } from '../components/ListTools'
import StatusBanner from '../components/StatusBanner'
import VideoStage from '../components/VideoStage'
import { PageHeader, SurfaceCard } from '../components/Surface'
import { useToast, crudToastText, truncateSubject } from '../components/Toast'

interface Props {
  onOpenApp: (id: AppId) => void
}

type Tab = 'create' | 'saved' | 'voice' | 'slides'
const VIDEO_TABS: Tab[] = ['create', 'saved', 'voice', 'slides']
const WIZARD_STEPS = ['notes', 'format', 'voice & slides', 'review'] as const

function downloadTextFile(filename: string, text: string, mime = 'text/markdown') {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function formatDay(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

function SectionHeaderLike({ icon, title, soon }: { icon: React.ReactNode; title: string; soon?: boolean }) {
  return (
    <div className="video-soon-head">
      <span className="app-icon small-icon" aria-hidden="true">{icon}</span>
      <strong>{title}</strong>
      {soon && <span className="pill pill-soft">coming soon</span>}
    </div>
  )
}

export default function NanoVideo({ onOpenApp }: Props) {
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'video')!

  const openDetailRef = useRef<(id: string) => void>(() => {})
  const lastStageRef = useRef(new Map<string, string>())
  const v = useVideos({
    onProgress: ({ stage, project }) => {
      const last = lastStageRef.current.get(project.id)
      if (last === stage) return
      lastStageRef.current.set(project.id, stage)
      const who = `video “${truncateSubject(project.title)}”`
      if (stage === 'story') {
        notify('info', `${who} — writing your story from your notes`)
      } else if (stage === 'scenes') {
        notify('info', `${who} — turning the story into scenes`)
      } else if (stage === 'render') {
        notify('info', `${who} — rendering your video`)
      } else if (stage === 'done') {
        notify('created', `${who} is ready`, {
          actionLabel: 'View',
          onAction: () => openDetailRef.current(project.id),
        })
      } else if (stage === 'failed') {
        notify('error', `${who} needs attention${project.error ? ` — ${userFacingError(project.error)}` : ''}`)
      }
    },
  })

  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().videoTab
      return saved && (VIDEO_TABS as string[]).includes(saved) ? (saved as Tab) : 'saved'
    } catch {
      return 'saved'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ videoTab: tab }) } catch { /* place-keeping is best-effort */ }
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

  const openVideo = useCallback((id: string) => {
    setSelectedId(id)
    setTab('saved')
  }, [])
  useEffect(() => {
    openDetailRef.current = openVideo
  }, [openVideo])

  // ---- wizard state -------------------------------------------------------
  const [step, setStep] = useState(0)
  const [pickedIds, setPickedIds] = useState<string[]>([])
  const [noteQuery, setNoteQuery] = useState('')
  const [formatId, setFormatId] = useState<VideoFormatId>('reel')
  const [resolution, setResolution] = useState<VideoResolution>('1080p')
  const [style, setStyle] = useState<VideoStyle>('calm')
  const [captions, setCaptions] = useState(true)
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
  const estimatedScenes = useMemo(() => buildFallbackScenes(pickedNotes).length, [pickedNotes])
  const estimatedSeconds = useMemo(
    () => Math.round(totalDurationSec(buildFallbackScenes(pickedNotes))),
    [pickedNotes],
  )

  const goCreate = useCallback(() => {
    setSelectedId(null)
    setStep(0)
    setPickedIds([])
    setNoteQuery('')
    setWizardTitle('')
    setFormatId('reel')
    setResolution('1080p')
    setStyle('calm')
    setCaptions(true)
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

  // ---- saved list state ---------------------------------------------------
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortSpec>({ key: 'date', dir: 'desc' })
  const [dateChip, setDateChip] = useState<DateChip>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const dateRange: DateRange = dateChip === 'custom' ? { from: dateFrom, to: dateTo } : dateRangePreset(dateChip)
  const applyDatePreset = useCallback((chip: Exclude<DateChip, 'custom'>) => setDateChip(chip), [])
  const dateActive = dateChip !== 'all'

  const visible = useMemo(() => {
    const { videoService } = getContainer()
    const searched = videoService.filterVideos(v.videos, query)
    const ranged = searched.filter((x) => withinDateRange(x.createdAt, dateRange))
    return sortItems(ranged, sort, (x) => x.createdAt, (x) => x.title, (x) => x.scenes.length)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.videos, query, sort, dateChip, dateFrom, dateTo])

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [detailTitle, setDetailTitle] = useState('')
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
  }, [selected?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const deleteWithUndo = useCallback((video: VideoProject) => {
    const snapshot = v.deleteVideo(video.id)
    if (!snapshot) {
      notify('error', `couldn’t delete video “${truncateSubject(video.title)}”`)
      return
    }
    if (selectedId === video.id) setSelectedId(null)
    notify('deleted', crudToastText('deleted', 'video', video.title), {
      actionLabel: 'Undo',
      onAction: () => {
        if (v.restoreVideo(snapshot)) {
          notify('restored', crudToastText('restored', 'video', snapshot.title))
        } else {
          notify('error', 'couldn’t bring that video back — it may be out of space on this device')
        }
      },
    })
  }, [v, notify, selectedId])

  const finishGenerate = () => {
    const input: CreateVideoInput = {
      title: wizardTitle.trim() || undefined,
      noteIds: pickedNotes.map((n) => n.id),
      noteTitles: pickedNotes.map((n) => n.title),
      formatId,
      resolution,
      style,
      captions,
    }
    const created = v.createAndGenerate(input)
    if (!created) {
      notify('error', v.saveError || 'couldn’t start your video — pick at least one note and try again')
      return
    }
    // No instant "created" toast: the story-stage toast announces the
    // start, and the ready toast (with View) announces completion — an
    // instant created toast would only evict the story step from the
    // 3-toast stack before it can be read.
    openVideo(created.id)
  }

  const downloadVideoFile = async (video: VideoProject, format: VideoDownloadFormat) => {
    if (downloading) return
    setDownloading(true)
    try {
      const res = await v.ensureDownload(video.id, format)
      if (!res) {
        notify('error', `couldn’t make a ${downloadFormatOf(format).label} file in this browser — try webm`)
        return
      }
      setDlFormat(format)
      try { getContainer().uiStatePrefs.saveUiState({ videoDownloadFormat: format }) } catch { /* place-keeping is best-effort */ }
      const a = document.createElement('a')
      a.href = res.url
      a.download = res.fileName
      a.click()
    } finally {
      setDownloading(false)
    }
  }

  const exportMatches = () => {
    downloadTextFile(
      `videos-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(visible, null, 2),
      'application/json',
    )
  }

  const statusMeta = (video: VideoProject): string => {
    const fmt = formatOf(video.formatId).label
    const size = `${fmt} · ${video.resolution} · ${video.width} × ${video.height}`
    if (video.status === 'processing') return `${stageLabel(video.stage)} · ${video.progress}%`
    if (video.status === 'failed') return `needs attention · ${size}`
    const secs = Math.round(totalDurationSec(video.scenes))
    return `ready to watch · ${size} · ${video.scenes.length} scene${video.scenes.length === 1 ? '' : 's'} · ~${secs}s`
  }

  // ---- wizard panels ------------------------------------------------------
  const wizardNotesPanel = (
    <div>
      <PageHeader
        title="pick your notes"
        subtitle="the notes you saved become the video — pick at least one, in the order they should play."
      />
      {notes.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="no notes to make a video from yet"
          description="save a link or a few lines in your notebook first — then turn them into a little film here."
          action={(
            <Button variant="outlined" className="g-btn g-btn-light" onClick={() => onOpenApp('notebook')}>
              open notebook
            </Button>
          )}
        />
      ) : (
        <>
          <SearchField value={noteQuery} onChange={setNoteQuery} placeholder="filter your notes…" ariaLabel="Filter notes to make a video from" />
          <p className="tiny muted video-pick-hint" aria-live="polite">
            {pickedIds.length === 0
              ? 'nothing picked yet — tap a note to include it.'
              : `${pickedIds.length} picked · scenes follow this order`}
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
                    slotProps={{ input: { 'aria-label': `Include note ${note.title} in video` } }}
                  />
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span className="video-note-title">{note.title}</span>
                    <span className="video-note-snippet">
                      {note.date}{note.links.length ? ` · ${note.links.length} link${note.links.length === 1 ? '' : 's'}` : ''} · {snippet.slice(0, 110)}{snippet.length > 110 ? '…' : ''}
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
  )

  const wizardVoicePanel = (
    <div>
      <PageHeader
        title="voice & slides"
        subtitle="video plays fully today — a spoken voice and a slide deck from the same scenes are on the way."
      />
      <StatusBanner tone="info">
        voice narration and slides aren’t ready yet. for now your video plays as words on screen, made from your notes.
      </StatusBanner>
      <div className="video-soon-grid">
        <SurfaceCard className="video-soon-card">
          <SectionHeaderLike icon={<Mic size={18} aria-hidden="true" />} title="voice narration" soon />
          <p className="tiny muted">a voice reading the script aloud, in your browser.</p>
          <TextField select size="small" value="none" disabled fullWidth slotProps={{ select: { 'aria-label': 'Narration voice (coming soon)' } }}>
            <MenuItem value="none">none yet — words on screen</MenuItem>
          </TextField>
        </SurfaceCard>
        <SurfaceCard className="video-soon-card">
          <SectionHeaderLike icon={<Presentation size={18} aria-hidden="true" />} title="slides" soon />
          <p className="tiny muted">the same scenes as a slide deck you can present or print.</p>
          <TextField select size="small" value="calm" disabled fullWidth slotProps={{ select: { 'aria-label': 'Slides theme (coming soon)' } }}>
            <MenuItem value="calm">calm (coming soon)</MenuItem>
          </TextField>
        </SurfaceCard>
      </div>
      <p className="tiny muted">their settings live in the voice and slides tabs — nothing to set up here yet.</p>
    </div>
  )

  const wizardReviewPanel = (
    <div>
      <PageHeader
        title="review & make it"
        subtitle="first your notes become a story, then the story becomes scenes — made here in your browser, saved to saved videos, and finished in the background."
      />
      {pickedNotes.length === 0 && (
        <StatusBanner tone="warning">no notes picked — go back a step and choose at least one note.</StatusBanner>
      )}
      <LabeledField
        id="video-title"
        label="title"
        hint="leave empty and we use your first note"
        size="small"
        fullWidth
        value={wizardTitle}
        onChange={(e) => setWizardTitle(e.target.value)}
        placeholder={deriveVideoTitle(pickedNotes.map((n) => n.title))}
        slotProps={{ input: { 'aria-label': 'Video title' } }}
      />
      <dl className="video-review">
        <div><dt>from your notes</dt><dd>{pickedNotes.map((n) => n.title).join(' · ') || '—'}</dd></div>
        <div><dt>the journey</dt><dd>notes → story → video</dd></div>
        <div><dt>size</dt><dd>{formatOf(formatId).label} · {resolution} · {dims.width} × {dims.height}px</dd></div>
        <div><dt>look</dt><dd>{VIDEO_STYLES.find((s) => s.id === style)?.label} · captions {captions ? 'on' : 'off'}</dd></div>
        <div><dt>length</dt><dd>about {estimatedScenes} scene{estimatedScenes === 1 ? '' : 's'} · ~{estimatedSeconds} seconds</dd></div>
        <div><dt>voice & slides</dt><dd>words on screen for now — narration and slides are coming soon</dd></div>
      </dl>
    </div>
  )

  const wizardPanel = (
    <div className="tab-panel" id="video-panel-create" role="region" aria-label="Create a video">
      <SurfaceCard className="bo-panel video-wizard">
        <PageHeader
          title="new video"
          subtitle="a few steps from saved notes to a little film — it saves first, then finishes in the background."
          actions={(
            <Button variant="text" size="small" onClick={() => { setSelectedId(null); setTab('saved') }}>
              saved videos ({v.videos.length})
            </Button>
          )}
        />
        {v.saveError && <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner>}
        <Stepper activeStep={step} alternativeLabel className="video-stepper" aria-label="Video steps">
          {WIZARD_STEPS.map((label) => (
            <Step key={label}><StepLabel>{label}</StepLabel></Step>
          ))}
        </Stepper>
        {step === 0 && wizardNotesPanel}
        {step === 1 && wizardFormatPanel}
        {step === 2 && wizardVoicePanel}
        {step === 3 && wizardReviewPanel}
        <ActionBar className="video-wizard-actions">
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
              startIcon={<Clapperboard size={16} aria-hidden="true" />}
            >
              generate video
            </Button>
          )}
          {step === 0 && pickedNotes.length === 0 && notes.length > 0 && (
            <span className="tiny muted">pick at least one note to continue</span>
          )}
        </ActionBar>
      </SurfaceCard>
    </div>
  )

  // ---- detail -------------------------------------------------------------
  const statusPill = (video: VideoProject) =>
    video.status === 'processing' ? (
      <span className="pill pill-soft">{stageLabel(video.stage)}…</span>
    ) : video.status === 'ready' ? (
      <span className="pill pill-ok">ready</span>
    ) : (
      <span className="pill pill-danger">needs attention</span>
    )

  const detailDirty = Boolean(selected && detailTitle.trim() && detailTitle.trim() !== selected.title)

  const saveDetailTitle = () => {
    if (!selected || !detailDirty) return
    if (v.renameVideo(selected.id, detailTitle)) {
      notify('updated', crudToastText('updated', 'video', detailTitle))
    } else {
      notify('error', 'couldn’t save the new title — please try again')
    }
  }

  const detailPanel = selected ? (
    <SurfaceCard className="bo-panel">
      <ActionBar>
        <Button variant="text" size="small" onClick={() => setSelectedId(null)} startIcon={<ArrowLeft size={15} aria-hidden="true" />} aria-label="Back to all videos">
          all videos
        </Button>
      </ActionBar>
      <PageHeader
        title={selected.title}
        subtitle={`${statusMeta(selected)} · made ${formatDay(selected.createdAt)}`}
        actions={statusPill(selected)}
      />
      {v.saveError && <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner>}
      {selected.status === 'processing' && (
        <>
          <StatusBanner tone="info">
            {stageLabel(selected.stage)}… {selected.progress}% — you can leave this tab; it keeps going in saved videos and tells you when it’s ready.
          </StatusBanner>
          <LinearProgress variant="determinate" value={selected.progress} className="video-progress" aria-label={`${stageLabel(selected.stage)}, ${selected.progress} percent`} />
        </>
      )}
      {selected.status === 'failed' && (
        <StatusBanner
          tone="error"
          actionLabel="try again"
          onAction={() => { lastStageRef.current.delete(selected.id); v.regenerate(selected.id) }}
        >
          {selected.error || 'this video couldn’t be made. try again, or pick different notes.'}
        </StatusBanner>
      )}
      <VideoStage project={selected} />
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
      <LabeledField
        id="video-detail-title"
        label="title"
        hint="renaming saves right away"
        size="small"
        fullWidth
        value={detailTitle}
        onChange={(e) => setDetailTitle(e.target.value)}
        slotProps={{ input: { 'aria-label': 'Video title' } }}
      />
      <ActionBar dirty={detailDirty}>
        {detailDirty && (
          <Button variant="contained" size="small" onClick={saveDetailTitle}>
            Save changes
          </Button>
        )}
      </ActionBar>
      <dl className="video-review">
        <div><dt>from your notes</dt><dd>{selected.noteTitles.join(' · ') || '—'}</dd></div>
        <div><dt>size</dt><dd>{formatOf(selected.formatId).label} · {selected.resolution} · {selected.width} × {selected.height}px</dd></div>
        <div><dt>look</dt><dd>{VIDEO_STYLES.find((s) => s.id === selected.style)?.label} · captions {selected.captions ? 'on' : 'off'}</dd></div>
        <div><dt>scenes</dt><dd>{selected.scenes.length} · ~{Math.round(totalDurationSec(selected.scenes))} seconds</dd></div>
        {selected.story && selected.story.chapters.length > 0 && (
          <div><dt>story</dt><dd>{selected.story.chapters.length} chapter{selected.story.chapters.length === 1 ? '' : 's'} woven from {selected.noteTitles.length} note{selected.noteTitles.length === 1 ? '' : 's'}</dd></div>
        )}
      </dl>
      <ActionBar className="video-detail-actions">
        {selected.status === 'ready' && (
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
        <Button
          variant="outlined"
          size="small"
          disabled={selected.scenes.length === 0}
          onClick={() => downloadTextFile(`${selected.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'video'}-script.md`, videoScriptMarkdown(selected))}
        >
          download script
        </Button>
        <Button
          variant="outlined"
          size="small"
          disabled={selected.status === 'processing'}
          onClick={() => { lastStageRef.current.delete(selected.id); v.regenerate(selected.id) }}
          startIcon={<RefreshCw size={15} aria-hidden="true" />}
        >
          make again
        </Button>
        <Button variant="text" size="small" color="error" onClick={() => deleteWithUndo(selected)} startIcon={<Trash2 size={15} aria-hidden="true" />}>
          delete
        </Button>
      </ActionBar>
    </SurfaceCard>
  ) : null

  // ---- saved list ---------------------------------------------------------
  const doClearAll = () => {
    const snapshot = v.clearAllVideos()
    setConfirmClear(false)
    setSelectedId(null)
    if (snapshot.length === 0) return
    notify('deleted', `${snapshot.length} video${snapshot.length === 1 ? '' : 's'} deleted`, {
      actionLabel: 'Undo',
      onAction: () => {
        if (v.undoClearAll(snapshot)) {
          notify('restored', `${snapshot.length} video${snapshot.length === 1 ? '' : 's'} restored`)
        } else {
          notify('error', 'couldn’t bring your videos back — they may be out of space on this device')
        }
      },
    })
  }

  const savedPanel = (
    <div className="tab-panel" id="video-panel-saved" role="tabpanel" aria-labelledby="video-tab-saved">
      {selected ? detailPanel : (
        <CollectionView
          title={`saved videos (${visible.length})`}
          alerts={v.saveError ? <StatusBanner tone="error" aria-live="polite">{userFacingError(v.saveError)}</StatusBanner> : undefined}
          toolbar={(
            <>
              <SearchField value={query} onChange={setQuery} placeholder="filter saved videos…" ariaLabel="Filter saved videos" />
              <SortSelect spec={sort} onSortKey={(k) => setSort(nextSort(sort, k))} ariaLabel="Sort videos" options={[{ key: 'title', label: 'title' }, { key: 'date', label: 'date' }, { key: 'count', label: 'scenes' }]} />
              <DateSeg
                chip={dateChip}
                onPreset={applyDatePreset}
                onCustom={() => setDateChip('custom')}
                from={dateFrom}
                to={dateTo}
                onFrom={(val) => { setDateFrom(val); setDateChip('custom') }}
                onTo={(val) => { setDateTo(val); setDateChip('custom') }}
                idPrefix="vd"
                fromLabel="Videos from date"
                toLabel="Videos to date"
                groupLabel="Filter videos by date"
              />
              <ExportMenu items={[
                { label: 'export matches', title: 'Download the videos shown now as JSON', onClick: exportMatches },
                { label: 'scripts (.md)', title: 'Download every shown script as markdown', onClick: () => downloadTextFile(`video-scripts-${new Date().toISOString().slice(0, 10)}.md`, visible.map((x) => videoScriptMarkdown(x)).join('\n\n---\n\n')) },
              ]} />
            </>
          )}
          isEmpty={visible.length === 0}
          emptyState={(
            <EmptyState
              icon={Clapperboard}
              title={dateActive ? 'no videos in this date range' : query.trim() ? 'no videos match' : 'no videos yet'}
              description={dateActive ? 'try last week, or pick all dates.' : query.trim() ? 'clear the filter to see them all.' : 'tap new video above, pick a few notes, and turn them into a little film.'}
              action={dateActive ? (
                <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyDatePreset('all')}>
                  clear dates
                </Button>
              ) : undefined}
            />
          )}
          tableHeader={(
            <div className="bo-thead bo-row-videos">
              <SortTh label="title" sortKey="title" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} />
              <SortTh label="scenes" sortKey="count" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} className="bo-col-sm" />
              <SortTh label="date" sortKey="date" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} className="bo-col-sm" />
              <span className="sr-only">actions</span>
            </div>
          )}
          footerActions={v.videos.length > 0 ? (
            <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => setConfirmClear(true)} aria-label="Clear all videos">
              clear all videos
            </Button>
          ) : undefined}
        >
          {visible.map((video) => (
            <motion.article
              key={video.id}
              className="g-row bo-row bo-row-videos"
              initial={reduced ? false : { opacity: 1, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              <div style={{ minWidth: 0 }}>
                {renamingId === video.id ? (
                  <InlineRenameForm
                    value={renameDraft}
                    onChange={setRenameDraft}
                    onSave={() => {
                      const title = renameDraft.trim()
                      if (title && v.renameVideo(video.id, title)) {
                        notify('updated', crudToastText('updated', 'video', title))
                      } else if (title) {
                        notify('error', 'couldn’t save the new title — please try again')
                      }
                      setRenamingId(null)
                    }}
                    onCancel={() => setRenamingId(null)}
                    ariaLabel={`Rename video ${video.title}`}
                  />
                ) : (
                  <button type="button" className="bo-open" onClick={() => openVideo(video.id)} aria-label={`Open ${video.title}`} title={video.title}>
                    {video.title}
                  </button>
                )}
                <p className="tiny muted video-row-meta">
                  {statusMeta(video)} · from {video.noteTitles[0] || 'your notes'}{video.noteTitles.length > 1 ? ` +${video.noteTitles.length - 1} more` : ''}
                </p>
                {video.status === 'processing' && (
                  <LinearProgress variant="determinate" value={video.progress} className="video-progress" aria-label={`${stageLabel(video.stage)}, ${video.progress} percent`} />
                )}
              </div>
              <span className="tiny muted bo-col-sm">{video.scenes.length || '—'}</span>
              <span className="tiny muted bo-col-sm">{formatDay(video.createdAt)}</span>
              <span className="video-row-actions">
                <Button variant="text" size="small" className="bo-chip" onClick={() => openVideo(video.id)} aria-label={`Open ${video.title}`}>
                  open
                </Button>
                <Button
                  variant="text"
                  size="small"
                  className="bo-chip"
                  onClick={() => { setRenamingId(video.id); setRenameDraft(video.title) }}
                  aria-label={`Rename ${video.title}`}
                >
                  rename
                </Button>
                <Button variant="text" size="small" className="bo-chip" color="error" onClick={() => deleteWithUndo(video)} aria-label={`Delete ${video.title}`}>
                  delete
                </Button>
              </span>
            </motion.article>
          ))}
        </CollectionView>
      )}
      <ConfirmDialog
        open={confirmClear}
        title={`delete ${v.videos.length} saved video${v.videos.length === 1 ? '' : 's'}?`}
        description="they’ll be gone from saved videos. you can undo right after."
        confirmLabel="delete all videos"
        onConfirm={doClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  )

  // ---- voice & slides tabs (settings surfaces, coming soon) ---------------
  const voicePanel = (
    <div className="tab-panel" id="video-panel-voice" role="tabpanel" aria-labelledby="video-tab-voice">
      <SurfaceCard className="bo-panel">
        <PageHeader
          title="voice"
          subtitle="narration settings will live here — a voice reading your script aloud, made in your browser."
        />
        <StatusBanner tone="info">
          voice-over is coming soon. for now your videos play as words on screen, and every scene is written from your notes.
        </StatusBanner>
        <LabeledField id="voice-choice" label="voice" hint="arriving with narration" select size="small" fullWidth value="none" disabled slotProps={{ select: { 'aria-label': 'Narration voice (coming soon)' } }}>
          <MenuItem value="none">none yet — words on screen</MenuItem>
        </LabeledField>
        <LabeledField id="voice-rate" label="speaking rate" hint="arriving with narration" select size="small" fullWidth value="natural" disabled slotProps={{ select: { 'aria-label': 'Speaking rate (coming soon)' } }}>
          <MenuItem value="natural">natural (coming soon)</MenuItem>
        </LabeledField>
        <LabeledField id="voice-lang" label="language" hint="arriving with narration" select size="small" fullWidth value="en-US" disabled slotProps={{ select: { 'aria-label': 'Narration language (coming soon)' } }}>
          <MenuItem value="en-US">english (coming soon)</MenuItem>
        </LabeledField>
        <p className="tiny muted">when voice lands, the wizard gains a narration step before you generate — nothing to set up until then.</p>
      </SurfaceCard>
    </div>
  )

  const slidesPanel = (
    <div className="tab-panel" id="video-panel-slides" role="tabpanel" aria-labelledby="video-tab-slides">
      <SurfaceCard className="bo-panel">
        <PageHeader
          title="slides"
          subtitle="a slide deck from the same scenes will live here — present it, print it, or save it next to the video."
        />
        <StatusBanner tone="info">
          slides are coming soon. today the same scenes play as your video — nothing else needed.
        </StatusBanner>
        <LabeledField id="slides-theme" label="slides theme" hint="arriving with slides" select size="small" fullWidth value="calm" disabled slotProps={{ select: { 'aria-label': 'Slides theme (coming soon)' } }}>
          <MenuItem value="calm">calm (coming soon)</MenuItem>
          <MenuItem value="bold">bold (coming soon)</MenuItem>
          <MenuItem value="clean">clean (coming soon)</MenuItem>
        </LabeledField>
        <div className="video-caption-row">
          <Switch disabled slotProps={{ input: { 'aria-label': 'Speaker notes on slides (coming soon)' } }} />
          <span>
            <strong>speaker notes</strong>
            <span className="tiny muted video-caption-desc">a line under each slide from its note — arriving with slides.</span>
          </span>
        </div>
        <p className="tiny muted">slide size will follow the video size you pick in the wizard.</p>
      </SurfaceCard>
    </div>
  )

  return (
    <AppTabs
      ariaLabel="video sections"
      storageId="video"
      title={appInfo.title}
      subtitle={appInfo.why}
      icon={<AppIcon id="video" fallback={appInfo.icon} />}
      createButton={<CreateButton label="New video" shortLabel="New" onClick={goCreate} ariaLabel="Create a new video" />}
      helpButton={<AppHelp app={appInfo} />}
      value={tab}
      onChange={(id) => { setSelectedId(null); setTab(id as Tab) }}
      tabs={[
        { id: 'saved', label: `saved (${v.videos.length})`, icon: Bookmark },
        { id: 'voice', label: 'voice', icon: Mic },
        { id: 'slides', label: 'slides', icon: Presentation },
      ]}
    >
      {tab === 'create' && wizardPanel}
      {tab === 'saved' && savedPanel}
      {tab === 'voice' && voicePanel}
      {tab === 'slides' && slidesPanel}
    </AppTabs>
  )
}
