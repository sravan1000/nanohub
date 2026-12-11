import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatSession } from '../../domain/entities/Chat'
import type { ChatLoadMeta } from '../../domain/ports/IChatRepository'
import { fallbackNoMatchReason, fallbackReason } from '../../domain/entities/fallbackReason'
import { getContainer } from '../container'

export function useChat() {
  // ENG-032 — single parse on mount: load once and derive activeId from the
  // same array instead of two independent loadSessions() initializers.
  const [initialSessions] = useState<ChatSession[]>(() => {
    try { return getContainer().chatService.loadSessions() } catch { return [] }
  })
  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions)
  const [activeId, setActiveId] = useState<string | null>(() => initialSessions[0]?.id ?? null)
  // PROD-030 — ephemeral draft: New chat only clears to an unsaved draft
  // (activeId null + isDraft true) without persisting an empty session;
  // the first send creates its chat on demand (see send below).
  const [isDraft, setIsDraft] = useState(false)
  // PROD-030 — session token: mirror the latest active/isDraft so a send
  // completing after the user switched to another chat (or back to a
  // draft) can tell the user left and skip re-targeting activeId.
  const activeIdRef = useRef<string | null>(activeId)
  const isDraftRef = useRef(false)
  useEffect(() => { activeIdRef.current = activeId }, [activeId])
  useEffect(() => { isDraftRef.current = isDraft }, [isDraft])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fallbackNote, setFallbackNote] = useState(false)
  // PROD-031 — whether the fallback answer actually cited a note. The
  // "from your notebook" banner must only appear when this is true.
  const [fallbackUsedNotebook, setFallbackUsedNotebook] = useState(false)
  const [fallbackReasonText, setFallbackReasonText] = useState('')
  const [withNotebook, setWithNotebook] = useState(true)
  // ENG-032 — distinguish quota/corrupt/empty: quota surfaces as inline
  // .alert.error with retry and never fabricates a saved check; corrupt
  // recovery from versioned backup is surfaced as a visible note.
  const [storageError, setStorageError] = useState('')
  const [loadMeta, setLoadMeta] = useState<ChatLoadMeta>(() => {
    try { return getContainer().chatService.getLoadMeta() } catch { return { corrupt: false, recovered: false, hadBackup: false } }
  })
  const [recoveredNote, setRecoveredNote] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // Refresh load diagnostic if a later load recovers from corrupt.
  useEffect(() => {
    try {
      const m = getContainer().chatService.getLoadMeta()
      if (m.recovered && !recoveredNote) {
        setRecoveredNote('Recovered chats from backup — your previous chats were restored after a corrupt save.')
        setLoadMeta(m)
      }
    } catch {
      // noop
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions])

  // No starter session is created — empty means empty until the user chats.
  // PROD-030 — never auto-select while an ephemeral draft is open, or the
  // draft would be yanked back to the newest stored session.
  useEffect(() => {
    if (!isDraft && !activeId && sessions.length > 0) {
      setActiveId(sessions[0]!.id)
    }
  }, [sessions, activeId, isDraft])

  // ENG-030 — single source of truth for the current thread. If activeId
  // points at a deleted/unknown session, heal it once to the newest stored
  // session (or null) instead of silently rendering sessions[0] messages
  // while sends still target the stale id.
  useEffect(() => {
    if (isDraft || !activeId || sessions.length === 0) return
    if (!sessions.some((s) => s.id === activeId)) {
      setActiveId(sessions[0]!.id)
      activeIdRef.current = sessions[0]!.id
    }
  }, [sessions, activeId, isDraft])

  // Pure derivation: active is exactly the activeId session (or null), so
  // a stale id shows empty until the heal above lands — never a wrong thread.
  const active = activeId ? sessions.find((s) => s.id === activeId) ?? null : null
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
    setLoadMeta(chatService.getLoadMeta())
  }, [])

  // PROD-030 — New chat is an ephemeral draft only: clear to an unsaved
  // composer without persisting an empty session. The persisted session is
  // created by the first send (see below), honoring "no starter session".
  const newChat = useCallback(() => {
    setError('')
    setStorageError('')
    setIsDraft(true)
    isDraftRef.current = true
    setActiveId(null)
    activeIdRef.current = null
    setInput('')
  }, [])

  const selectSession = useCallback((id: string) => {
    setIsDraft(false)
    isDraftRef.current = false
    setActiveId(id)
    activeIdRef.current = id
    setInput('')
  }, [])

  const renameSession = useCallback((id: string, title: string) => {
    const name = title.trim()
    if (!name) return
    const { chatService } = getContainer()
    const r = chatService.renameSession(id, name)
    if (!r.ok) {
      if (r.kind === 'quota') {
        setStorageError(r.error || 'Storage quota exceeded — title change is kept in memory, tap Retry when storage is free')
      } else {
        setError(r.error || 'Could not rename')
      }
      return
    }
    // Single write already persisted; update in-memory title without reload.
    setSessions((prev) => prev.map((s) => (s.id === id ? { ...s, title: name, updatedAt: new Date().toISOString() } : s)))
  }, [])

  // FEAT-029 — pin/unpin one bubble into the key-points rail (persisted via
  // the service; quota keeps the pin visible with retry, like rename).
  const togglePinned = useCallback((messageId: string) => {
    if (!activeId) return
    try {
      const { chatService } = getContainer()
      const r = chatService.togglePinned(activeId, messageId)
      setSessions((prev) => prev.map((s) => (s.id === r.session.id ? r.session : s)))
      if (r.quotaError) setStorageError(r.quotaError)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [activeId])

  // A11Y-031 — confirmation lives in presentation (inline dialog with
  // Escape + focus return), never a blocking native here.
  const deleteSession = useCallback((id: string) => {
    const { chatService } = getContainer()
    const r = chatService.deleteSession(id)
    if (!r.ok) {
      if (r.kind === 'quota') {
        setStorageError(r.error || 'Storage quota exceeded — delete is kept in memory, tap Retry when storage is free')
      } else {
        setError(r.error || 'Could not delete')
      }
      return
    }
    setSessions((prev) => {
      const next = prev.filter((s) => s.id !== id)
      // activeId dependency handled below via functional check on prev
      // PROD-030 — keep the session token in sync so a send racing this
      // delete sees the user has already left; a draft survives deletion
      // of any stored session.
      if (activeId === id) {
        const fallback = next[0]?.id ?? null
        setActiveId(fallback)
        activeIdRef.current = fallback
        setIsDraft(false)
        isDraftRef.current = false
      }
      return next
    })
  }, [activeId])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || loading) return
    setError('')
    setStorageError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      // First message creates its chat on demand — no blank starters.
      // Funnel through one write: create once, then send uses the same session
      // without extra loadSessions() calls.
      let targetId = activeId
      if (!targetId) {
        // PROD-030 — first send from a draft (or from empty) creates the
        // session; New chat itself persists nothing.
        const created = chatService.createSession('New chat')
        setSessions((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]))
        setActiveId(created.id)
        activeIdRef.current = created.id
        setIsDraft(false)
        isDraftRef.current = false
        targetId = created.id
      }
      // PROD-030 — session token: capture the session we are sending to.
      // After the await, a late completion only re-targets activeId if the
      // user is still on that session; if they switched mid-send (or
      // opened a fresh draft), they stay where they left.
      const sendingTo = targetId
      const result = await chatService.sendInSession(targetId, text, notebook, { ignoreNotebook: !withNotebook })
      // Use the returned session directly (single write path) instead of reloading.
      // The session merge always lands (data belongs to that thread), but
      // composer/fallback UI below is gated on still being on sendingTo —
      // a mid-send switch must not wipe the new thread's draft or banner.
      setSessions((prev) => {
        const exists = prev.some((s) => s.id === result.session.id)
        if (exists) return prev.map((s) => (s.id === result.session.id ? result.session : s))
        return [result.session, ...prev]
      })
      const stillThere = activeIdRef.current === sendingTo
      if (stillThere) {
        setActiveId(result.session.id)
        activeIdRef.current = result.session.id
        setIsDraft(false)
        isDraftRef.current = false
      }
      // ENG-032 — quota keeps the reply visible; surface inline with retry.
      if (stillThere) {
        if (result.quotaError) {
          setStorageError(result.quotaError)
          // Do not clear input on quota? Keep input for retry context but clear composer
          // since message was already staged in memory.
          setInput('')
        } else if (result.storage && !result.storage.ok) {
          setStorageError(result.storage.error || 'Could not save chat')
          setInput('')
        } else {
          setInput('')
        }
        setFallbackNote(result.fallback)
        setFallbackUsedNotebook(result.usedNotebook)
        if (result.fallback) {
          if (result.usedNotebook) {
            try {
              const status = await getContainer().nanoService.checkStatus()
              setFallbackReasonText(fallbackReason(status.state))
            } catch {
              setFallbackReasonText(fallbackReason('error'))
            }
          } else {
            setFallbackReasonText(fallbackNoMatchReason())
          }
        } else {
          setFallbackReasonText('')
        }
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      if (/^Quota:/i.test(msg)) {
        setStorageError(msg.replace(/^Quota:\s*/i, 'Storage quota exceeded — your reply is kept in memory, tap Retry when storage is free'))
      } else {
        setError(msg)
      }
    } finally { setLoading(false) }
  }, [input, loading, activeId, withNotebook])

  const editLastUser = useCallback(async (newText: string) => {
    if (!activeId || loading || !newText.trim()) return
    setError('')
    setStorageError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const result = await chatService.editLastUserAndResend(activeId, newText, notebook, { ignoreNotebook: !withNotebook } as any)
      setSessions((prev) => prev.map((s) => (s.id === result.session.id ? result.session : s)))
      if (result.quotaError) setStorageError(result.quotaError)
      setFallbackNote(result.fallback)
      setFallbackUsedNotebook(result.usedNotebook ?? false)
      if (result.fallback) {
        setFallbackReasonText(result.usedNotebook ? fallbackReason('error') : fallbackNoMatchReason())
        if (result.usedNotebook) {
          try {
            const status = await getContainer().nanoService.checkStatus()
            setFallbackReasonText(fallbackReason(status.state))
          } catch {
            setFallbackReasonText(fallbackReason('error'))
          }
        }
      }
    } catch (e: unknown) {
      try {
        const { chatService: cs2, journalRepo: jr2 } = getContainer()
        const nb2 = jr2.loadEntries()
        const r = await (cs2 as any).editLastUserAndResend(activeId, newText, nb2)
        setSessions((prev) => prev.map((s) => (s.id === r.session.id ? r.session : s)))
        if (r.quotaError) setStorageError(r.quotaError)
        setFallbackNote(r.fallback)
        setFallbackUsedNotebook(r.usedNotebook ?? false)
        if (r.fallback && !(r.usedNotebook ?? false)) setFallbackReasonText(fallbackNoMatchReason())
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
    setStorageError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const result = await chatService.regenerateLast(activeId, notebook)
      setSessions((prev) => prev.map((s) => (s.id === result.session.id ? result.session : s)))
      if (result.quotaError) setStorageError(result.quotaError)
      setFallbackNote(result.fallback)
      setFallbackUsedNotebook(result.usedNotebook)
      if (result.fallback) {
        if (result.usedNotebook) {
          try {
            const status = await getContainer().nanoService.checkStatus()
            setFallbackReasonText(fallbackReason(status.state))
          } catch {
            setFallbackReasonText(fallbackReason('error'))
          }
        } else {
          setFallbackReasonText(fallbackNoMatchReason())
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
      if (r.kind === 'quota') {
        setStorageError(r.error || 'Storage quota exceeded — clear is kept in memory, tap Retry when storage is free')
      } else {
        setError(r.error || 'Could not clear chat')
      }
      // Still surface the cleared state in memory so the user sees the effect.
      setSessions(next)
      return
    }
    setSessions(next)
    setInput('')
    setError('')
    setStorageError('')
  }, [activeId])

  // ENG-032 — retry a quota-failed save with the in-memory sessions.
  const retrySave = useCallback(() => {
    if (!storageError) return
    try {
      const { chatRepo } = getContainer()
      const r = chatRepo.saveSessions(sessions)
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — still full, free space and retry')
        else setError(r.error || 'Could not save chats')
      } else {
        setStorageError('')
        setError('')
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [storageError, sessions])

  const dismissStorageError = useCallback(() => {
    setStorageError('')
  }, [])

  const dismissRecoveredNote = useCallback(() => {
    setRecoveredNote('')
  }, [])

  const dismissError = useCallback(() => {
    setError('')
  }, [])

  return { sessions, activeId, isDraft, active, messages, input, setInput, loading, error, fallbackNote, fallbackUsedNotebook, fallbackReasonText, send, regenerate, newChat, selectSession, renameSession, togglePinned, deleteSession, clearActive, bottomRef, refresh, editLastUser, withNotebook, setWithNotebook, storageError, retrySave, dismissStorageError, loadMeta, recoveredNote, dismissRecoveredNote, dismissError }
}
