import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage, ChatSession } from '../../domain/entities/Chat'
import type { ChatLoadMeta } from '../../domain/ports/IChatRepository'
import { fallbackNoMatchReason, fallbackReason, userFacingError } from '../../domain/entities/fallbackReason'
import { GenerationGuard } from './generationGuard'
import { UNDO_WINDOW_MS } from '../../domain/entities/undoWindow'
import { getContainer } from '../container'
import { useStorageSync } from './useStorageSync'

// TEST-033 — stable empty array so the memoized message list isn't defeated
// by a fresh `[]` on every draft render.
const NO_MESSAGES: ChatMessage[] = []

// FEAT-035 — the thread's scroll container: first ancestor of the bottom
// marker that actually scrolls (never the window/body).
function findThreadScroller(el: HTMLElement): HTMLElement | null {
  let scroller: HTMLElement | null = el.parentElement
  while (scroller && scroller !== document.body && scroller.scrollHeight <= scroller.clientHeight) scroller = scroller.parentElement
  return scroller && scroller !== document.body ? scroller : null
}

function isNearBottom(scroller: HTMLElement): boolean {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 400
}

export function useChat() {
  // ENG-032 — single parse on mount: load once and derive activeId from the
  // same array instead of two independent loadSessions() initializers.
  const [initialSessions] = useState<ChatSession[]>(() => {
    try { return getContainer().chatService.loadSessions() } catch { return [] }
  })
  const [sessions, setSessions] = useState<ChatSession[]>(initialSessions)
  // CRIT-039 — restore the thread you left open (place-keeping); a stored
  // id that no longer exists falls back to the newest session.
  const [activeId, setActiveId] = useState<string | null>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().chatActiveId
      if (saved && initialSessions.some((s) => s.id === saved)) return saved
    } catch { /* fall through to newest */ }
    return initialSessions[0]?.id ?? null
  })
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
  // CRIT-039 — the half-typed composer draft persists like the notebook /
  // summary drafts, so an app switch or reload never eats a message.
  const [input, setInputState] = useState<string>(() => {
    try { return getContainer().uiStatePrefs.loadUiState().chatDraft ?? '' } catch { return '' }
  })
  // CRIT-039 — persist place (thread + draft) as it changes.
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ chatActiveId: activeId ?? '' }) } catch { /* place-keeping is best-effort */ }
  }, [activeId])
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ chatDraft: input }) } catch { /* place-keeping is best-effort */ }
  }, [input])
  // UX-031 — per-session composer drafts (in-memory; the restored thread's
  // draft also survives reload via the chatDraft slot above). Switching
  // chats stashes the outgoing draft and restores the incoming one
  // instead of discarding both; sending clears only its own entry.
  const inputRef = useRef(input)
  useEffect(() => { inputRef.current = input }, [input])
  const draftsRef = useRef<Record<string, string>>({})
  const draftKey = useCallback(() => (isDraftRef.current || !activeIdRef.current ? '__new__' : activeIdRef.current), [])
  const setInput = useCallback((v: string) => {
    inputRef.current = v
    setInputState(v)
    const key = draftKey()
    if (v === '') delete draftsRef.current[key]
    else draftsRef.current[key] = v
  }, [draftKey])
  const stashAndRestoreDraft = useCallback((nextKey: string) => {
    const fromKey = draftKey()
    const current = inputRef.current ?? ''
    if (current) draftsRef.current[fromKey] = current
    else delete draftsRef.current[fromKey]
    const restored = draftsRef.current[nextKey] ?? ''
    inputRef.current = restored
    setInputState(restored)
  }, [draftKey])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fallbackNote, setFallbackNote] = useState(false)
  // PROD-031 — whether the fallback answer actually cited a note. The
  // "from your notebook" banner must only appear when this is true.
  const [fallbackUsedNotebook, setFallbackUsedNotebook] = useState(false)
  const [fallbackReasonText, setFallbackReasonText] = useState('')
  // CRIT-034 — latest reply's context scope line ("10 of 24 notes in
  // context…"), rendered in the thread; cleared on thread switch.
  const [contextScope, setContextScope] = useState('')
  // CRIT-040 — persists via chatPrefs like density (privacy-relevant).
  const [withNotebook, setWithNotebookState] = useState(() => { try { return getContainer().chatPrefs.loadWithNotebook() } catch { return true } })
  const setWithNotebook = useCallback((on: boolean) => {
    setWithNotebookState(on)
    try { getContainer().chatPrefs.saveWithNotebook(on) } catch { /* best-effort */ }
  }, [])
  // ENG-032 — distinguish quota/corrupt/empty: quota surfaces as inline
  // .alert.error with retry and never fabricates a saved check; corrupt
  // recovery from versioned backup is surfaced as a visible note.
  const [storageError, setStorageError] = useState('')
  const [loadMeta, setLoadMeta] = useState<ChatLoadMeta>(() => {
    try { return getContainer().chatService.getLoadMeta() } catch { return { corrupt: false, recovered: false, hadBackup: false } }
  })
  const [recoveredNote, setRecoveredNote] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)
  // FEAT-032 — generation token so Stop can ignore a late Nano result.
  // TEST-034: the guard is a pure unit so the stop race is pinned in bun test.
  const guardRef = useRef(new GenerationGuard())
  const [queued, setQueued] = useState(() => { try { return getContainer().chatQueue.loadQueue() } catch { return [] } })
  const [queueNote, setQueueNote] = useState('')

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
  const messages = active?.messages ?? NO_MESSAGES

  // Only yank the thread viewport when the user is already near the
  // bottom — scrolling up to read history must not be overridden by
  // every incoming message. Scroll the messages container itself, never
  // the window: scrollIntoView also scrolls the page, which slid the
  // whole thread panel up under the sticky app bar on mount.
  // FEAT-035 — count arrivals below the fold while the reader is scrolled
  // up, so the thread can offer a "jump to latest" pill instead of silence.
  const [unseenBelow, setUnseenBelow] = useState(0)
  const prevMsgCountRef = useRef(messages.length)
  const prevActiveForUnseenRef = useRef<string | null>(activeId)

  useEffect(() => {
    const el = bottomRef.current
    if (!el) return
    const scroller = findThreadScroller(el)
    if (!scroller) return
    if (prevActiveForUnseenRef.current !== activeId) {
      prevActiveForUnseenRef.current = activeId
      prevMsgCountRef.current = messages.length
      setUnseenBelow(0)
      return
    }
    const delta = messages.length - prevMsgCountRef.current
    prevMsgCountRef.current = messages.length
    if (isNearBottom(scroller)) {
      if (delta !== 0) setUnseenBelow(0)
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
      scroller.scrollTo({ top: scroller.scrollHeight, behavior })
      return
    }
    if (delta > 0) setUnseenBelow((n) => n + delta)
  }, [messages, loading, activeId])

  // Manual scroll back to the bottom clears the unseen count.
  useEffect(() => {
    const el = bottomRef.current
    if (!el) return
    const scroller = findThreadScroller(el)
    if (!scroller) return
    const onScroll = () => { if (isNearBottom(scroller)) setUnseenBelow(0) }
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => scroller.removeEventListener('scroll', onScroll)
  }, [activeId, messages])

  const jumpToLatest = useCallback(() => {
    const el = bottomRef.current
    if (!el) return
    const scroller = findThreadScroller(el)
    if (!scroller) return
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    scroller.scrollTo({ top: scroller.scrollHeight, behavior })
    setUnseenBelow(0)
  }, [])

  const refresh = useCallback(() => {
    const { chatService } = getContainer()
    setSessions(chatService.loadSessions())
    setLoadMeta(chatService.getLoadMeta())
  }, [])

  // PROD-030 — New chat is an ephemeral draft only: clear to an unsaved
  // composer without persisting an empty session. The persisted session is
  // created by the first send (see below), honoring "no starter session".
  const newChat = useCallback(() => {
    stashAndRestoreDraft('__new__')
    setError('')
    setStorageError('')
    // PROD-034 — fallback banner is session-scoped; a fresh draft must not
    // inherit it. Quota/recovered notes stay global.
    setFallbackNote(false)
    setFallbackUsedNotebook(false)
    setFallbackReasonText('')
    setContextScope('')
    setIsDraft(true)
    isDraftRef.current = true
    setActiveId(null)
    activeIdRef.current = null
  }, [stashAndRestoreDraft])

  const selectSession = useCallback((id: string) => {
    stashAndRestoreDraft(id)
    setIsDraft(false)
    isDraftRef.current = false
    setActiveId(id)
    activeIdRef.current = id
    // PROD-034 — transient chat UI belongs to the thread it happened in;
    // switching threads clears it (quota/recovered notes stay global).
    setError('')
    setFallbackNote(false)
    setFallbackUsedNotebook(false)
    setFallbackReasonText('')
    setContextScope('')
  }, [stashAndRestoreDraft])

  const renameSession = useCallback((id: string, title: string) => {
    const name = title.trim()
    if (!name) return
    const { chatService } = getContainer()
    const r = chatService.renameSession(id, name)
    if (!r.ok) {
      if (r.kind === 'quota') {
        setStorageError(r.error || 'Storage quota exceeded — title change is kept in memory, tap Retry when storage is free')
      } else {
        setError(userFacingError(r.error || 'Could not rename'))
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
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [activeId])

  // A11Y-031 — confirmation lives in presentation (inline dialog with
  // Escape + focus return), never a blocking native here.
  // FEAT-030 — last-deleted snapshot powers the undo-delete toast.
  const [deletedSnapshot, setDeletedSnapshot] = useState<ChatSession | null>(null)

  const duplicateSession = useCallback((id: string) => {
    try {
      const { chatService } = getContainer()
      const r = chatService.duplicateSession(id)
      setSessions((prev) => (prev.some((p) => p.id === r.session.id) ? prev : [r.session, ...prev]))
      if (r.quotaError) setStorageError(r.quotaError)
      setActiveId(r.session.id)
      activeIdRef.current = r.session.id
      setIsDraft(false)
      isDraftRef.current = false
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [])

  const undoDelete = useCallback((): boolean => {
    const snap = deletedSnapshot
    if (!snap) return false
    try {
      const { chatService } = getContainer()
      const r = chatService.saveSessions([snap, ...sessions])
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — restore is kept in memory, tap Retry when storage is free')
        else setError(userFacingError(r.error || 'Could not restore'))
        return false
      }
      setSessions((prev) => (prev.some((p) => p.id === snap.id) ? prev : [snap, ...prev]))
      setDeletedSnapshot(null)
      return true
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
      return false
    }
  }, [deletedSnapshot, sessions])

  const exportAllChats = useCallback(() => {
    try {
      const date = new Date().toISOString().slice(0, 10)
      getContainer().chatShare.downloadText(`chats-${date}.json`, JSON.stringify(sessions, null, 2), 'application/json')
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [sessions])

  const deleteSession = useCallback((id: string) => {
    const { chatService } = getContainer()
    // FEAT-030 — snapshot before the wipe so undo can restore in window.
    const doomed = sessions.find((s) => s.id === id) ?? null
    const r = chatService.deleteSession(id)
    if (!r.ok) {
      if (r.kind === 'quota') {
        setStorageError(r.error || 'Storage quota exceeded — delete is kept in memory, tap Retry when storage is free')
      } else {
        setError(userFacingError(r.error || 'Could not delete'))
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
    if (doomed) setDeletedSnapshot(doomed)
  }, [activeId, sessions])

  const stopGeneration = useCallback(() => {
    // FEAT-032 — invalidate the in-flight send; its late result will be ignored.
    guardRef.current.stop()
    setLoading(false)
    setError('stopped — you can send again when ready')
  }, [])

  const sendText = useCallback(async (text: string, targetOverride?: string): Promise<boolean> => {
    const trimmed = text.trim()
    if (!trimmed || loading) return false
    setError('')
    setStorageError('')
    setQueueNote('')
    setLoading(true)
    const generation = guardRef.current.start()
    try {
      const { chatService, journalRepo, chatQueue, nanoService } = getContainer()
      const notebook = journalRepo.loadEntries()
      // Offline queue: when Nano is unavailable, persist the text so a reopen
      // doesn't lose momentum; replay when available (see retryQueued).
      try {
        const status = await nanoService.checkStatus()
        if (status.state === 'unavailable' || status.state === 'unsupported') {
          const entry = { id: `q-${Date.now().toString(36)}`, text: trimmed, sessionId: (targetOverride ?? activeId) || undefined, createdAt: new Date().toISOString() }
          const next = [...chatQueue.loadQueue(), entry]
          // CRIT-027 — never announce "queued" for a save that didn't land.
          const saved = chatQueue.saveQueue(next)
          setQueued(next)
          setQueueNote(saved.ok
            ? 'queued — will send when Nano is ready'
            : 'couldn’t save this queued message — this device storage may be full. it is kept in this tab only.')
          if (targetOverride === undefined) setInput('')
          setLoading(false)
          return false
        }
      } catch { /* fall through to normal send */ }
      if (!guardRef.current.isCurrent(generation)) return false
      // First message creates its chat on demand — no blank starters.
      // Funnel through one write: create once, then send uses the same session
      // without extra loadSessions() calls.
      let targetId = targetOverride ?? activeId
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
      const result = await chatService.sendInSession(targetId, trimmed, notebook, { ignoreNotebook: !withNotebook })
      // FEAT-032 — stopped while awaiting: drop the late result entirely.
      if (!guardRef.current.isCurrent(generation)) return false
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
        // Replay (targetOverride) must never trash the composer's draft.
        const clearComposer = targetOverride === undefined
        if (result.quotaError) {
          setStorageError(result.quotaError)
          // Do not clear input on quota? Keep input for retry context but clear composer
          // since message was already staged in memory.
          if (clearComposer) setInput('')
        } else if (result.storage && !result.storage.ok) {
          setStorageError(result.storage.error || 'Could not save chat')
          if (clearComposer) setInput('')
        } else {
          if (clearComposer) setInput('')
        }
        setFallbackNote(result.fallback)
      setContextScope(result.contextScope ?? '')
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
      } else if (/service not running|no nano/i.test(msg)) {
        // Offline: queue instead of dropping momentum.
        try {
          const { chatQueue } = getContainer()
          const entry = { id: `q-${Date.now().toString(36)}`, text: trimmed, sessionId: (targetOverride ?? activeId) || undefined, createdAt: new Date().toISOString() }
          const next = [...chatQueue.loadQueue(), entry]
          // CRIT-027 — honest queue outcome (see the checkStatus path above).
          const saved = chatQueue.saveQueue(next)
          setQueued(next)
          setQueueNote(saved.ok
            ? 'queued — will send when Nano is ready'
            : 'couldn’t save this queued message — this device storage may be full. it is kept in this tab only.')
          if (targetOverride === undefined) setInput('')
        } catch { /* ignore */ }
        return false
      } else {
        // ENG-033 — never surface raw adapter/repository jargon.
        setError(userFacingError(msg))
        return false
      }
    } finally { if (guardRef.current.isCurrent(generation)) setLoading(false) }
    return true
  }, [loading, activeId, withNotebook])

  const send = useCallback(async () => {
    await sendText(input.trim())
  }, [sendText, input])

  const retryQueued = useCallback(async () => {
    if (queued.length === 0) return
    const { chatQueue, nanoService } = getContainer()
    try {
      const status = await nanoService.checkStatus()
      if (status.state === 'unavailable' || status.state === 'unsupported') {
        // CRIT-027 — items may be memory-only if their save failed; say so plainly.
        setQueueNote('Nano still not ready — queued items are kept in this tab')
        return
      }
    } catch { /* proceed anyway */ }
    const next = [...queued]
    for (const item of next) {
      // Replay explicit text to its origin session — never stale composer
      // input, never the active session by accident. Remove only on success;
      // a re-queue (still offline) keeps the entry and stops the loop.
      const delivered = await sendText(item.text, item.sessionId)
      if (!delivered) break
      const remaining = chatQueue.loadQueue().filter((q) => q.id !== item.id)
      // CRIT-027 — if the removal can't persist, stop and say so; the
      // in-memory queue is already correct for this tab.
      const savedRemainder = chatQueue.saveQueue(remaining)
      setQueued(remaining)
      if (!savedRemainder.ok) {
        setQueueNote('sent, but couldn’t update the saved queue — this device storage may be full.')
        break
      }
      if (remaining.length === 0) setQueueNote('')
    }
  }, [queued, sendText])

  const clearQueued = useCallback(() => {
    try {
      const { chatQueue } = getContainer()
      chatQueue.clearQueue()
      setQueued([])
      setQueueNote('')
    } catch { /* noop */ }
  }, [])

  const editLastUser = useCallback(async (newText: string) => {
    if (!activeId || loading || !newText.trim()) return
    setError('')
    setStorageError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const result = await chatService.editLastUserAndResend(activeId, newText, notebook, { ignoreNotebook: !withNotebook })
      setSessions((prev) => prev.map((s) => (s.id === result.session.id ? result.session : s)))
      if (result.quotaError) setStorageError(result.quotaError)
      setFallbackNote(result.fallback)
      setContextScope(result.contextScope ?? '')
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
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    } finally { setLoading(false) }
  }, [activeId, loading, withNotebook])

  // Per-message Update: rewrite one bubble in place (no re-prompt).
  const updateMessage = useCallback((messageId: string, content: string) => {
    if (!activeId || !content.trim()) return
    try {
      const { chatService } = getContainer()
      const r = chatService.updateMessage(activeId, messageId, content)
      setSessions((prev) => prev.map((s) => (s.id === r.session.id ? r.session : s)))
      if (r.quotaError) setStorageError(r.quotaError)
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [activeId])

  // Per-message Delete: snapshot (with its index) first so undo can put
  // the bubble back exactly where it was.
  const [deletedMessageSnapshot, setDeletedMessageSnapshot] = useState<{ sessionId: string; index: number; message: ChatSession['messages'][number] } | null>(null)

  const deleteMessage = useCallback((messageId: string) => {
    if (!activeId) return
    const session = sessions.find((s) => s.id === activeId)
    const index = session?.messages.findIndex((m) => m.id === messageId) ?? -1
    if (!session || index === -1) return
    const message = session.messages[index]!
    try {
      const { chatService } = getContainer()
      const r = chatService.deleteMessage(activeId, messageId)
      setSessions((prev) => prev.map((s) => (s.id === r.session.id ? r.session : s)))
      if (r.quotaError) setStorageError(r.quotaError)
      setDeletedMessageSnapshot({ sessionId: activeId, index, message })
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [activeId, sessions])

  const undoDeleteMessage = useCallback((): boolean => {
    const snap = deletedMessageSnapshot
    if (!snap) return false
    try {
      const { chatService } = getContainer()
      const current = chatService.loadSessions()
      const restored = current.map((s) => {
        if (s.id !== snap.sessionId) return s
        const messages = [...s.messages]
        if (messages.some((m) => m.id === snap.message.id)) return s
        messages.splice(Math.min(snap.index, messages.length), 0, snap.message)
        return { ...s, messages, updatedAt: new Date().toISOString() }
      })
      const r = chatService.saveSessions(restored)
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — restore is kept in memory, tap Retry when storage is free')
        else setError(userFacingError(r.error || 'Could not restore message'))
        return false
      }
      setSessions(restored)
      setDeletedMessageSnapshot(null)
      return true
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
      return false
    }
  }, [deletedMessageSnapshot])

  // Edit any user turn and re-ask from there (editLastUser above keeps
  // its last-turn shortcut; both funnel through the service).
  const editUserMessage = useCallback(async (messageId: string, newText: string) => {
    if (!activeId || loading || !newText.trim()) return
    setError('')
    setStorageError('')
    setLoading(true)
    try {
      const { chatService, journalRepo } = getContainer()
      const notebook = journalRepo.loadEntries()
      const result = await chatService.editUserMessage(activeId, messageId, newText, notebook, { ignoreNotebook: !withNotebook })
      setSessions((prev) => prev.map((s) => (s.id === result.session.id ? result.session : s)))
      if (result.quotaError) setStorageError(result.quotaError)
      setFallbackNote(result.fallback)
      setContextScope(result.contextScope ?? '')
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
        } else {
          setFallbackReasonText('')
        }
      }
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    } finally { setLoading(false) }
  }, [activeId, loading, withNotebook])

  // Clear-all chats: snapshot first, wipe through the service, undo
  // restores the snapshot — the same contract as notebook clear-all.
  const [clearedChatsSnapshot, setClearedChatsSnapshot] = useState<ChatSession[] | null>(null)

  const clearAllChats = useCallback((): boolean => {
    if (sessions.length === 0) return false
    const snapshot = sessions
    try {
      const { chatService } = getContainer()
      const r = chatService.clearAll()
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — clear all is kept in memory, tap Retry when storage is free')
        else setError(userFacingError(r.error || 'Could not clear chats'))
        return false
      }
      setSessions([])
      setActiveId(null)
      activeIdRef.current = null
      setIsDraft(false)
      isDraftRef.current = false
      draftsRef.current = {}
      setInput('')
      setClearedChatsSnapshot(snapshot)
      return true
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
      return false
    }
  }, [sessions])

  const undoClearAllChats = useCallback((): boolean => {
    const snap = clearedChatsSnapshot
    if (!snap) return false
    try {
      const { chatService } = getContainer()
      const current = chatService.loadSessions()
      const snapIds = new Set(snap.map((s) => s.id))
      const merged = [...snap, ...current.filter((s) => !snapIds.has(s.id))]
      const r = chatService.saveSessions(merged)
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — restore is kept in memory, tap Retry when storage is free')
        else setError(userFacingError(r.error || 'Could not restore chats'))
        return false
      }
      setSessions(merged)
      setClearedChatsSnapshot(null)
      if (merged[0]) {
        setActiveId(merged[0].id)
        activeIdRef.current = merged[0].id
      }
      return true
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
      return false
    }
  }, [clearedChatsSnapshot])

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
      const result = await chatService.regenerateLast(activeId, notebook, { ignoreNotebook: !withNotebook })
      setSessions((prev) => prev.map((s) => (s.id === result.session.id ? result.session : s)))
      if (result.quotaError) setStorageError(result.quotaError)
      setFallbackNote(result.fallback)
      setContextScope(result.contextScope ?? '')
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
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    } finally { setLoading(false) }
  }, [activeId, loading, sessions, withNotebook])

  // A11Y-031 — confirmation lives in presentation (inline dialog with
  // Escape + focus return), never a blocking native here.
  // ENG-031 — layering: clear goes through ChatService.clearSession, not chatRepo.
  const clearActive = useCallback(() => {
    if (!activeId) return
    const { chatService } = getContainer()
    try {
      const { session: cleared, storage } = chatService.clearSession(activeId)
      // Service already persisted the cleared single session (one saveSessions).
      // Surface it in memory; quota keeps the cleared view with retry.
      setSessions((prev) => prev.map((s) => (s.id === activeId ? cleared : s)))
      if (!storage.ok) {
        if (storage.kind === 'quota') {
          setStorageError(storage.error || 'Storage quota exceeded — clear is kept in memory, tap Retry when storage is free')
        } else {
          setError(storage.error || 'Could not clear chat')
        }
        return
      }
      setInput('')
      setError('')
      setStorageError('')
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
    }
  }, [activeId])

  // ENG-032 — retry a quota-failed save with the in-memory sessions.
  const retrySave = useCallback(() => {
    if (!storageError) return
    try {
      const { chatService } = getContainer()
      const r = chatService.saveSessions(sessions)
      if (!r.ok) {
        if (r.kind === 'quota') setStorageError(r.error || 'Storage quota exceeded — still full, free space and retry')
        else setError(userFacingError(r.error || 'Could not save chats'))
      } else {
        setStorageError('')
        setError('')
      }
    } catch (e: unknown) {
      setError(userFacingError(e instanceof Error ? e.message : String(e)))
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

  // CRIT-042 — undo snapshots expire on the one UNDO_WINDOW_MS clock,
  // the same window the `deleted` toast's Undo button lives for.
  useEffect(() => {
    if (!deletedSnapshot) return
    const t = setTimeout(() => setDeletedSnapshot(null), UNDO_WINDOW_MS)
    return () => clearTimeout(t)
  }, [deletedSnapshot])
  useEffect(() => {
    if (!clearedChatsSnapshot) return
    const t = setTimeout(() => setClearedChatsSnapshot(null), UNDO_WINDOW_MS)
    return () => clearTimeout(t)
  }, [clearedChatsSnapshot])
  useEffect(() => {
    if (!deletedMessageSnapshot) return
    const t = setTimeout(() => setDeletedMessageSnapshot(null), UNDO_WINDOW_MS)
    return () => clearTimeout(t)
  }, [deletedMessageSnapshot])

  // CRIT-047 / CRIT-058 — another tab's writes refresh this tab's list (reads only;
  // the composer draft, active thread, and in-flight send are preserved).
  useStorageSync(() => {
    try { setSessions(getContainer().chatService.loadSessions()) } catch { /* keep current list */ }
  }, !loading)

  return { sessions, activeId, isDraft, active, messages, input, setInput, loading, error, fallbackNote, fallbackUsedNotebook, fallbackReasonText, contextScope, send, stopGeneration, queued, queueNote, retryQueued, clearQueued, regenerate, newChat, selectSession, renameSession, togglePinned, deleteSession, duplicateSession, deletedSnapshot, undoDelete, exportAllChats, clearActive, bottomRef, unseenBelow, jumpToLatest, refresh, editLastUser, editUserMessage, updateMessage, deleteMessage, undoDeleteMessage, clearAllChats, clearedChatsSnapshot, undoClearAllChats, withNotebook, setWithNotebook, storageError, retrySave, dismissStorageError, loadMeta, recoveredNote, dismissRecoveredNote, dismissError }
}
