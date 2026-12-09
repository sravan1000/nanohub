import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatSession } from '../../domain/entities/Chat'
import { getContainer } from '../container'

export function useChat() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try { return getContainer().chatService.loadSessions() } catch { return [] }
  })
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      const s = getContainer().chatService.loadSessions()
      return s[0]?.id ?? null
    } catch { return null }
  })
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fallbackNote, setFallbackNote] = useState(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // ensure we have at least one session
  useEffect(() => {
    if (sessions.length === 0) {
      try {
        const { chatService } = getContainer()
        const first = chatService.ensureFirstSession()
        setSessions(chatService.loadSessions())
        setActiveId(first.id)
      } catch { /* noop */ }
    } else if (!activeId) {
      setActiveId(sessions[0]!.id)
    }
  }, [sessions, activeId])

  const active = sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null
  const messages = active?.messages ?? []

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  const refresh = useCallback(() => {
    const { chatService } = getContainer()
    setSessions(chatService.loadSessions())
  }, [])

  const newChat = useCallback(() => {
    const { chatService } = getContainer()
    const s = chatService.createSession('New chat')
    setSessions(chatService.loadSessions())
    setActiveId(s.id)
    setInput('')
    setError('')
  }, [])

  const selectSession = useCallback((id: string) => {
    setActiveId(id)
    setInput('')
  }, [])

  const renameSession = useCallback((id: string, title: string) => {
    const name = title.trim()
    if (!name) return
    const { chatService } = getContainer()
    const r = chatService.renameSession(id, name)
    if (r.ok) setSessions(chatService.loadSessions())
  }, [])

  const deleteSession = useCallback((id: string) => {
    if (!confirm('Delete this chat?')) return
    const { chatService } = getContainer()
    chatService.deleteSession(id)
    const next = chatService.loadSessions()
    setSessions(next)
    if (activeId === id) setActiveId(next[0]?.id ?? null)
    if (next.length === 0) {
      const first = chatService.ensureFirstSession()
      setSessions(chatService.loadSessions())
      setActiveId(first.id)
    }
  }, [activeId])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || loading || !activeId) return
    setError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const { session, fallback } = await chatService.sendInSession(activeId, text, notebook)
      setSessions(chatService.loadSessions())
      setActiveId(session.id)
      setInput('')
      setFallbackNote(fallback)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setLoading(false) }
  }, [input, loading, activeId])

  const clearActive = useCallback(() => {
    if (!activeId) return
    if (!confirm('Clear this chat history?')) return
    const { chatService } = getContainer()
    // clear messages but keep session
    const sessionsNow = chatService.loadSessions()
    const idx = sessionsNow.findIndex((s) => s.id === activeId)
    if (idx === -1) return
    const cleared = { ...sessionsNow[idx]!, messages: [], updatedAt: new Date().toISOString(), title: 'New chat' }
    const next = sessionsNow.map((s) => (s.id === activeId ? cleared : s))
    chatService.clearAll()
    // re-save with one cleared
    chatService.loadSessions
    // directly use repo via container
    getContainer().chatRepo.saveSessions(next)
    setSessions(next)
    setInput('')
  }, [activeId])

  return { sessions, activeId, active, messages, input, setInput, loading, error, fallbackNote, send, newChat, selectSession, renameSession, deleteSession, clearActive, bottomRef, refresh }
}
