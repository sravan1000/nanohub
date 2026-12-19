import { APPS, type AppId } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppIcon from '../components/AppIcon'
import AppTabs from '../components/AppTabs'
import ActionBar, { RowIconAction } from '../components/ActionBar'
import CollectionView from '../components/CollectionTable'
import ConfirmDialog from '../components/ConfirmDialog'
import CreateButton from '../components/CreateButton'
import NoteDetailView, { NoteTagChips, notifyNoteInsightProgress } from '../components/NoteDetailView'
import EmptyState from '../components/EmptyState'
import { LabeledField } from '../components/LabeledField'
import StatusBanner from '../components/StatusBanner'
import { PageContainer, PageHeader, SurfaceCard } from '../components/Surface'
import { useToast, crudToastText } from '../components/Toast'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type SortSpec } from '../../domain/services/dateRange'
import { hostnameOf } from '../../domain/services/hostname'
import { notebookFlagCounts } from '../../domain/services/JournalService'
import { DateSeg, ExportMenu, SearchField, SortSelect, SortTh, type DateChip } from '../components/ListTools'
import { useJournal } from '../../application/hooks/useJournal'
import { getContainer } from '../../application/container'
import { allUrlsInText, countWordsWithoutLinks } from '../../domain/entities/JournalEntry'
import { UNDO_WINDOW_MS } from '../../domain/entities/undoWindow'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, Checkbox, Chip, IconButton, Tooltip } from '@mui/material'
import { Link2, NotebookPen, Star, StickyNote, Trash2, Upload } from 'lucide-react'

type Tab = 'add' | 'notes'

const NOTEBOOK_TABS: Tab[] = ['add', 'notes']

interface Props {
  onOpenApp: (id: AppId) => void
}

function snippetAround(haystack: string, query: string, window = 40): string | null {
  const q = query.trim().toLowerCase()
  if (!q || !haystack) return null
  const idx = haystack.toLowerCase().indexOf(q)
  if (idx === -1) return null
  const start = Math.max(0, idx - window)
  const end = Math.min(haystack.length, idx + q.length + window)
  const prefix = start > 0 ? '…' : ''
  const suffix = end < haystack.length ? '…' : ''
  return `${prefix}${haystack.slice(start, idx)}${haystack.slice(idx, idx + q.length)}${haystack.slice(idx + q.length, end)}${suffix}`
}

function countOccurrences(haystack: string, needle: string): number {
  const q = needle.toLowerCase()
  if (!q) return 0
  const hay = haystack.toLowerCase()
  let count = 0
  let idx = 0
  while (true) {
    const found = hay.indexOf(q, idx)
    if (found === -1) break
    count++
    idx = found + q.length
    if (idx >= hay.length) break
  }
  return count
}

function findSnippet(entry: { title: string; content: string; summary: string; actionItems?: string; links: string[] }, query: string): { text: string; hits: string[]; field?: string } | null {
  const q = query.trim()
  if (!q) return null
  const candidates: { name: string; haystack: string; count: number }[] = [
    { name: 'note', haystack: entry.content, count: countOccurrences(entry.content, q) },
    { name: 'summary', haystack: entry.summary, count: countOccurrences(entry.summary, q) },
    { name: 'todo', haystack: entry.actionItems ?? '', count: countOccurrences(entry.actionItems ?? '', q) },
    { name: 'title', haystack: entry.title, count: countOccurrences(entry.title, q) },
    { name: 'link', haystack: entry.links.join(' '), count: countOccurrences(entry.links.join(' '), q) },
  ].filter((c) => c.count > 0)
  if (candidates.length === 0) {
    const combined = [entry.content, entry.summary, entry.actionItems ?? '', entry.title, ...entry.links].join('\n')
    const hit = snippetAround(combined, q)
    if (!hit) return null
    const lower = hit.toLowerCase()
    const idx = lower.indexOf(q.toLowerCase())
    if (idx === -1) return { text: hit, hits: [] }
    return { text: hit, hits: [hit.slice(0, idx), hit.slice(idx, idx + q.length), hit.slice(idx + q.length)] }
  }
  candidates.sort((a, b) => b.count - a.count)
  const chosen = candidates[0]!
  const hit = snippetAround(chosen.haystack, q)
  if (!hit) return null
  const lower = hit.toLowerCase()
  const idx = lower.indexOf(q.toLowerCase())
  if (idx === -1) return { text: hit, hits: [], field: chosen.name }
  return { text: hit, hits: [hit.slice(0, idx), hit.slice(idx, idx + q.length), hit.slice(idx + q.length)], field: chosen.name }
}

