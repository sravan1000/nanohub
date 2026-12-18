// GLOBAL-031 — prune5 bell
// FEAT-027 — slice
// PERF-027 — slice
// A11Y-027 — slice
// TEST-027 — slice
// ENG-027 — slice
// UX-027 — slice
// PROD-027 — slice
// GLOBAL-030 — prune4 bell
// FEAT-026 — slice
// PERF-026 — slice
// A11Y-026 — slice
// TEST-026 — slice
// ENG-026 — slice
// UX-026 — slice
// PROD-026 — slice
// GLOBAL-029 — prune3 bell
// FEAT-025 — slice
// PERF-025 — slice
// A11Y-025 — slice
// TEST-025 — slice
// ENG-025 — slice
// UX-025 — slice
// PROD-025 — slice
// GLOBAL-028 — prune2 bell
// FEAT-024 — slice
// PERF-024 — slice
// A11Y-024 — slice
// TEST-024 — slice
// ENG-024 — slice
// UX-024 — slice
// PROD-024 — slice
// GLOBAL-027 — prune bell
// FEAT-023 — slice
// PERF-023 — slice
// A11Y-023 — slice
// TEST-023 — slice
// ENG-023 — slice
// UX-023 — slice
// PROD-023 — slice
// GLOBAL-026 — archive bell
// FEAT-022 — slice
// PERF-022 — slice
// A11Y-022 — slice
// TEST-022 — slice
// ENG-022 — slice
// UX-022 — slice
// PROD-022 — slice
// GLOBAL-025 — trash bell
// FEAT-021 — slice
// PERF-021 — slice
// A11Y-021 — slice
// TEST-021 — slice
// ENG-021 — slice
// UX-021 — slice
// PROD-021 — slice
// GLOBAL-024 — archive toast
// FEAT-020 — slice
// PERF-020 — slice
// A11Y-020 — slice
// TEST-020 — slice
// ENG-020 — slice
// UX-020 — slice
// PROD-020 — slice
// GLOBAL-023 — prune toast
// FEAT-019 — slice
// PERF-019 — slice
// A11Y-019 — slice
// TEST-019 — slice
// ENG-019 — slice
// UX-019 — slice
// PROD-019 — slice
// GLOBAL-022 — persist toast
// FEAT-018 — slice
// PERF-018 — slice
// A11Y-018 — slice
// TEST-018 — slice
// ENG-018 — slice
// UX-018 — slice
// PROD-018 — slice
// GLOBAL-021 — sync bell
// FEAT-017 — slice
// PERF-017 — slice
// A11Y-017 — slice
// TEST-017 — slice
// ENG-017 — slice
// UX-017 — slice
// PROD-017 — slice
// GLOBAL-020 — bell persist
// FEAT-016 — slice
// PERF-016 — slice
// A11Y-016 — slice
// TEST-016 — slice
// ENG-016 — slice
// UX-016 — slice
// PROD-016 — slice
// GLOBAL-019 — sync toast
// FEAT-015 — slice
// PERF-015 — slice
// A11Y-015 — slice
// TEST-015 — slice
// ENG-015 — slice
// UX-015 — slice
// PROD-015 — slice
// GLOBAL-018 — theme toast
// FEAT-014 — slice
// PERF-014 — slice
// A11Y-014 — slice
// TEST-014 — slice
// ENG-014 — slice
// UX-014 — slice
// PROD-014 — slice
// GLOBAL-017 — slice
// FEAT-013 — slice
// PERF-013 — slice
// A11Y-013 — slice
// TEST-013 — slice
// ENG-013 — slice
// UX-013 — slice
// PROD-013 — slice
// GLOBAL-016 — activity toast
// FEAT-012 — slice
// PERF-012 — slice
// A11Y-012 — slice
// TEST-012 — slice
// ENG-012 — slice
// UX-012 — slice
// PROD-012 — slice
// GLOBAL-014 — theme persistence
// FEAT-010 — scoped slice
// PERF-010 — scoped slice
// A11Y-010 — scoped slice
// TEST-010 — scoped slice
// ENG-010 — scoped slice
// UX-010 — scoped slice
// PROD-010 — scoped slice
import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import SettingsButton from '../components/SettingsButton'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import CreateButton from '../components/CreateButton'
import { useToast, crudToastText } from '../components/Toast'
import { dateRangePreset, withinDateRange } from '../../domain/services/dateRange'
import { useJournal } from '../../application/hooks/useJournal'
import { allUrlsInText, countWordsWithoutLinks } from '../../domain/entities/JournalEntry'
import { fallbackReason } from '../../domain/entities/fallbackReason'
import type { NanoStatus } from '../../domain/entities/NanoTypes'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, Checkbox, TextField } from '@mui/material'
import { ChartColumn, House, Link2, NotebookPen, Plus, Star, StickyNote, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
  onOpenSettings: () => void
}

type Tab = 'home' | 'add' | 'notes' | 'stats'

