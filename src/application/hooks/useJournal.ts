import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { JournalEntry, Mood } from '../../domain/entities/JournalEntry'
import { getContainer } from '../container'
import { STORAGE_KEYS } from '../../infrastructure/persistence/keys'

export function useJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>(() => {
    try { return getContainer().journalService.loadEntries() } catch { return [] }
  })
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [mood, setMood] = useState<Mood>('neutral')
  const [summary, setSummary] = useState('')
  const [summarizing, setSummarizing] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [filter, setFilter] = useState('')
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState<{ answer: string; fallback: boolean; status?: unknown } | null>(null)
  const [asking, setAsking] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.SEEDED) !== '1') {
        const { journalRepo } = getContainer()
        const seeded = journalRepo.seedSampleData()
        setEntries(seeded)
        localStorage.setItem(STORAGE_KEYS.SEEDED, '1')
      }
    } catch { /* noop */ }
  }, [])

  const filtered = useMemo(() => {
    const { journalService } = getContainer()
    return journalService.filterEntries(entries, filter)
  }, [entries, filter])

  const stats = useMemo(() => {
    const { journalService } = getContainer()
    return journalService.computeStats(entries)
  }, [entries])

  const handleSummarize = useCallback(async () => {
    if (!content.trim()) return
    setSummarizing(true)
    try {
      const { journalService } = getContainer()
      const s = await journalService.summarizeContent(content)
      setSummary(s)
    } catch (e: unknown) {
      setSummary(`[Local fallback] ${content.slice(0, 180)}... (Nano summarize failed: ${e instanceof Error ? e.message : String(e)})`)
    } finally {
      setSummarizing(false)
    }
  }, [content])

  const handleSave = useCallback(async () => {
    if (!content.trim()) {
      setSaveError('Write something first')
      return
    }
    const { journalService } = getContainer()
    const { entries: updated, ok, error } = await journalService.createEntry({
      title: title.trim() || `Journal ${new Date().toLocaleDateString()}`,
      content: content.trim(),
      mood,
      summary,
    })
    if (!ok) {
      setSaveError(`Failed to save: ${error} - storage full or blocked.`)
      return
    }
    setEntries(updated)
    setTitle('')
    setContent('')
    setSummary('')
    setSaveError('')
    textareaRef.current?.focus()
  }, [title, content, mood, summary])

  const handleAsk = useCallback(async () => {
    if (!question.trim() || entries.length === 0) return
    setAsking(true)
    setAnswer(null)
    try {
      const { journalService } = getContainer()
      const res = await journalService.askMemory(question, entries)
      setAnswer(res)
    } catch (e: unknown) {
      setAnswer({ answer: `Error: ${e instanceof Error ? e.message : String(e)}`, fallback: true })
    } finally {
      setAsking(false)
    }
  }, [question, entries])

  const handleDelete = useCallback((id: string) => {
    const { journalService } = getContainer()
    const { entries: updated, ok, error } = journalService.deleteEntry(id)
    if (!ok) {
      setSaveError(`Delete failed: ${error}`)
      return
    }
    setEntries(updated)
  }, [])

  const handleExport = useCallback(() => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nano-journal-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [entries])

  const handleClearAll = useCallback(() => {
    if (confirm('Clear all memories?')) {
      const { journalRepo } = getContainer()
      journalRepo.clearAll()
      setEntries([])
    }
  }, [])

  return {
    entries, setEntries, title, setTitle, content, setContent, mood, setMood,
    summary, setSummary, summarizing, handleSummarize, saveError,
    filter, setFilter, filtered, stats, question, setQuestion, answer, asking, handleAsk,
    handleSave, handleDelete, handleExport, handleClearAll, textareaRef,
  }
}