function highlight(text: string, query: string): React.ReactNode {
  const q = query.trim()
  if (!q) return text
  const lowerText = text.toLowerCase()
  const lowerQ = q.toLowerCase()
  const parts: React.ReactNode[] = []
  let lastIdx = 0
  while (true) {
    const idx = lowerText.indexOf(lowerQ, lastIdx)
    if (idx === -1) break
    if (idx > lastIdx) parts.push(text.slice(lastIdx, idx))
    parts.push(<mark key={`${idx}-${lastIdx}`}>{text.slice(idx, idx + q.length)}</mark>)
    lastIdx = idx + q.length
    if (lastIdx >= text.length) break
  }
  if (parts.length === 0) return text
  if (lastIdx < text.length) parts.push(text.slice(lastIdx))
  return <>{parts}</>
}

function highlightHostname(url: string, query: string): React.ReactNode {
  return highlight(hostnameOf(url), query)
}

export default function NoteBook({ onOpenApp }: Props) {
  const { notify } = useToast()
  const openNoteRef = useRef<(id: string) => void>(() => {})
  const j = useJournal({
    onInsightProgress: ({ stage, entry }) => {
      notifyNoteInsightProgress(notify, stage, entry, (target) => {
        setTab('notes')
        openNoteRef.current(target.id)
      })
    },
  })
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'notebook')!

  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().notebookTab
      return saved && (NOTEBOOK_TABS as string[]).includes(saved) ? (saved as Tab) : 'add'
    } catch {
      return 'add'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ notebookTab: tab }) } catch { /* place-keeping is best-effort */ }
  }, [tab])

  const [starredOnly, setStarredOnly] = useState(false)
  const [sort, setSort] = useState<SortSpec>({ key: 'date', dir: 'desc' })
  const [dateChip, setDateChip] = useState<DateChip>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const applyDatePreset = (preset: 'all' | 'today' | 'yesterday' | 'last7') => {
    const range = dateRangePreset(preset)
    setDateFrom(range.from ?? '')
    setDateTo(range.to ?? '')
    setDateChip(preset)
  }
  const dateActive = Boolean(dateFrom || dateTo)
  const [showHidden, setShowHidden] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    // UX-035 — Summary's "Open in NoteBook" deep-links the saved entry here:
    // open it directly, then consume the slot so a later plain visit to the
    // notebook doesn't reopen it. Unknown ids (deleted meanwhile) fall back
    // to the list.
    try {
      const id = getContainer().uiStatePrefs.loadUiState().notebookOpenId
      if (id) {
        try { getContainer().uiStatePrefs.saveUiState({ notebookOpenId: '' }) } catch { /* best-effort */ }
        if (j.entries.some((e) => e.id === id)) return id
      }
    } catch { /* place-keeping is best-effort */ }
    return null
  })
  const [updating, setUpdating] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  const [updateFlash, setUpdateFlash] = useState<string | null>(null)
  const [selectedForBulk, setSelectedForBulk] = useState<Set<string>>(new Set())
  const [confirmDeleteSelected, setConfirmDeleteSelected] = useState(false)
  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.matchMedia('(max-width: 759px)').matches : false))
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia('(max-width: 759px)')
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    setIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearUndoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevCount = useRef(j.entries.length)
  const saveArmedRef = useRef(false)
  const [clearArmed, setClearArmed] = useState(false)
  const clearArmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const disarmClear = () => {
    setClearArmed(false)
    if (clearArmTimer.current) { clearTimeout(clearArmTimer.current); clearArmTimer.current = null }
  }
  const [countText, setCountText] = useState(j.content)
  const noteWords = useMemo(() => countWordsWithoutLinks(countText, j.links), [countText, j.links])
  const linkDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const goCreateNote = () => {
    setSelectedId(null)
    setTab('add')
    window.setTimeout(() => j.textareaRef.current?.focus(), 0)
  }

  const deleteWithUndo = (entry: typeof j.entries[number]) => {
    j.handleDelete(entry.id)
    notify('deleted', crudToastText('deleted', 'note', entry.title), {
      actionLabel: 'Undo',
      onAction: () => {
        if (!j.restoreEntry(entry).ok) return
        if (undoTimer.current) { clearTimeout(undoTimer.current); undoTimer.current = null }
        notify('restored', crudToastText('restored', 'note', entry.title))
      },
    })
  }

  const starWithToast = (id: string) => {
    const entry = j.entries.find((e) => e.id === id)
    if (!entry || !j.toggleStar(id)) return
    notify('updated', entry.starred ? crudToastText('updated', 'note', entry.title) : `${crudToastText('updated', 'note', entry.title)} — starred`)
  }

  const applyClearAllUndo = () => {
    if (!j.clearedSnapshot) return
    const restoredCount = j.clearedSnapshot.length
    if (!j.undoClearAll(j.clearedSnapshot).ok) return
    if (clearUndoTimer.current) { clearTimeout(clearUndoTimer.current); clearUndoTimer.current = null }
    notify('restored', crudToastText('restored', `${restoredCount} note${restoredCount === 1 ? '' : 's'}`))
  }
  const applyClearAllUndoRef = useRef(applyClearAllUndo)
  useEffect(() => { applyClearAllUndoRef.current = applyClearAllUndo })

  const deleteSelectedWithUndo = () => {
    const deleted = j.handleDeleteMany([...selectedForBulk])
    if (deleted === 0) return
    setSelectedForBulk(new Set())
    if (undoTimer.current) { clearTimeout(undoTimer.current); undoTimer.current = null }
    if (clearUndoTimer.current) clearTimeout(clearUndoTimer.current)
    clearUndoTimer.current = setTimeout(() => j.dismissClearedSnapshot(), UNDO_WINDOW_MS)
    notify('deleted', crudToastText('deleted', `${deleted} note${deleted === 1 ? '' : 's'}`), {
      actionLabel: 'Undo',
      onAction: () => applyClearAllUndoRef.current(),
    })
  }

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current)
    if (clearUndoTimer.current) clearTimeout(clearUndoTimer.current)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        saveArmedRef.current = true
        void j.handleSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [j.handleSave])

  const saveErrorToastRef = useRef('')
  useEffect(() => {
    if (j.saveError) {
      setTab('add')
      if (j.saveError !== saveErrorToastRef.current) {
        saveErrorToastRef.current = j.saveError
        notify('error', j.saveError)
      }
    } else {
      saveErrorToastRef.current = ''
    }
  }, [j.saveError, notify])

  useEffect(() => {
    if (j.entries.length > prevCount.current && saveArmedRef.current) {
      saveArmedRef.current = false
      const latest = [...j.entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0]
      // Land on the notes list with the saved note at the top; insights
      // keep preparing in the background (row state + toasts say so).
      // Staying on the emptied form with a "see it in notes" pill only
      // confused — the user had to notice and click a second time.
      setSelectedId(null)
      setTab('notes')
      notify('created', crudToastText('created', 'note', latest?.title))
      // UX-034 — the add textarea unmounts with the tab switch, so the
      // hook's focus() lands on BODY. Move keyboard focus to the new
      // note's Open button on the list instead (re-read the remounted
      // row inside the timeout, same as closeDetail).
      const createdId = latest?.id
      if (createdId) {
        window.setTimeout(() => {
          const opener = openersRef.current.get(createdId)
          if (opener && opener.isConnected) opener.focus()
        }, 0)
      }
    }
    prevCount.current = j.entries.length
  }, [j.entries, notify])

  const importToastRef = useRef<typeof j.importResult>(null)
  useEffect(() => {
    if (!j.importResult || j.importResult === importToastRef.current) return
    importToastRef.current = j.importResult
    if (j.importResult.error) {
      notify('error', `Couldn't import: ${j.importResult.error}`)
    } else if (j.importResult.added > 0) {
      notify('created', crudToastText('created', `${j.importResult.added} note${j.importResult.added === 1 ? '' : 's'}`))
    }
  }, [j.importResult, notify])

  const onNoteChange = (text: string) => {
    j.setContent(text)
    if (linkDebounceRef.current) clearTimeout(linkDebounceRef.current)
    linkDebounceRef.current = setTimeout(() => {
      j.setLinks(allUrlsInText(text))
      setCountText(text)
    }, 120)
  }

  const canSave = j.content.trim() || j.links.length > 0
  const detected = j.links.length ? j.links.map(hostnameOf) : null
  // PERF-035 — one memoized single-pass count for both toolbar badges
  // (was two full-list filter scans on every render).
  const flagCounts = useMemo(() => notebookFlagCounts(j.entries), [j.entries])
  const hiddenCount = flagCounts.hidden
  const [revealCount, setRevealCount] = useState(100)

  const visible = useMemo(() => {
    let baseVisible = starredOnly ? j.filtered.filter((e) => e.starred) : j.filtered
    if (dateFrom || dateTo) {
      baseVisible = baseVisible.filter((e) => withinDateRange(e.createdAt || `${e.date}T12:00:00`, { from: dateFrom, to: dateTo }))
    }
    const kept = showHidden ? baseVisible : baseVisible.filter((e) => !e.archived)
    return sortItems(kept, sort, (e) => e.createdAt || `${e.date}T12:00:00`, (e) => e.title, (e) => e.links.length)
  }, [j.filtered, starredOnly, showHidden, sort, dateFrom, dateTo])
  const displayNotes = useMemo(() => visible.slice(0, revealCount), [visible, revealCount])

  // Select-all toggle over the currently filtered `visible` notes.
  const allVisibleSelected = visible.length > 0 && visible.every((e) => selectedForBulk.has(e.id))
  const someVisibleSelected = visible.some((e) => selectedForBulk.has(e.id)) && !allVisibleSelected
  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedForBulk(new Set())
    } else {
      setSelectedForBulk(new Set(visible.map((e) => e.id)))
    }
  }

  const filter = j.filter
  const rowDecor = useMemo(() => {
    const snippetById = new Map<string, ReturnType<typeof findSnippet>>()
    const titleById = new Map<string, React.ReactNode>()
    const summaryById = new Map<string, React.ReactNode>()
    const bodyById = new Map<string, React.ReactNode>()
    const hostByUrl = new Map<string, React.ReactNode>()
    if (!filter.trim()) return { snippetById, titleById, summaryById, bodyById, hostByUrl }
    for (const e of displayNotes) {
      snippetById.set(e.id, findSnippet(e, filter))
      titleById.set(e.id, highlight(e.title, filter))
      summaryById.set(e.id, e.summary ? highlight(e.summary, filter) : null)
      bodyById.set(e.id, highlight(e.content, filter))
      for (const url of e.links) {
        if (!hostByUrl.has(url)) hostByUrl.set(url, highlightHostname(url, filter))
      }
    }
    return { snippetById, titleById, summaryById, bodyById, hostByUrl }
  }, [displayNotes, filter])

  const starredCount = flagCounts.starred
  const selected = selectedId ? j.entries.find((e) => e.id === selectedId) ?? null : null

  const detailHeadingRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => {
    if (selected) detailHeadingRef.current?.focus()
  }, [selected?.id])

  const openersRef = useRef(new Map<string, HTMLButtonElement>())
  const closeDetail = (id: string | null) => {
    setSelectedId(null)
    if (id) {
      // Re-read the map inside the timeout: returning to the list remounts
      // rows with fresh buttons, so the pre-close node is detached by then.
      window.setTimeout(() => {
        const opener = openersRef.current.get(id)
        if (opener && opener.isConnected) opener.focus()
      }, 0)
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && selectedId) closeDetail(selectedId) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  const openNote = (id: string) => {
    setSelectedId(id)
    setUpdateFlash(null)
  }
  useEffect(() => { openNoteRef.current = openNote })

  const askAboutSelected = () => {
    if (!selected) return
    const q = [`about "${selected.title}":`, selected.content.trim(), ...selected.links]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    try { getContainer().summarySettingsRepo.saveHandoff({ text: q, from: 'notebook' }) } catch { /* handoff is best-effort */ }
    setSelectedId(null)
    onOpenApp('chat')
  }

  const saveTitleEdit = async (nextTitle: string) => {
    if (!selected) return false
    setUpdating(true)
    const ok = await j.updateNote(selected.id, selected.content, false, nextTitle)
    setUpdating(false)
    if (ok) {
      setUpdateFlash('title saved')
      notify('updated', crudToastText('updated', 'note', nextTitle))
      window.setTimeout(() => setUpdateFlash(null), 4000)
      return true
    }
    notify('error', "Couldn't save changes — see the alert above")
    return false
  }

  const saveContentEdit = async (nextContent: string) => {
    if (!selected) return false
    setUpdating(true)
    const ok = await j.updateNote(selected.id, nextContent, false)
    setUpdating(false)
    if (ok) {
      setUpdateFlash('saved — updating summary & action items')
      notify('updated', crudToastText('updated', 'note', selected.title))
      window.setTimeout(() => setUpdateFlash(null), 4000)
      void j.runEntryInsights(selected.id, { forceInsights: true, generateTitle: false })
      return true
    }
    notify('error', "Couldn't save changes — see the alert above")
    return false
  }

  const regenerateInsights = async () => {
    if (!selected || regenerating) return
    setRegenerating(true)
    try {
      await j.runEntryInsights(selected.id, { force: true, generateTitle: true })
    } finally {
      setRegenerating(false)
    }
  }

  const selectedIndex = selected ? visible.findIndex((x) => x.id === selected.id) : -1
  const isGeneratingSelected = selected ? j.generatingIds.has(selected.id) : false

  return (
    <motion.div
      className="g-notebook"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer>
        <AppTabs
          ariaLabel="notebook sections"
          storageId="notebook"
          title={appInfo.title}
          subtitle={appInfo.why}
          icon={<AppIcon id="notebook" fallback={appInfo.icon} />}
          createButton={<CreateButton label="New note" shortLabel="New" onClick={goCreateNote} ariaLabel="Create a new note" />}
          helpButton={<AppHelp app={appInfo} />}
          value={tab}
          onChange={(id) => { setSelectedId(null); setTab(id as Tab) }}
          tabs={[
            { id: 'notes', label: `notes (${j.entries.length})`, icon: StickyNote },
          ]}
        >
          {tab === 'add' && (
            <div className="tab-panel" id="notebook-panel-add" role="region" aria-label="Add a note">
              <SurfaceCard className="bo-panel">
                <PageHeader
                  title="create a note"
                  subtitle="paste a link or a few lines — title, summary, and action items prepare in the background when you save."
                  actions={j.entries.length > 0 ? (
                    <Button variant="text" size="small" onClick={() => setTab('notes')}>
                      view notes ({j.entries.length})
                    </Button>
                  ) : undefined}
                />

                {j.saveError && <StatusBanner tone="error">{j.saveError}</StatusBanner>}
                {j.draftError && <StatusBanner tone="error">{j.draftError}</StatusBanner>}
                {j.dupWarning && (
                  <StatusBanner
                    tone="warning"
                    actionLabel="jump to it"
                    onAction={() => { openNote(j.dupWarning!.id); setTab('notes') }}
                    secondaryLabel="keep editing"
                    onSecondary={() => j.setDupWarning(null)}
                  >
                    already saved as “{j.dupWarning.title}”
                  </StatusBanner>
                )}
                <LabeledField
                  id="notebook-unified"
                  label="your note"
                  multiline
                  inputRef={j.textareaRef}
                  rows={6}
                  value={j.content}
                  onChange={(e) => onNoteChange(e.target.value)}
                  placeholder="paste a link or write a few lines…"
                  sx={{ '& textarea': { fontSize: 16 } }}
                />

                {detected && (
                  <div className="ui-chip-row">
                    {/* A11Y-033 — announce each detected link batch once, as
                        the set changes; the per-keystroke word-count chip
                        stays visual-only to avoid chatter. */}
                    <span className="sr-only" role="status" aria-live="polite">
                      {detected.length === 1 ? `link kept: ${detected[0]}` : `${detected.length} links kept: ${detected.join(', ')}`}
                    </span>
                    {detected.map((site, i) => (
                      <Chip
                        key={j.links[i]}
                        size="small"
                        variant="outlined"
                        icon={<Link2 size={13} aria-hidden="true" />}
                        label={`link kept: ${site}`}
                      />
                    ))}
                    {noteWords > 0 && (
                      <Chip
                        size="small"
                        variant="outlined"
                        icon={<NotebookPen size={13} aria-hidden="true" />}
                        label={`your note kept: ${noteWords} words`}
                      />
                    )}
                  </div>
                )}

                <ActionBar>
                  <Button
                    variant="contained"
                    className="g-btn g-btn-dark bo-save-btn"
                    onClick={() => { saveArmedRef.current = true; void j.handleSave() }}
                    disabled={!canSave}
                  >
                    Create note <kbd>⌘S</kbd>
                  </Button>
                  <Button
                    variant="text"
                    className="g-btn g-btn-text"
                    aria-pressed={clearArmed}
                    onClick={() => {
                      if (!clearArmed) {
                        setClearArmed(true)
                        if (clearArmTimer.current) clearTimeout(clearArmTimer.current)
                        clearArmTimer.current = setTimeout(() => setClearArmed(false), 3000)
                        return
                      }
                      disarmClear()
                      j.setContent(''); j.setLinks([]); j.setSummary('')
                    }}
                    onKeyDown={(e) => { if (e.key === 'Escape' && clearArmed) disarmClear() }}
                    onBlur={() => { if (clearArmed) disarmClear() }}
                  >
                    {clearArmed ? 'Tap again to clear' : 'Clear'}
                  </Button>
                  {clearArmed && <span className="tiny muted" role="status" aria-live="polite">tap again to clear — Escape or moving away cancels</span>}
                </ActionBar>
              </SurfaceCard>
            </div>
          )}

          {tab === 'notes' && (
            <div className="tab-panel" id="notebook-panel-notes" role="tabpanel" aria-labelledby="notebook-tab-notes">
              {selected ? (
                <NoteDetailView
                  entry={selected}
                  backLabel="all saved"
                  onBack={() => closeDetail(selectedId)}
                  pager={{
                    index: selectedIndex,
                    total: visible.length,
                    itemLabel: 'note',
                    onPrev: () => { const prev = visible[selectedIndex - 1]; if (prev) openNote(prev.id) },
                    onNext: () => { const next = visible[selectedIndex + 1]; if (next) openNote(next.id) },
                  }}
                  headingRef={detailHeadingRef}
                  headingTabIndex={-1}
                  subtitle={`${selected.starred ? '★ starred • ' : ''}${selected.date}${selected.links.length ? ` • ${selected.links.map(hostnameOf).join(', ')}` : ''}`}
                  generating={isGeneratingSelected}
                  updating={updating}
                  updateFlash={updateFlash}
                  onSaveTitle={saveTitleEdit}
                  onSaveNote={saveContentEdit}
                  onCopy={async (txt) => {
                    // UX-032 — truthful copy outcome: flash on success,
                    // error toast when the clipboard refuses the write.
                    const ok = await j.copyText(txt)
                    if (ok) {
                      setUpdateFlash('copied')
                      window.setTimeout(() => setUpdateFlash(null), 4000)
                    } else {
                      notify('error', 'couldn’t copy — select it manually')
                    }
                    return ok
                  }}
                  onCheckLink={j.checkLink}
                  onRestoreVersion={async (snap) => {
                    // FEAT-032 — restoring writes the snapshot as a new edit
                    // (the service snapshots the current text first, so the
                    // chain is never lost).
                    const ok = await j.updateNote(selected.id, snap.content, false, undefined, snap.summary)
                    if (ok) notify('restored', 'previous version restored')
                  }}
                  actions={(
                    <>
                      <Button variant="text" className="g-btn g-btn-text" onClick={askAboutSelected}>
                        ask about this
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => void regenerateInsights()} disabled={regenerating}>
                        {regenerating ? 'Working…' : 'Regenerate'}
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => starWithToast(selected.id)}>
                        {selected.starred ? '★ starred' : '☆ star'}
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text" onClick={() => { deleteWithUndo(selected); setSelectedId(null) }}>
                        delete
                      </Button>
                    </>
                  )}
                />
              ) : (
                <CollectionView
                  title={`saved notes (${visible.length})`}
                  alerts={j.recoveredNote ? (
                    <StatusBanner tone="info" actionLabel="got it" onAction={() => j.dismissRecoveredNote()}>
                      {j.recoveredNote}
                    </StatusBanner>
                  ) : undefined}
                  toolbar={(
                    <>
                      <SearchField value={j.filter} onChange={j.setFilter} placeholder="filter saved notes…" ariaLabel="Filter saved notes" />
                      <Tooltip title="Import notebook JSON">
                        <Button
                          variant="outlined"
                          size="small"
                          component="label"
                          className="bo-toolbar-btn"
                          startIcon={<Upload size={15} aria-hidden="true" />}
                          aria-label="Import"
                        >
                          Import
                          <input
                            type="file"
                            accept=".json,application/json"
                            aria-label="Import notebook JSON"
                            className="sr-only"
                            onChange={(ev) => {
                              const f = ev.target.files?.[0]
                              if (f) void j.handleImport(f)
                              ev.target.value = ''
                            }}
                          />
                        </Button>
                      </Tooltip>
                      <SortSelect spec={sort} onSortKey={(k) => setSort(nextSort(sort, k))} ariaLabel="Sort notes" options={[{ key: 'title', label: 'title' }, { key: 'date', label: 'date' }, { key: 'count', label: 'links' }]} />
                      <DateSeg
                        chip={dateChip}
                        onPreset={applyDatePreset}
                        onCustom={() => setDateChip('custom')}
                        from={dateFrom}
                        to={dateTo}
                        onFrom={(v) => { setDateFrom(v); setDateChip('custom') }}
                        onTo={(v) => { setDateTo(v); setDateChip('custom') }}
                        idPrefix="nb"
                        fromLabel="Notes from date"
                        toLabel="Notes to date"
                        groupLabel="Filter notes by date"
                      />
                      <Tooltip title={starredOnly ? 'Showing starred notes' : `Show starred notes (${starredCount})`}>
                        <IconButton
                          size="small"
                          className={starredOnly ? 'bo-icon-filter is-active' : 'bo-icon-filter'}
                          onClick={() => setStarredOnly((v) => !v)}
                          aria-pressed={starredOnly}
                          aria-label={`Starred notes (${starredCount})`}
                        >
                          <Star size={17} aria-hidden="true" fill={starredOnly ? 'currentColor' : 'none'} />
                          {starredCount > 0 && <span className="bo-icon-badge">{starredCount}</span>}
                        </IconButton>
                      </Tooltip>
                      {hiddenCount > 0 && (
                        <Button
                          variant="outlined"
                          type="button"
                          className="bo-chip"
                          onClick={() => setShowHidden((v) => !v)}
                          aria-pressed={showHidden}
                          aria-label="Show hidden notes"
                        >
                          hidden ({hiddenCount})
                        </Button>
                      )}
                      <ExportMenu
                        label="export"
                        disabled={j.entries.length === 0 || j.exporting}
                        items={[
                          // Ticked notes take over the menu: only the
                          // selected scopes show (no "export" repeated in
                          // the labels — the button already says it, and
                          // all-notes exports hide until unticked).
                          ...(selectedForBulk.size > 0 ? [
                            { label: `selected (${selectedForBulk.size}) (JSON)`, title: 'Download only the ticked notes as JSON', onClick: () => j.handleExport('json', { selectedIds: [...selectedForBulk] }) },
                            { label: `selected (${selectedForBulk.size}) (markdown)`, title: 'Download only the ticked notes as a markdown digest', onClick: () => j.handleExport('markdown', { selectedIds: [...selectedForBulk] }) },
                          ] : [
                            { label: 'all notes (JSON)', title: 'Download every note as JSON', disabled: j.entries.length === 0, onClick: () => j.handleExport('json') },
                            { label: 'all notes (markdown)', title: 'Download a readable markdown digest of every note', disabled: j.entries.length === 0, onClick: () => j.handleExport('markdown') },
                            // FEAT-035 — only while a filter/search/date range
                            // actually narrows the list (visible != all).
                            ...(visible.length > 0 && visible.length < j.entries.length ? [
                              { label: `matches (${visible.length})`, title: 'Download only the notes matching the current filter', onClick: () => j.handleExport('json', { matches: visible }) },
                            ] : []),
                          ]),
                          { label: `starred notes (${starredCount})`, title: 'Download only your starred notes', disabled: starredCount === 0, onClick: () => j.handleExport('json', { starredOnly: true }) },
                        ]}
                      />
                      {j.exporting && <span className="tiny muted" role="status">preparing export…</span>}
                    </>
                  )}
                  subToolbar={(visible.length > 0 && (isMobile || selectedForBulk.size > 0)) ? (
                    <>
                      {isMobile && visible.length > 0 && (
                        <div className="bo-phone-selectall">
                          <Checkbox
                            size="small"
                            checked={allVisibleSelected}
                            indeterminate={someVisibleSelected}
                            onChange={toggleSelectAll}
                            slotProps={{ input: { 'aria-label': 'Select all notes' } }}
                          />
                          <span className="tiny muted">select all ({visible.length})</span>
                        </div>
                      )}
                      {selectedForBulk.size > 0 && (
                        <div className="ui-bulk-bar">
                          <span className="tiny muted">{selectedForBulk.size} selected</span>
                          <Button variant="outlined" size="small" className="bo-chip" onClick={() => { const n = selectedForBulk.size; if (!j.starMany([...selectedForBulk], true)) return; setSelectedForBulk(new Set()); notify('updated', crudToastText('updated', `${n} note${n === 1 ? '' : 's'}`)) }} aria-label="Star selected">star selected</Button>
                          <Button variant="outlined" size="small" className="bo-chip" onClick={() => { const n = selectedForBulk.size; if (!j.setArchived([...selectedForBulk], true)) return; setSelectedForBulk(new Set()); notify('updated', `${n} note${n === 1 ? '' : 's'} hidden`) }} aria-label="Hide selected">hide selected</Button>
                          <Button variant="outlined" size="small" className="bo-chip" onClick={() => setConfirmDeleteSelected(true)} aria-label="Delete selected">delete selected</Button>
                          <Button variant="text" size="small" onClick={() => setSelectedForBulk(new Set())} aria-label="Clear selection">clear</Button>
                        </div>
                      )}
                    </>
                  ) : undefined}
                  isEmpty={displayNotes.length === 0}
                  emptyState={(
                    <EmptyState
                      icon={StickyNote}
                      title={starredOnly ? 'no starred notes yet' : dateActive ? 'no notes in this date range' : 'nothing saved yet'}
                      description={starredOnly ? 'tap the star on any note to pin it here.' : dateActive ? 'try last week, or pick all dates.' : 'drop a link or a few lines — you’ll find everything here.'}
                      action={dateActive ? (
                        <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyDatePreset('all')}>
                          clear dates
                        </Button>
                      ) : undefined}
                    />
                  )}
                  tableHeader={(
                    <div className="bo-thead bo-row-notes">
                      {!isMobile ? (
                        <Checkbox
                          size="small"
                          checked={allVisibleSelected}
                          indeterminate={someVisibleSelected}
                          onChange={toggleSelectAll}
                          slotProps={{ input: { 'aria-label': 'Select all notes' } }}
                        />
                      ) : <span />}
                      <SortTh label="title" sortKey="title" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} />
                      <SortTh label="links" sortKey="count" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} className="bo-col-sm" />
                      <SortTh label="date" sortKey="date" spec={sort} onSort={(k) => setSort(nextSort(sort, k))} className="bo-col-sm" />
                      <span className="sr-only">actions</span>
                    </div>
                  )}
                  hasMore={visible.length > revealCount}
                  moreLabel={`show more notes (${visible.length - revealCount} more)`}
                  onShowMore={() => setRevealCount((n) => n + 100)}
                  footerActions={hiddenCount > 0 ? (
                    <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => { if (!j.setArchived(j.entries.filter((e) => e.archived).map((e) => e.id), false)) return; setShowHidden(false); notify('updated', `${hiddenCount} hidden note${hiddenCount === 1 ? '' : 's'} shown`) }} aria-label="Show hidden">
                      show hidden
                    </Button>
                  ) : undefined}
                  footerAlerts={j.importResult ? (
                    <StatusBanner tone={j.importResult.error ? 'error' : 'success'} aria-live="polite">
                      {j.importResult.error
                        ? `Couldn't import: ${j.importResult.error}`
                        : `imported ${j.importResult.added} note${j.importResult.added === 1 ? '' : 's'}, skipped ${j.importResult.skipped} ${j.importResult.skipped === 1 ? 'duplicate' : 'duplicates'}`}
                    </StatusBanner>
                  ) : undefined}
                >
                  <span id="bulk-hint" className="sr-only">select notes to star or hide in bulk</span>
                  {displayNotes.map((e, idx) => (
                    <motion.article
                      key={e.id}
                      className="g-row bo-row bo-row-notes"
                      initial={reduced ? false : { opacity: 1, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.15 }}
                    >
                      <Checkbox
                        checked={selectedForBulk.has(e.id)}
                        onChange={() => setSelectedForBulk((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })}
                        slotProps={{ input: { 'aria-label': `Select note ${idx + 1} of ${displayNotes.length}, ${e.date} for bulk`, 'aria-describedby': 'bulk-hint' } }}
                        size="small"
                      />
                      <div style={{ minWidth: 0 }}>
                        <button
                          type="button"
                          className="bo-open"
                          ref={(el) => { if (el) openersRef.current.set(e.id, el) }}
                          onClick={() => openNote(e.id)}
                          aria-label={`Open ${e.title}`}
                          title={e.title}
                        >
                          {filter.trim() ? (rowDecor.titleById.get(e.id) ?? e.title) : e.title}
                        </button>
                        <p className="bo-preview">
                          {j.generatingIds.has(e.id)
                            ? 'getting ready — title, summary & action items…'
                            : e.summary
                              ? (filter.trim() ? (rowDecor.summaryById.get(e.id) ?? e.summary) : e.summary)
                              : (filter.trim() ? (rowDecor.bodyById.get(e.id) ?? e.content) : e.content)}
                          <span className="bo-only-sm"> · {e.date}{e.starred ? ' · ★' : ''}{e.archived ? ' · hidden' : ''}</span>
                        </p>
                        <NoteTagChips tags={e.tags} />
                      </div>
                      <span className="bo-cell-num bo-col-sm">
                        {e.links.length > 0 ? (
                          <>{e.links.length} link{e.links.length === 1 ? '' : 's'}<br /><span className="tiny muted">{filter.trim() ? (rowDecor.hostByUrl.get(e.links[0]!) ?? hostnameOf(e.links[0]!)) : hostnameOf(e.links[0]!)}</span></>
                        ) : '—'}
                      </span>
                      <span className="bo-cell-date bo-col-sm">{e.date}</span>
                      <div className="bo-row-actions">
                        <RowIconAction
                          label={e.starred ? 'Unstar' : 'Star'}
                          tooltip={e.starred ? 'Remove star' : 'Star note'}
                          ariaLabel={e.starred ? `Unstar ${e.title}` : `Star ${e.title}`}
                          active={Boolean(e.starred)}
                          pressed={Boolean(e.starred)}
                          onClick={() => starWithToast(e.id)}
                          icon={<Star size={16} aria-hidden="true" fill={e.starred ? 'currentColor' : 'none'} />}
                        />
                        <RowIconAction
                          label="Delete"
                          tooltip="Delete note"
                          ariaLabel={`Delete ${e.title}`}
                          onClick={() => deleteWithUndo(e)}
                          icon={<Trash2 size={16} aria-hidden="true" />}
                        />
                      </div>
                      {filter.trim() && (() => {
                        const s = rowDecor.snippetById.get(e.id)
                        if (!s) return null
                        const fieldLabel = s.field ? ` in ${s.field}` : ''
                        return (
                          <p className="g-row-snippet bo-row-snippet" aria-label={`matched snippet${fieldLabel}`}>
                            <span className="muted tiny">…{fieldLabel.slice(1) || ''} …</span>{' '}
                            {s.hits.length === 3 ? (
                              <>{s.hits[0]}<mark>{s.hits[1]}</mark>{s.hits[2]}</>
                            ) : s.text}
                          </p>
                        )
                      })()}
                    </motion.article>
                  ))}
                </CollectionView>
              )}
            </div>
          )}

          <ConfirmDialog
            open={confirmDeleteSelected}
            titleId="notebook-confirm-title"
            title={`delete ${selectedForBulk.size} selected notes?`}
            description="the selected notes will be removed from this device. you can undo right after."
            confirmLabel="delete selected"
            onCancel={() => setConfirmDeleteSelected(false)}
            onConfirm={() => {
              setConfirmDeleteSelected(false)
              deleteSelectedWithUndo()
            }}
          />
        </AppTabs>
      </PageContainer>
    </motion.div>
  )
}