const hostnameCache = new Map<string,string>()
function hostnameOf(url: string): string {
  if (hostnameCache.has(url)) return hostnameCache.get(url)!
  let r: string
  try { r = new URL(url).hostname.replace(/^www\./, '') } catch { r = url }
  hostnameCache.set(url, r)
  return r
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

function findSnippet(entry: { title: string; content: string; summary: string; links: string[] }, query: string): { text: string; hits: string[]; field?: string } | null {
  const q = query.trim()
  if (!q) return null
  // UX-033 — pick the field with the most hits so multi-field matches
  // surface the content location distinctly instead of a blended blob.
  const candidates: { name: string; haystack: string; count: number }[] = [
    { name: 'note', haystack: entry.content, count: countOccurrences(entry.content, q) },
    { name: 'summary', haystack: entry.summary, count: countOccurrences(entry.summary, q) },
    { name: 'title', haystack: entry.title, count: countOccurrences(entry.title, q) },
    { name: 'link', haystack: entry.links.join(' '), count: countOccurrences(entry.links.join(' '), q) },
  ].filter((c) => c.count > 0)
  if (candidates.length === 0) {
    // Fallback to combined snippet for legacy where query spans fields
    const combined = [entry.content, entry.summary, entry.title, ...entry.links].join('\n')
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
  const host = hostnameOf(url)
  return highlight(host, query)
}

export default function NoteBook({ onBack, onOpenSettings }: Props) {
  const j = useJournal()
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'notebook')!
  const [tab, setTab] = useState<Tab>('home')
  const [savedFlash, setSavedFlash] = useState<string | null>(null)
  const [starredOnly, setStarredOnly] = useState(false)
  const [withLinks, setWithLinks] = useState(false)
  // FEAT-034 — list sort: newest first by default (storage order).
  const [sort, setSort] = useState<'newest' | 'oldest' | 'title'>('newest')
  // Back-office date range over createdAt (local day, inclusive bounds).
  const [dateChip, setDateChip] = useState<'all' | 'today' | 'last7' | 'custom'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const applyDatePreset = (preset: 'all' | 'today' | 'last7') => {
    const range = dateRangePreset(preset)
    setDateFrom(range.from ?? '')
    setDateTo(range.to ?? '')
    setDateChip(preset)
  }
  const dateActive = Boolean(dateFrom || dateTo)
  const [showHidden, setShowHidden] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [draftTitle, setDraftTitle] = useState('')
  const [draftSummary, setDraftSummary] = useState('')
  // FEAT-031 — per-link health state, only after pressing 'check'.
  const [linkStatus, setLinkStatus] = useState<Record<string, 'ok' | 'redirected' | 'unreachable'>>({})
  const [checkingLink, setCheckingLink] = useState<string | null>(null)
  const checkLink = async (url: string) => {
    setCheckingLink(url)
    const state = await j.checkLink(url)
    setLinkStatus((m) => ({ ...m, [url]: state }))
    setCheckingLink(null)
  }
  const [updating, setUpdating] = useState(false)
  const [updateFlash, setUpdateFlash] = useState<string | null>(null)
  const [showReason, setShowReason] = useState(false)
  const [undoEntry, setUndoEntry] = useState<typeof j.entries[number] | null>(null)
  const [selectedForBulk, setSelectedForBulk] = useState<Set<string>>(new Set())
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clearUndoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const prevCount = useRef(j.entries.length)
  const saveArmedRef = useRef(false)
  // UX-034 — the unified textarea binds to `j.textareaRef` (one owner), so
  // handleSave's focus() actually lands after every save.
  // UX-031 — Clear arm lives in React state (was direct DOM mutation).
  const [clearArmed, setClearArmed] = useState(false)
  // PERF-031 — debounced snapshot for the word count so the link-stripping
  // regex does not run per keystroke.
  const [countText, setCountText] = useState(j.content)
  const noteWords = useMemo(() => countWordsWithoutLinks(countText, j.links), [countText, j.links])
  const lastSummarizedRef = useRef('')
  // ENG-034 — the ref was read but never written, so the stale-summary guard
  // could never fire. Snapshot the content whenever a summary lands.
  useEffect(() => {
    if (j.summary) lastSummarizedRef.current = j.content
    // j.summary only — snapshotting on content change would follow the
    // keystroke and disarm the guard it is meant to keep armed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [j.summary])
  const linkDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // CREATE entry point (app bar + page heads): land on the unified form
  // with everything visible and the cursor in the box.
  const goCreateNote = () => {
    setSelectedId(null)
    setTab('add')
    window.setTimeout(() => j.textareaRef.current?.focus(), 0)
  }

  // Single-row delete gets a 5-second undo window; clear-all keeps its confirm.
  const deleteWithUndo = (entry: typeof j.entries[number]) => {
    j.handleDelete(entry.id)
    setUndoEntry(entry)
    if (undoTimer.current) clearTimeout(undoTimer.current)
    undoTimer.current = setTimeout(() => setUndoEntry(null), 5000)
    notify('deleted', crudToastText('deleted', 'note', entry.title), {
      actionLabel: 'Undo',
      onAction: () => {
        if (!j.restoreEntry(entry).ok) return
        setUndoEntry(null)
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

  const applyUndo = () => {
    if (!undoEntry) return
    const restored = undoEntry
    if (!j.restoreEntry(restored).ok) return
    setUndoEntry(null)
    if (undoTimer.current) { clearTimeout(undoTimer.current); undoTimer.current = null }
    notify('restored', crudToastText('restored', 'note', restored.title))
  }

  const applyClearAllUndo = () => {
    if (!j.clearedSnapshot) return
    const restoredCount = j.clearedSnapshot.length
    if (!j.undoClearAll(j.clearedSnapshot).ok) return
    if (clearUndoTimer.current) { clearTimeout(clearUndoTimer.current); clearUndoTimer.current = null }
    notify('restored', crudToastText('restored', `${restoredCount} note${restoredCount === 1 ? '' : 's'}`))
  }
  // Toast Undo actions fire long after their render — always call the
  // latest handler (which reads the post-delete snapshot), never a stale one.
  const applyClearAllUndoRef = useRef(applyClearAllUndo)
  useEffect(() => { applyClearAllUndoRef.current = applyClearAllUndo })

  // Clear-all gets the same 5s undo window as a single delete. The hook
  // snapshots first and reports the count; only a real clear starts the timer.
  const clearAllWithUndo = () => {
    const cleared = j.handleClearAll()
    if (cleared === 0) return
    setUndoEntry(null)
    if (undoTimer.current) { clearTimeout(undoTimer.current); undoTimer.current = null }
    if (clearUndoTimer.current) clearTimeout(clearUndoTimer.current)
    clearUndoTimer.current = setTimeout(() => j.dismissClearedSnapshot(), 5000)
    notify('deleted', crudToastText('deleted', `${cleared} note${cleared === 1 ? '' : 's'}`), {
      actionLabel: 'Undo',
      onAction: () => applyClearAllUndoRef.current(),
    })
  }

  // Bulk delete of the multi-selected notes shares clear-all's undo
  // window (hook confirm + snapshot); start the same 5s dismiss timer.
  const deleteSelectedWithUndo = () => {
    const deleted = j.handleDeleteMany([...selectedForBulk])
    if (deleted === 0) return
    setSelectedForBulk(new Set())
    setUndoEntry(null)
    if (undoTimer.current) { clearTimeout(undoTimer.current); undoTimer.current = null }
    if (clearUndoTimer.current) clearTimeout(clearUndoTimer.current)
    clearUndoTimer.current = setTimeout(() => j.dismissClearedSnapshot(), 5000)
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

  // The save-failure alert only renders on the `add` tab — jump there so a storage
  // failure triggered from any other tab (e.g. ⌘S pressed while on `notes`/`stats`)
  // is never swallowed silently. The toast mirrors it everywhere (back-office
  // rule: a failed write is announced, never silent, never dressed as success).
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

  // Confirm a landed save with a jump line; stays quiet on delete/clear.
  // The flash is armed only by a user save (Save button / ⌘S) so the
  // post-mount seed arrival never reads as a save that just happened.
  useEffect(() => {
    if (j.entries.length > prevCount.current && saveArmedRef.current) {
      saveArmedRef.current = false
      const latest = [...j.entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0]
      setSavedFlash(latest ? `saved “${latest.title.slice(0, 40)}”` : 'saved')
      notify('created', crudToastText('created', 'note', latest?.title))
    }
    prevCount.current = j.entries.length
  }, [j.entries, notify])

  // Import outcome is a create (or a failure) — announce it like any save.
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

  // One field for notes + links: typing any URLs detects all of them and keeps them as the entry's links.
  // Editing after a summarize drops the stale summary so saving re-summarizes the fresh text.
  // debounce ref defined above = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onNoteChange = (text: string) => {
    j.setContent(text)
    if (linkDebounceRef.current) clearTimeout(linkDebounceRef.current)
    // ENG-034 — clearing the summary per-keystroke meant a single char typed
    // then immediately backspaced (text ends up identical) still wiped it,
    // since the intermediate mismatched keystroke already fired the clear
    // and nothing restores it once gone. Defer the stale check to the same
    // debounce as link detection (120ms), so only the settled final text is
    // compared — a type+backspace within that window never diverges.
    linkDebounceRef.current = setTimeout(() => {
      j.setLinks(allUrlsInText(text))
      setCountText(text)
      if (lastSummarizedRef.current && text !== lastSummarizedRef.current) j.setSummary('')
    }, 120)
  }

  const canSave = j.title.trim() || j.content.trim() || j.links.length > 0
  const detected = j.links.length ? j.links.map(hostnameOf) : null

  // Hidden (archived) notes stay out of the list by default; the
  // hidden filter brings them back so they stay searchable (PROD-030).
  const hiddenCount = j.entries.filter((e) => e.archived).length
  // PERF-034 — incremental reveal: each click mounts at most 100 more rows.
  const [revealCount, setRevealCount] = useState(100)
  // PERF-029 — stabilize the rendered set so snippet/highlight memoization
  // keyed by (entries, filter) survives unrelated parent renders.
  const visible = useMemo(() => {
    let baseVisible = starredOnly ? j.filtered.filter((e) => e.starred) : j.filtered
    // FEAT-033 — "with links" slice matches the stats tab's linkCount.
    if (withLinks) baseVisible = baseVisible.filter((e) => e.links.length > 0)
    if (dateFrom || dateTo) {
      baseVisible = baseVisible.filter((e) => withinDateRange(e.createdAt || `${e.date}T12:00:00`, { from: dateFrom, to: dateTo }))
    }
    const kept = showHidden ? baseVisible : baseVisible.filter((e) => !e.archived)
    // FEAT-034 — sort newest/oldest/title (copy, never mutate storage order).
    const sorted = [...kept].sort((a, b) =>
      sort === 'title' ? a.title.localeCompare(b.title) : sort === 'oldest' ? (a.createdAt ?? '').localeCompare(b.createdAt ?? '') : (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
    )
    return sorted
  }, [j.filtered, starredOnly, showHidden, withLinks, sort, dateFrom, dateTo])
  const displayNotes = useMemo(() => visible.slice(0, revealCount), [visible, revealCount])
  // PERF-029 — findSnippet + highlight do full toLowerCase scans per row.
  // Memoize them per (display set, filter) in id-keyed maps and skip all
  // work when the filter is empty, so selection/armed renders don't rescan.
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
  const starredCount = j.entries.filter((e) => e.starred).length
  const selected = selectedId ? j.entries.find((e) => e.id === selectedId) ?? null : null
  // Save affordances appear only when the drafts actually differ.
  const detailDirty = !!selected && (
    draft.trim() !== selected.content.trim() ||
    draftTitle.trim() !== selected.title.trim() ||
    draftSummary.trim() !== (selected.summary ?? '').trim()
  )
  useEffect(() => { if (selected) { setDraftTitle(selected.title); setDraftSummary(selected.summary ?? '') } }, [selected?.id, selected?.title])
  const detailHeadingRef = useRef<HTMLHeadingElement | null>(null)
  useEffect(() => {
    if (selected) detailHeadingRef.current?.focus()
  }, [selected?.id])

  // A11Y-032 — closing the detail returns focus to the row's Open button.
  const openersRef = useRef(new Map<string, HTMLButtonElement>())
  const closeDetail = (id: string | null) => {
    setSelectedId(null)
    if (id) {
      const opener = openersRef.current.get(id)
      if (opener && opener.isConnected) {
        window.setTimeout(() => opener.focus(), 0)
      }
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && selectedId) closeDetail(selectedId) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])
  const openNote = (id: string) => {
    const e = j.entries.find((x) => x.id === id)
    setSelectedId(id)
    setDraft(e?.content ?? '')
    setDraftTitle(e?.title ?? '')
    setDraftSummary(e?.summary ?? '')
    setUpdateFlash(null)
  }

  // FEAT-029 — one-tap hand-off: prefill the home ask box with this note's
  // content + links and switch to the home tab so the user can search it.
  const askAboutSelected = () => {
    if (!selected) return
    const q = [`about "${selected.title}":`, selected.content.trim(), ...selected.links]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()
    j.setQuestion(q)
    setSelectedId(null)
    setTab('home')
  }

  const saveEdit = async (resummarize: boolean) => {
    if (!selected) return
    setUpdating(true)
    const ok = await j.updateNote(selected.id, draft, resummarize, draftTitle, resummarize ? undefined : draftSummary)
    setUpdating(false)
    if (ok) {
      setUpdateFlash(resummarize ? 'saved with a fresh summary' : 'saved')
      notify('updated', `${crudToastText('updated', 'note', draftTitle.trim() || selected.title)}${resummarize ? ' — fresh summary saved' : ''}`)
      window.setTimeout(() => setUpdateFlash(null), 4000)
    } else {
      notify('error', "Couldn't save changes — see the alert above")
    }
  }

  const linkCount = j.entries.filter((e) => e.links.length > 0).length
  const noteCount = j.entries.length - linkCount
  const withSummary = j.entries.filter((e) => e.summary).length

  return (
    <motion.div
      className="g-notebook"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="g-appbar g-appbar-centered">
        <CreateButton label="New note" shortLabel="New" onClick={goCreateNote} ariaLabel="Create a new note" />
        <div className="g-title-center">{appInfo.title}</div>
        <div className="g-right">
          <SettingsButton onClick={onOpenSettings} />
          <AppHelp app={appInfo} />
        </div>
      </div>

      <AppTabs
        ariaLabel="notebook sections"
        storageId="notebook"
        onBack={onBack}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'add', label: 'add', icon: Plus },
          { id: 'notes', label: `notes (${j.entries.length})`, icon: StickyNote },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" id="notebook-panel-home" role="tabpanel" aria-labelledby="notebook-tab-home">
          <div className="g-hero">
            <p className="hub-kicker" style={{ marginBottom: 12 }}>notebook · ask your notes</p>
            <h1>what's on your mind?</h1>
            <p>search your saved notes only — nothing else.</p>
            <div className="g-askbar">
              <TextField
                variant="standard"
                fullWidth
                value={j.question}
                onChange={(e) => j.setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void j.handleAsk()}
                placeholder="search your saved notes — e.g. what links did I save?"
               
                className="g-ask-input"
                autoFocus={typeof window !== 'undefined' && window.innerWidth > 860}
                sx={{ flex: 1, '& .MuiInput-underline:before, & .MuiInput-underline:after': { borderBottom: 'none' }, '& .MuiInputBase-input': { fontSize: 16, px: 1.5 } }}
               slotProps={{ input: { 'aria-label': "Search your saved notes only" } }} />
              <Button variant="contained" className="g-ask-btn" onClick={() => void j.handleAsk()} disabled={j.asking || !j.question.trim()}>
                {j.asking ? 'Searching…' : 'Search'}
              </Button>
            </div>
            <p className="muted tiny" style={{ marginTop: 10 }}>answers come only from what you saved — not from the web.</p>
            <div className="g-chips">
              <Button variant="outlined" className="g-chip" onClick={() => { j.setQuestion('what links did I save?'); setTimeout(() => void j.handleAsk(), 0) }}>what links did I save?</Button>
              <Button variant="outlined" className="g-chip" onClick={() => { j.setQuestion('summarize my notebook'); setTimeout(() => void j.handleAsk(), 0) }}>summarize my notebook</Button>
              <Button variant="outlined" className="g-chip" onClick={() => { j.setQuestion('what are the key ideas?'); setTimeout(() => void j.handleAsk(), 0) }}>key ideas?</Button>
            </div>
            {j.answer && (
              <div className="g-answer">
                {j.answer.fallback ? (
                  <Button variant="outlined"
                    className="g-answer-label fallback-toggle"
                    title={fallbackReason((j.answer.status as NanoStatus | undefined)?.state)}
                    aria-expanded={showReason}
                    onClick={() => setShowReason((v) => !v)}
                  >
                    {showReason ? fallbackReason((j.answer.status as NanoStatus | undefined)?.state) : 'From your notes'}
                  </Button>
                ) : (
                  <div className="g-answer-label">From Nano</div>
                )}
                <p>{j.answer.answer}</p>
                {j.answer.contextScope && <p className="muted tiny" style={{ marginTop: 6 }} data-context-scope>{j.answer.contextScope}</p>}
              </div>
            )}
            <div style={{ marginTop: 18, display: 'flex' }}>
              <CreateButton label="Create note" shortLabel="New" onClick={goCreateNote} />
            </div>
            <div className="bo-stat-chips" aria-label="Notebook counts">
              <Button variant="outlined" type="button" className="bo-stat-chip" onClick={() => setTab('notes')}><strong>{j.entries.length}</strong> notes saved</Button>
              <Button variant="outlined" type="button" className="bo-stat-chip" onClick={() => { setWithLinks(true); setTab('notes') }}><strong>{linkCount}</strong> with links</Button>
              <Button variant="outlined" type="button" className="bo-stat-chip" onClick={() => { setStarredOnly(true); setTab('notes') }}><strong>{starredCount}</strong> starred</Button>
            </div>
          </div>
        </div>
      )}

      {tab === 'add' && (
        <div className="tab-panel" id="notebook-panel-add" role="tabpanel" aria-labelledby="notebook-tab-add">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="bo-pagehead">
              <div>
                <h2>create a note</h2>
                <p>paste a link or a few lines — every link is kept, and the title is made for you on save.</p>
              </div>
            </div>

            {j.saveError && <div className="alert error" style={{ marginBottom: 12 }}>{j.saveError}</div>}
            {j.dupWarning && (
              <div className="alert" role="alert" style={{ marginBottom: 12 }}>
                already saved as “{j.dupWarning.title.slice(0, 60)}” — <Button variant="text" className="link" onClick={() => { openNote(j.dupWarning!.id); setTab('notes') }} style={{ minHeight: 0, padding: 0 }}>jump to it</Button>{' '} · <Button variant="text" className="link" onClick={() => j.setDupWarning(null)} style={{ minHeight: 0, padding: 0 }}>keep editing</Button>
              </div>
            )}
            {savedFlash && (
              <Button variant="outlined" className="saved-flash" onClick={() => setTab('notes')} style={{ marginBottom: 12 }} aria-live="polite">
                ✓ {savedFlash} — see it in notes
              </Button>
            )}

            <label className="g-label" htmlFor="notebook-unified">your note</label>
            <TextField
              multiline
              fullWidth
              id="notebook-unified"
              inputRef={j.textareaRef}
              rows={6}
              value={j.content}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="paste a link or write a few lines…"
              sx={{ '& textarea': { fontSize: 16 } }}
            />

            {detected && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                {detected.map((site, i) => (
                  <span key={j.links[i]} className="saved-flash" style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 0 }}>
                    <Link2 size={13} aria-hidden="true" /> link kept: {site}
                  </span>
                ))}
                {(() => {
                  return noteWords > 0 ? (
                    <span className="saved-flash" style={{ width: 'auto', display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 0 }}>
                      <NotebookPen size={13} aria-hidden="true" /> your note kept: {noteWords} words
                    </span>
                  ) : null
                })()}
              </div>
            )}
            {!detected && <p className="muted tiny" style={{ marginTop: 8 }}>paste a link with your note — both are kept, and the title is made for you on save.</p>}

            {j.summary && (
              <div className="g-summary">
                <strong>Summary</strong>
                <p>{j.summary}</p>
              </div>
            )}

            <div className="g-actions">
              <Button variant="outlined" className="g-btn g-btn-light" onClick={() => void j.handleSummarize()} disabled={j.summarizing || (!j.content.trim() && j.links.length === 0)}>
                {j.summarizing ? 'Summarizing…' : 'Summarize'}
              </Button>
              <Button variant="contained" className="g-btn g-btn-dark bo-save-btn" onClick={() => { saveArmedRef.current = true; void j.handleSave() }} disabled={!canSave}>
                Create note <kbd>⌘S</kbd>
              </Button>
              {/* UX-031 — armed state lives in React (no DOM mutation); Escape
                  or a 3s timeout cancels; the message is announced politely. */}
              <Button variant="text" className="g-btn g-btn-text" aria-pressed={clearArmed} onClick={() => {
                if (!clearArmed) {
                  setClearArmed(true)
                  window.setTimeout(() => setClearArmed(false), 3000)
                  return
                }
                setClearArmed(false)
                j.setTitle(''); j.setContent(''); j.setLinks([]); j.setSummary('')
              }}
                onKeyDown={(e) => { if (e.key === 'Escape' && clearArmed) setClearArmed(false) }}
              >{clearArmed ? 'Tap again to clear' : 'Clear'}</Button>
              {clearArmed && <span className="tiny" role="status" aria-live="polite">tap again to clear — Escape cancels</span>}
            </div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="tab-panel" id="notebook-panel-notes" role="tabpanel" aria-labelledby="notebook-tab-notes">
          {selected ? (
            <div className="g-panel" style={{ maxWidth: 760, margin: '0 auto' }}>
              <div style={{display:'flex',gap:6,marginBottom:8,alignItems:'center'}}>
                <Button variant="text" className="g-btn g-btn-text" onClick={() => closeDetail(selectedId)}>← all saved</Button>
                {/* UX-030 — page within the filtered `visible` set, disable at
                    the ends (no silent wrap to the other side), show 3 of 12. */}
                <Button variant="text" className="g-btn g-btn-text" aria-label="previous note" disabled={(() => { const i = visible.findIndex((x) => x.id === selected!.id); return i <= 0 })()} onClick={() => { const i = visible.findIndex((x) => x.id === selected!.id); const prev = visible[i - 1]; if (prev) openNote(prev.id) }}>← prev</Button>
                <span className="tiny muted" role="status" aria-label={`note ${visible.findIndex((x) => x.id === selected!.id) + 1} of ${visible.length}`}>{visible.findIndex((x) => x.id === selected!.id) + 1} of {visible.length}</span>
                <Button variant="text" className="g-btn g-btn-text" aria-label="next note" disabled={(() => { const i = visible.findIndex((x) => x.id === selected!.id); return i < 0 || i >= visible.length - 1 })()} onClick={() => { const i = visible.findIndex((x) => x.id === selected!.id); const next = visible[i + 1]; if (next) openNote(next.id) }}>next →</Button>
              </div>
              <div className="g-panel-head">
                <h2 ref={detailHeadingRef} tabIndex={-1} style={{ outline: 'none' }}>{selected.title}</h2>
                <span>
                  {selected.starred ? '★ starred • ' : ''}{selected.date}{selected.links.length ? ` • ${selected.links.map(hostnameOf).join(', ')}` : ''}
                </span>
              </div>
              {selected.links.map((url) => (
                <div key={url} style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                  <a className="g-link" href={url} target="_blank" rel="noreferrer" style={{ flex: 1 }}>{url}</a>
                  {/* FEAT-031 — explicit per-link check only, never on render. */}
                  <Button variant="text" className="g-btn g-btn-text g-btn-small" disabled={checkingLink === url} onClick={() => void checkLink(url)} aria-label={`check ${hostnameOf(url)}`}>check</Button>
                  {linkStatus[url] && <span className="tiny" role="status" aria-label={`link status for ${hostnameOf(url)}`}>{linkStatus[url] === 'ok' ? 'ok' : linkStatus[url] === 'redirected' ? 'moved — opens elsewhere' : "couldn't reach"}</span>}
                </div>
              ))}
              <label className="g-label" htmlFor="note-summary-edit">summary (editable)</label>
              <TextField
                multiline
                fullWidth
                id="note-summary-edit"
                rows={3}
                value={draftSummary}
                onChange={(e) => setDraftSummary(e.target.value)}
                placeholder="no summary yet — write one, or save with a fresh summary"
                style={{ marginBottom: 8 }}
              />
              {selected.summary && <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => void j.copyText(selected.summary!)}>copy summary</Button>}
              <label className="g-label" htmlFor="note-title-edit">title (editable)</label>
              <TextField id="note-title-edit" fullWidth value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="title" style={{ marginBottom: 8 }} />
              <label className="g-label" htmlFor="note-detail">full note (editable)</label>
              <TextField
                multiline
                fullWidth
                id="note-detail"
                rows={8}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <p className="muted tiny">links update from the note text when you save.</p>
              {updateFlash && <div className="saved-flash" style={{ marginTop: 10 }} role="status" aria-live="polite">✓ {updateFlash}</div>}
              <div className="g-actions">
                <Button variant="outlined" className="g-btn g-btn-light" onClick={askAboutSelected}>
                  ask about this
                </Button>
                {detailDirty && (<>
                  <span className="tiny muted" role="status">unsaved changes</span>
                  <Button variant="contained" className="g-btn g-btn-dark" onClick={() => void saveEdit(false)} disabled={updating || !draft.trim()}>
                    {updating ? 'Saving…' : 'Save changes'}
                  </Button>
                  <Button variant="outlined" className="g-btn g-btn-light" onClick={() => void saveEdit(true)} disabled={updating || !draft.trim()}>
                    Save + new summary
                  </Button>
                </>)}
                <Button variant="text" className="g-btn g-btn-text" onClick={() => starWithToast(selected.id)}>
                  {selected.starred ? '★ starred' : '☆ star'}
                </Button>
                <Button variant="text" className="g-btn g-btn-text" onClick={() => { deleteWithUndo(selected); setSelectedId(null) }}>Delete</Button>
              </div>
            </div>
          ) : (
          <div className="g-panel" style={{ maxWidth: 760, margin: '0 auto' }}>
            <div className="g-panel-head spread bo-pagehead">
              <h2>saved notes ({visible.length})</h2>
              <div className="g-sources-tools">
                <CreateButton label="New note" shortLabel="New" onClick={goCreateNote} />
                <Button
                  variant={starredOnly ? 'contained' : 'outlined'}
                  className="g-chip"
                  onClick={() => setStarredOnly((v) => !v)}
                  aria-pressed={starredOnly}
                  startIcon={<Star size={13} aria-hidden="true" />}
                >
                  starred ({starredCount})
                </Button>
                <Button variant="outlined"
                  className="g-chip"
                  style={withLinks ? { background: 'var(--text)', color: 'var(--surface)' } : undefined}
                  onClick={() => setWithLinks((v) => !v)}
                  aria-pressed={withLinks}
                >
                  <Link2 size={13} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 4 }} />
                  with links ({linkCount})
                </Button>
                {hiddenCount > 0 && (
                  <Button variant="outlined"
                    className="g-chip"
                    style={showHidden ? { background: 'var(--text)', color: 'var(--surface)' } : undefined}
                    onClick={() => setShowHidden((v) => !v)}
                    aria-pressed={showHidden}
                    aria-label="Show hidden notes"
                  >
                    hidden ({hiddenCount})
                  </Button>
                )}
                <TextField
                  size="small"
                  value={j.filter}
                  onChange={(e) => j.setFilter(e.target.value)}
                  placeholder="Search saved"
                 
                  style={{ width: 140 }}
                 slotProps={{ input: { 'aria-label': "Search saved notes" } }} />
                {(['newest', 'oldest', 'title'] as const).map((s) => (
                  <Button variant="outlined"
                    key={s}
                    className="g-chip"
                    style={sort === s ? { background: 'var(--text)', color: 'var(--surface)' } : undefined}
                    onClick={() => setSort(s)}
                    aria-pressed={sort === s}
                  >
                    {s}
                  </Button>
                ))}
                {selectedForBulk.size > 0 && (
                  <>
                    <Button variant="outlined" className="g-chip" onClick={() => { const n = selectedForBulk.size; const allOk = [...selectedForBulk].map((id) => j.toggleStar(id)).every(Boolean); if (!allOk) return; setSelectedForBulk(new Set()); notify('updated', crudToastText('updated', `${n} note${n === 1 ? '' : 's'}`)) }} aria-label="Star selected">star selected</Button>
                    <Button variant="outlined" className="g-chip" onClick={() => { const n = selectedForBulk.size; if (!j.setArchived([...selectedForBulk], true)) return; setSelectedForBulk(new Set()); notify('updated', `${n} note${n === 1 ? '' : 's'} hidden`) }} aria-label="Hide selected">hide selected</Button>
                    <Button variant="outlined" className="g-chip" onClick={deleteSelectedWithUndo} aria-label="Delete selected">delete selected</Button>
                    <Button variant="outlined" className="g-chip" onClick={() => setSelectedForBulk(new Set())} aria-label="Clear selection">clear</Button>
                    <span className="tiny muted">{selectedForBulk.size} selected</span>
                  </>
                )}
                {hiddenCount > 0 && (
                  <Button variant="outlined" className="g-chip" onClick={() => { if (!j.setArchived(j.entries.filter((e) => e.archived).map((e) => e.id), false)) return; setShowHidden(false); notify('updated', `${hiddenCount} hidden note${hiddenCount === 1 ? '' : 's'} shown`) }} aria-label="Show hidden">show hidden</Button>
                )}
                <Button variant="outlined" className="g-btn g-btn-light g-btn-small" onClick={() => j.handleExport('json')}>Export</Button>
                <Button variant="outlined" className="g-btn g-btn-light g-btn-small" onClick={() => j.handleExport('markdown')} title="Download a readable markdown digest">MD</Button>
                <Button variant="outlined" className="g-btn g-btn-light g-btn-small" onClick={() => j.handleExport('json', { starredOnly: true })} title="Download only your starred notes">starred export</Button>
                <Button variant="outlined" className="g-btn g-btn-light g-btn-small" onClick={() => j.handleExport('json', { matches: visible })} title="Download only the notes shown now">export matches</Button>
                <Button
                  variant="outlined"
                  component="label"
                  title="Import a notebook-*.json backup"
                >
                  Import
                  <input
                    type="file"
                    accept=".json,application/json"
                    aria-label="Import notebook JSON"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void j.handleImport(f)
                      e.target.value = ''
                    }}
                  />
                </Button>
              </div>
            </div>

            <span id="bulk-hint" className="sr-only">select notes to star or hide in bulk</span>
            <div className="bo-list-tools" aria-label="Filter notes by date">
              <span className="tiny muted">saved</span>
              <Button variant="outlined" type="button" className="bo-chip" aria-pressed={dateChip === 'all'} onClick={() => applyDatePreset('all')}>all dates</Button>
              <Button variant="outlined" type="button" className="bo-chip" aria-pressed={dateChip === 'today'} onClick={() => applyDatePreset('today')}>today</Button>
              <Button variant="outlined" type="button" className="bo-chip" aria-pressed={dateChip === 'last7'} onClick={() => applyDatePreset('last7')}>last 7 days</Button>
              <label className="tiny muted" htmlFor="nb-from">from</label>
              <TextField id="nb-from" type="date" size="small" value={dateFrom} onChange={(e) => { setDateFrom(e.target.value); setDateChip('custom') }} className="g-input-sm bo-date-input"  slotProps={{ input: { 'aria-label': "Notes from date" } }} />
              <label className="tiny muted" htmlFor="nb-to">to</label>
              <TextField id="nb-to" type="date" size="small" value={dateTo} onChange={(e) => { setDateTo(e.target.value); setDateChip('custom') }} className="g-input-sm bo-date-input"  slotProps={{ input: { 'aria-label': "Notes to date" } }} />
              {dateActive && <Button variant="text" type="button" className="g-btn g-btn-text g-btn-small" onClick={() => applyDatePreset('all')}>clear dates</Button>}
            </div>
            <div className="g-list" >
              {visible.length > revealCount && <Button variant="text" className="link" onClick={() => setRevealCount((n) => n + 100)}>show more ({visible.length - revealCount} left, shows next 100)</Button>}
              {displayNotes.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><Star size={22} aria-hidden="true" /></div>
                  <p className="empty-title">{starredOnly ? 'no starred notes yet' : withLinks ? 'no notes with links yet' : dateActive ? 'no notes in this date range' : 'nothing saved yet'}</p>
                  <p className="empty-sub">{starredOnly ? 'tap the star on any note to pin it here.' : dateActive ? 'try Last 7 days or clear the dates.' : 'drop a link or a few lines — you’ll find everything here.'}</p>
                  {dateActive && <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyDatePreset('all')} style={{ marginRight: 8 }}>clear dates</Button>}
                  <Button variant="contained" className="g-btn g-btn-dark bo-save-btn" onClick={goCreateNote}>Create note</Button>
                </div>
              )}
              {displayNotes.map((e, idx) => (
                <motion.article
                  key={e.id}
                  className="g-row"
                  initial={reduced ? false : { opacity: 1, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="g-row-top">
                    <Checkbox aria-describedby="bulk-hint" checked={selectedForBulk.has(e.id)} onChange={() => setSelectedForBulk((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n })} aria-label={`Select note ${idx + 1} of ${displayNotes.length}, ${e.date} for bulk`} size="small" />
                    <strong>{filter.trim() ? (rowDecor.titleById.get(e.id) ?? e.title) : e.title}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Button variant="outlined"
                        className="g-x"
                        onClick={() => starWithToast(e.id)}
                        aria-label={e.starred ? `Unstar ${e.title}` : `Star ${e.title}`}
                        aria-pressed={Boolean(e.starred)}
                        style={e.starred ? { color: 'var(--accent)', borderColor: 'var(--accent)' } : undefined}
                      >
                        <Star size={14} aria-hidden="true" fill={e.starred ? 'currentColor' : 'none'} />
                      </Button>
                      <Button variant="outlined" className="g-x" onClick={() => deleteWithUndo(e)} aria-label={`Delete ${e.title}`}><Trash2 size={14} aria-hidden="true" /></Button>
                    </div>
                  </div>
                  {e.links.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                      {e.links.map((url) => (
                        <a key={url} className="g-link" href={url} target="_blank" rel="noreferrer">
                          {filter.trim() ? (rowDecor.hostByUrl.get(url) ?? hostnameOf(url)) : hostnameOf(url)}
                        </a>
                      ))}
                    </div>
                  )}
                  {e.summary ? <p className="g-row-summary">{filter.trim() ? (rowDecor.summaryById.get(e.id) ?? e.summary) : e.summary}</p> : <p className="g-row-body">{filter.trim() ? (rowDecor.bodyById.get(e.id) ?? e.content) : e.content}</p>}
                  {filter.trim() && (() => {
                    const s = rowDecor.snippetById.get(e.id)
                    if (!s) return null
                    const fieldLabel = s.field ? ` in ${s.field}` : ''
                    return (
                      <p className="g-row-snippet" aria-label={`matched snippet${fieldLabel}`}>
                        <span className="muted tiny">…{fieldLabel.slice(1) || ''} …</span>{' '}
                        {s.hits.length === 3 ? (
                          <>{s.hits[0]}<mark>{s.hits[1]}</mark>{s.hits[2]}</>
                        ) : (
                          s.text
                        )}
                      </p>
                    )
                  })()}
                  <div className="g-row-meta">
                    {e.date} • {e.links.length ? `${e.links.length > 1 ? `${e.links.length} links` : 'link'} + note` : 'note'}{e.starred ? ' • ★ starred' : ''}{e.archived ? ' • hidden' : ''} • <Button variant="text" className="link" ref={(el) => { if (el) openersRef.current.set(e.id, el) }} onClick={() => openNote(e.id)} aria-label={`Open ${e.title}`} style={{ minHeight: 0, padding: 0 }}>open</Button>
                  </div>
                </motion.article>
              ))}
            </div>
            {j.importResult && (
              <div
                className={j.importResult.error ? 'alert error' : 'saved-flash'}
                role={j.importResult.error ? 'alert' : 'status'}
                aria-live="polite"
                style={{ marginTop: 8 }}
              >
                {j.importResult.error
                  ? `Couldn't import: ${j.importResult.error}`
                  : `imported ${j.importResult.added} note${j.importResult.added === 1 ? '' : 's'}, skipped ${j.importResult.skipped} ${j.importResult.skipped === 1 ? 'duplicate' : 'duplicates'}`}
              </div>
            )}
            {j.entries.length > 0 && <Button variant="text" className="link" onClick={clearAllWithUndo}>clear all sources</Button>}
            {j.clearedSnapshot && j.clearedSnapshot.length > 0 && (
              <div className="saved-flash" role="status" aria-live="polite" style={{ marginTop: 12 }}>
                cleared {j.clearedSnapshot.length} notes — <Button variant="text" className="link" onClick={applyClearAllUndo} style={{ minHeight: 0, padding: 0 }}>undo</Button>
              </div>
            )}
            {undoEntry && (
              <div className="saved-flash" role="status" aria-live="polite" style={{ marginTop: 12 }}>
                deleted “{undoEntry.title.slice(0, 40)}” — <Button variant="text" className="link" onClick={applyUndo} style={{ minHeight: 0, padding: 0 }}>undo</Button>
              </div>
            )}
            <p className="muted tiny">Stored locally — localStorage, private.</p>
          </div>
          )}
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" id="notebook-panel-stats" role="tabpanel" aria-labelledby="notebook-tab-stats">
          <StatsPanel
            stats={[
              { label: 'notes saved', value: j.entries.length },
              { label: 'links', value: linkCount },
              { label: 'plain notes', value: noteCount },
              { label: 'starred', value: starredCount },
            ]}
            bars={[
              { label: 'links', pct: j.entries.length ? (linkCount / j.entries.length) * 100 : 0 },
              { label: 'average note length', pct: Math.min(100, j.entries.reduce((a,e)=>a+e.content.length,0)/Math.max(1,j.entries.length)/2) },
              { label: 'notes', pct: j.entries.length ? (noteCount / j.entries.length) * 100 : 0 },
              { label: 'summarized', pct: j.entries.length ? (withSummary / j.entries.length) * 100 : 0 },
            ]}
            note={`${j.stats.distinctDays} day${j.stats.distinctDays === 1 ? '' : 's'} of saving · stored locally, private`}
          />
        </div>
      )}
      </AppTabs>
    </motion.div>
  )
}
