import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatSession } from '../../domain/entities/Chat'
import { fallbackReason } from '../../domain/entities/fallbackReason'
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
  const [fallbackReasonText, setFallbackReasonText] = useState('')
  const [withNotebook, setWithNotebook] = useState(true)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // No starter session is created — empty means empty until the user chats.
  useEffect(() => {
    if (!activeId && sessions.length > 0) {
      setActiveId(sessions[0]!.id)
    }
  }, [sessions, activeId])

  const active = activeId ? sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null : null
  const messages = active?.messages ?? []

  // Only yank the viewport when the user is already near the bottom —
  // scrolling up to read history must not be overridden by every incoming
  // message. The buffer covers one bubble appended below the fold.
  useEffect(() => {
    const el = bottomRef.current
    if (!el) return
    const nearBottom = el.getBoundingClientRect().top <= window.innerHeight + 400
    if (nearBottom) el.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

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
    if (!r.ok) { setError(r.error || 'Could not rename'); return }
    setSessions(chatService.loadSessions())
  }, [])

  // A11Y-031 — confirmation lives in presentation (inline dialog with
  // Escape + focus return), never a blocking native here.
  const deleteSession = useCallback((id: string) => {
    const { chatService } = getContainer()
    chatService.deleteSession(id)
    const next = chatService.loadSessions()
    setSessions(next)
    if (activeId === id) setActiveId(next[0]?.id ?? null)
  }, [activeId])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || loading) return
    setError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      // First message creates its chat on demand — no blank starters.
      let targetId = activeId
      if (!targetId) {
        const created = chatService.createSession('New chat')
        setSessions(chatService.loadSessions())
        setActiveId(created.id)
        targetId = created.id
      }
      const { session, fallback } = await chatService.sendInSession(targetId, text, notebook, { ignoreNotebook: !withNotebook })
      setSessions(chatService.loadSessions())
      setActiveId(session.id)
      setInput('')
      setFallbackNote(fallback)
      if (fallback) {
        try {
          const status = await getContainer().nanoService.checkStatus()
          setFallbackReasonText(fallbackReason(status.state))
        } catch {
          setFallbackReasonText(fallbackReason('error'))
        }
      } else {
        setFallbackReasonText('')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setLoading(false) }
  }, [input, loading, activeId, withNotebook])

  const editLastUser = useCallback(async (newText: string) => {
    if (!activeId || loading || !newText.trim()) return
    setError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const { fallback } = await chatService.editLastUserAndResend(activeId, newText, notebook, { ignoreNotebook: !withNotebook } as any)
      // fallback to older signature if needed
      setSessions(chatService.loadSessions())
      setFallbackNote(fallback)
    } catch (e: unknown) {
      try {
        const { chatService: cs2, journalRepo: jr2 } = getContainer()
        const nb2 = jr2.loadEntries()
        const r = await (cs2 as any).editLastUserAndResend(activeId, newText, nb2)
        setSessions(cs2.loadSessions())
        setFallbackNote(r.fallback)
      } catch (e2: unknown) {
        setError(e2 instanceof Error ? e2.message : String(e2))
      }
    } finally { setLoading(false) }
  }, [activeId, loading, withNotebook])

  const regenerate = useCallback(async () => {
    if (!activeId || loading) return
    const session = sessions.find((s) => s.id === activeId)
    if (!session) return
    setError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const { fallback } = await chatService.regenerateLast(activeId, notebook)
      setSessions(chatService.loadSessions())
      setFallbackNote(fallback)
      if (fallback) {
        try {
          const status = await getContainer().nanoService.checkStatus()
          setFallbackReasonText(fallbackReason(status.state))
        } catch {
          setFallbackReasonText(fallbackReason('error'))
        }
      } else {
        setFallbackReasonText('')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setLoading(false) }
  }, [activeId, loading, sessions])

  // A11Y-031 — confirmation lives in presentation (inline dialog with
  // Escape + focus return), never a blocking native here.
  const clearActive = useCallback(() => {
    if (!activeId) return
    const { chatRepo } = getContainer()
    const sessionsNow = chatRepo.loadSessions()
    const target = sessionsNow.find((s) => s.id === activeId)
    if (!target) return
    const cleared = { ...target, messages: [], updatedAt: new Date().toISOString(), title: 'New chat' }
    const next = sessionsNow.map((s) => (s.id === activeId ? cleared : s))
    const r = chatRepo.saveSessions(next)
    if (!r.ok) {
      setError(r.error || 'Could not clear chat')
      return
    }
    setSessions(next)
    setInput('')
    setError('')
  }, [activeId])

  return { sessions, activeId, active, messages, input, setInput, loading, error, fallbackNote, fallbackReasonText, send, regenerate, newChat, selectSession, renameSession, deleteSession, clearActive, bottomRef, refresh, editLastUser, withNotebook, setWithNotebook }
}
