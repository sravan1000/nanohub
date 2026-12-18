import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { allUrlsInText, deriveAutoTitle, type JournalEntry } from '../../domain/entities/JournalEntry'
import type { StorageResult } from '../../domain/ports/IJournalRepository'
import { deriveEditedLinks } from '../../domain/services/JournalService'
import { userFacingError } from '../../domain/entities/fallbackReason'
import { getContainer } from '../container'
// STORAGE_KEYS access via container only (hexagonal)


export function useJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    try { return getContainer().journalService.loadEntries() } catch { return [] }
  })
  // CRIT-025 — surface corrupt-primary recovery (chat's recoveredNote parity)
  // instead of silently showing an empty/recovered notebook.
  const [recoveredNote, setRecoveredNote] = useState<string>(() => {
    try {
      const m = getContainer().journalService.getLoadMeta()
      if (m.recovered) return 'recovered your notes from a backup — a damaged save was replaced with the last good copy.'
      if (m.corrupt) return 'your saved notes couldn’t be read — the saved data may be damaged. anything you save now starts fresh.'
      return ''
    } catch {
      return ''
    }
  })
  const dismissRecoveredNote = useCallback(() => setRecoveredNote(''), [])
  // Restore the half-written note from the adapter draft on mount.
  const initialDraft = useRef<string | null>(null)
  if (initialDraft.current === null) {
    try { initialDraft.current = getContainer().journalRepo.loadDraft() } catch { initialDraft.current = '' }
  }
  const [title, setTitle] = useState('')
  const [content, setContent] = useState(() => initialDraft.current ?? '')
  const [links, setLinks] = useState<string[]>(() => allUrlsInText(initialDraft.current ?? ''))
  const [summary, setSummary] = useState('')
  const [summarizing, setSummarizing] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [filter, setFilter] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<{ answer: string; fallback: boolean; status?: unknown; contextScope?: string } | null>(null)
  const [asking, setAsking] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    try {
      if (getContainer().journalRepo.loadMeta().seeded !== '1') {
        const { journalRepo } = getContainer()
        const seeded = journalRepo.seedSampleData()
        setEntries(seeded)
        getContainer().journalRepo.saveMeta({ seeded: '1' })
      }
    } catch { /* noop */ }
  }, [])

  // CRIT-027 — draft autosave outcome: a failed save must be visible, not
  // swallowed behind "autosaved" confidence (words stay in the box meanwhile).
  const [draftError, setDraftError] = useState('')
  // Autosave the half-written note (debounced) through the adapter so a
  // refresh or tab switch can't lose it; an empty box clears the draft.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const { journalRepo } = getContainer()
        if (content) {
          const res = journalRepo.saveDraft(content)
          setDraftError(res.ok ? '' : 'couldn’t save your draft — this device storage may be full. your words stay in the box while this tab is open, but they are not saved yet.')
        } else {
          journalRepo.clearDraft()
          setDraftError('')
        }
      } catch { /* storage unavailable — draftError stays as-is */ }
    }, 300)
    return () => clearTimeout(t)
  }, [content])

  const [debouncedFilter, setDebouncedFilter] = useState(filter)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedFilter(filter), 150)
    return () => clearTimeout(t)
  }, [filter])
  const filtered = useMemo(() => {
    const { journalService } = getContainer()
    return journalService.filterEntries(entries, debouncedFilter)
  }, [entries, debouncedFilter])

  const stats = useMemo(() => {
    const { journalService } = getContainer()
    return journalService.computeStats(entries)
  }, [entries])

  const handleSummarize = useCallback(async () => {
    const text = [...links, content.trim()].filter(Boolean).join('\n\n')
    if (!text) return
    setSummarizing(true)
    try {
      const { journalService } = getContainer()
      const s = await journalService.summarizeContent(text)
      setSummary(s)
    } catch {
      // PROD-031 — never persist a raw exception into a saved summary.
      // Keep the plain slice the service fallback would produce; any
      // failure detail stays in transient saveError UI, not entry.summary.
      setSummary(text.slice(0, 180) + (text.length > 180 ? '...' : ''))
      setSaveError('summarize isn’t ready — kept a plain preview. you can still save.')
    } finally {
      setSummarizing(false)
    }
  }, [content, links])

  // UX-029 — the duplicate carries its id so "jump to it" opens the exact
  // entry instead of filtering by a 12-char title prefix.
  const [dupWarning, setDupWarning] = useState<{ id: string; title: string } | null>(null)

  const handleSave = useCallback(async () => {
    setDupWarning(null)
    const text = [content.trim(), ...links].filter(Boolean).join(' ')
    if (!text) {
      setSaveError('Add a link or some text first')
      return
    }
    // Duplicate-link guard: warn instead of silently creating a second identical note.
    const normLinks = [...new Set(links)].sort().join('|').toLowerCase()
    const normContent = content.trim().toLowerCase()
    const normSummary = (summary ?? '').trim().toLowerCase()
    const dup = entries.find((e) => {
      const eLinks = [...e.links].sort().join('|').toLowerCase()
      const eContent = e.content.trim().toLowerCase()
      return eLinks === normLinks && eContent === normContent && (e.summary.trim().toLowerCase() === normSummary || normSummary === '') ? (normLinks !== '' || normContent !== '') : false
    })
    if (dup) {
      setDupWarning({ id: dup.id, title: dup.title })
      return
    }
    const { journalService } = getContainer()
    // Title is always generated on save — a short 5–8 word first line.
    const autoTitle = deriveAutoTitle(content, links[0])
    const { entries: updated, ok, error } = await journalService.createEntry({
      title: title.trim() || autoTitle,
      content: content.trim() || links.join(' '),
      links,
      summary,
    })
    if (!ok) {
      setSaveError(`Couldn't save${error ? `: ${userFacingError(error)}` : ''}`)
      return
    }
    setEntries(updated)
    setTitle('')
    setContent('')
    setLinks([])
    setSummary('')
    setSaveError('')
    try { getContainer().journalRepo.clearDraft() } catch { /* draft already cleared by the autosave effect */ }
    textareaRef.current?.focus()
  }, [title, content, links, summary, entries])

  const handleAsk = useCallback(async () => {
    // UX-035 — first-run asks (nothing saved yet) get an explicit empty
    // state instead of silence.
    if (entries.length === 0) {
      if (!question.trim()) return
      setAnswer({ answer: 'save something first — nothing to search yet', fallback: true })
      return
    }
    if (!question.trim()) return
    setAsking(true)
    setAnswer(null)
    try {
      const { journalService } = getContainer()
      const res = await journalService.askMemory(question, entries)
      setAnswer(res)
    } catch (e: unknown) {
      console.error(e)
      setAnswer({ answer: 'I couldn’t answer just now — try again in a moment.', fallback: true })
    } finally {
      setAsking(false)
    }
  }, [question, entries])

  const toggleStar = useCallback((id: string): boolean => {
    const current = entries.find((e) => e.id === id)
    if (!current) return false
    const { journalService } = getContainer()
    const { entries: updated, ok, error } = journalService.updateEntry(id, { starred: !current.starred })
    if (!ok) {
      setSaveError(`Couldn't star${error ? `: ${userFacingError(error)}` : ''}`)
      return false
    }
    setEntries(updated)
    return true
  }, [entries])

  // Bulk hide/show (PROD-030): every id goes through
  // JournalService.updateEntry so presentation never touches the repo
  // directly. A failed write surfaces via saveError; earlier ids in the
  // batch stay applied.
  const setArchived = useCallback((ids: string[], archived: boolean): boolean => {
    if (ids.length === 0) return false
    const { journalService } = getContainer()
    const res = journalService.setArchivedMany(ids, archived)
    if (!res.ok) {
      // ENG-035 — never apply a write storage rejected; keep memory in
      // sync with disk and surface the failure.
      setSaveError(`Couldn't ${archived ? 'hide' : 'show'}${res.error ? `: ${userFacingError(res.error)}` : ''}`)
      return false
    }
    setEntries(res.entries)
    return true
  }, [])

  const handleDelete = useCallback((id: string) => {
    const { journalService } = getContainer()
    const { entries: updated, ok, error } = journalService.deleteEntry(id)
    if (!ok) {
      setSaveError(`Delete failed${error ? `: ${userFacingError(error)}` : ''}`)
      return
    }
    setEntries(updated)
  }, [])

  // Restore a deleted entry as-is (same id) — backing an undo window.
  const restoreEntry = useCallback((entry: JournalEntry): StorageResult => {
    const { journalRepo } = getContainer()
    const current = journalRepo.loadEntries()
    if (current.some((e) => e.id === entry.id)) return { ok: true }
    const r = journalRepo.saveEntries([entry, ...current])
    if (!r.ok) {
      setSaveError(`Couldn't undo delete${r.error ? `: ${userFacingError(r.error)}` : ''}`)
      return r
    }
    setEntries(journalRepo.loadEntries())
    return r
  }, [])

  // ENG-034 — clipboard writes go through the port (mockable, consistent
  // across apps); presentation never touches navigator.clipboard.
  const copyText = useCallback(async (text: string): Promise<boolean> => {
    try {
      return await getContainer().clipboard.writeText(text)
    } catch {
      return false
    }
  }, [])

  // FEAT-031 — explicit, user-initiated link check only (never on render).
  const checkLink = useCallback(async (url: string) => {
    try {
      return await getContainer().linkHealth.check(url)
    } catch {
      return 'unreachable' as const
    }
  }, [])

  // FEAT-030 — `starredOnly` narrows the export to favourites.
  // FEAT-035 — `matches` carries the caller's already-filtered view.
  const handleExport = useCallback((format: 'json' | 'markdown' = 'json', opts?: { starredOnly?: boolean; matches?: JournalEntry[] }) => {
    try {
      const { journalService } = getContainer()
      const scoped = journalService.selectExportEntries(entries, opts)
      const stem = opts?.matches ? 'notebook-matches' : opts?.starredOnly ? 'notebook-starred' : 'notebook'
      if (format === 'markdown') {
        const datePart = new Date().toISOString().slice(0, 10)
        const body = scoped.map((e) => {
          const lines = [`## ${e.title}`, '']
          if (e.links?.length) { lines.push(...e.links.map((l) => `- ${l}`), '') }
          if (e.summary) lines.push(e.summary, '')
          if (e.content) lines.push(e.content, '')
          lines.push('---', '')
          return lines.join('\n')
        }).join('\n')
        const blob = new Blob([body], { type: 'text/markdown' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${stem}-${datePart}.md`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        return
      }
      const blob = new Blob([JSON.stringify(scoped, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${stem}-${new Date().toISOString().slice(0, 10)}.json`
      // The anchor must be attached to the document for Firefox to honor a
      // synthetic click — an unattached anchor silently does nothing there.
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // Revoke on a delay so the browser has time to start the download before
      // the blob URL goes away.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (e) {
      setSaveError(`Couldn't export: ${userFacingError(e instanceof Error ? e.message : String(e))}`)
    }
  }, [entries])

  // Snapshot for the clear-all undo window; null once restored or dismissed.
  const [clearedSnapshot, setClearedSnapshot] = useState<JournalEntry[] | null>(null)

  // Snapshot first, then wipe; returns the cleared count (0 = cancelled —
  // the caller starts its 5s undo timer only when this is > 0).
  const handleClearAll = useCallback((): number => {
    const { journalRepo } = getContainer()
    const snapshot = journalRepo.loadEntries()
    if (snapshot.length === 0) return 0
    if (!confirm('Clear all notes?')) return 0
    const cleared = journalRepo.clearAll()
    if (!cleared.ok) {
      // ENG-035 — never clear the UI when storage rejected the wipe.
      setSaveError(`Could not clear: ${userFacingError(cleared.error ?? 'storage rejected the change')}`)
      return 0
    }
    // Belt-and-braces: verify the post-condition even on an ok result.
    if (journalRepo.loadEntries().length !== 0) {
      setSaveError('Could not clear: notes are still saved')
      return 0
    }
    setEntries([])
    // PROD-033 — a fresh add box must not rehydrate the pre-clear draft.
    // Clear the persisted draft synchronously: the autosave effect only
    // clears it after its 300ms debounce, so a reload inside that window
    // would resurrect the stale draft. Also reset the mount-restore ref.
    try { journalRepo.clearDraft() } catch { /* storage unavailable */ }
    initialDraft.current = ''
    setContent('')
    setLinks([])
    setClearedSnapshot(snapshot)
    return snapshot.length
  }, [])

  // Restore the pre-clear snapshot through the same saveEntries path as
  // restoreEntry, merging by id so a note added in the meantime survives.
  const undoClearAll = useCallback((snapshot: JournalEntry[]): StorageResult => {
    const { journalRepo } = getContainer()
    const current = journalRepo.loadEntries()
    const snapIds = new Set(snapshot.map((e) => e.id))
    const merged = [...snapshot, ...current.filter((e) => !snapIds.has(e.id))]
    const r = journalRepo.saveEntries(merged)
    if (!r.ok) {
      setSaveError(`Couldn't undo clear all${r.error ? `: ${userFacingError(r.error)}` : ''}`)
      return r
    }
    setEntries(merged)
    setClearedSnapshot(null)
    return r
  }, [])

  const dismissClearedSnapshot = useCallback(() => {
    setClearedSnapshot(null)
  }, [])

  const [importResult, setImportResult] = useState<{ added: number; skipped: number; error?: string } | null>(null)

  const handleSaveForce = useCallback(async (force: boolean) => {
    if (!force) return handleSave()
  }, [handleSave])

  const handleImport = useCallback(async (file: File) => {
    try {
      const text = await file.text()
      const parsed = JSON.parse(text)
      if (!Array.isArray(parsed)) throw new Error('expected a JSON array')
      const { journalRepo, journalService } = getContainer()
      const existing = journalRepo.loadEntries()
      // TEST-030 — dedupe / malformed-row rules live in the service so they
      // are unit-testable without a DOM renderer; the hook only persists.
      const { toAdd, skipped } = journalService.selectImportCandidates(parsed, existing)
      if (toAdd.length > 0) {
        const merged = [...toAdd, ...existing]
        const r = journalRepo.saveEntries(merged)
        if (!r.ok) throw new Error(r.error)
        setEntries(merged)
      }
      setImportResult({ added: toAdd.length, skipped })
      window.setTimeout(() => setImportResult(null), 6000)
    } catch (e: unknown) {
      setImportResult({ added: 0, skipped: 0, error: userFacingError(e instanceof Error ? e.message : String(e)) })
      window.setTimeout(() => setImportResult(null), 6000)
    }
  }, [])

  // Bulk delete of the multi-selected notes — same confirm + undo-window
  // contract as clear-all (snapshot lands in clearedSnapshot, so the
  // existing undo toast restores them). Returns the deleted count.
  const handleDeleteMany = useCallback((ids: string[]): number => {
    if (ids.length === 0) return 0
    const { journalService } = getContainer()
    const snapshot = journalService.loadEntries().filter((e) => ids.includes(e.id))
    if (snapshot.length === 0) return 0
    if (!confirm(`Delete ${snapshot.length} note${snapshot.length === 1 ? '' : 's'}?`)) return 0
    const { ok, error } = journalService.deleteMany(snapshot.map((e) => e.id))
    if (!ok) {
      setSaveError(`Couldn't delete${error ? `: ${userFacingError(error)}` : ''}`)
      return 0
    }
    setEntries(journalService.loadEntries())
    setClearedSnapshot(snapshot)
    return snapshot.length
  }, [])

  // Whole-note edit from the detail view; optionally refresh the summary
  // from the edited text plus its link, so the context stays honest.
  // Links re-derive from the edited text (see deriveEditedLinks) and a
  // hand-edited summary saves as-is unless resummarize asks for a fresh one.
  const updateNote = useCallback(
    async (id: string, content: string, resummarize: boolean, title?: string, summary?: string) => {
      const current = entries.find((e) => e.id === id)
      if (!current || !content.trim()) return false
      const { journalService } = getContainer()
      // CRIT-026 — edits no longer append a full copy of the prior note to
      // a `history` field no surface ever read; the repository strips any
      // legacy history on load so stored blobs stop carrying the copies.
      let patch: Partial<JournalEntry> = {
        content: content.trim(),
        links: deriveEditedLinks(current, content.trim()),
      }
      if (title !== undefined) {
        const trimmed = title.trim()
        patch.title = trimmed || deriveAutoTitle(content.trim(), patch.links?.[0] ?? current.links?.[0])
      }
      if (resummarize) {
        const context = [...(patch.links ?? []), content.trim()].filter(Boolean).join('\n\n')
        patch.summary = await journalService.summarizeContent(context)
      } else if (summary !== undefined) {
        patch.summary = summary.trim()
      }
      const { entries: updated, ok, error } = journalService.updateEntry(id, patch)
      if (!ok) {
        setSaveError(`Couldn't save${error ? `: ${userFacingError(error)}` : ''}`)
        return false
      }
      setEntries(updated)
      return true
    },
    [entries],
  )

  return {
    entries, setEntries, title, setTitle, content, setContent, links, setLinks,
    summary, setSummary, summarizing, handleSummarize, saveError, draftError,
    filter, setFilter, filtered, stats, question, setQuestion, answer, asking, handleAsk,
    handleSave, handleDelete, handleDeleteMany, restoreEntry, toggleStar, setArchived, updateNote, copyText, checkLink, handleExport, handleClearAll,
    clearedSnapshot, undoClearAll, dismissClearedSnapshot, recoveredNote, dismissRecoveredNote, textareaRef,
    handleImport, importResult, dupWarning, setDupWarning, handleSaveForce,
  }
}
