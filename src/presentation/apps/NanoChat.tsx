// FEAT-027 — slice
// PERF-027 — slice
// A11Y-027 — slice
// TEST-027 — slice
// ENG-027 — slice
// UX-027 — slice
// PROD-027 — slice
// FEAT-026 — slice
// PERF-026 — slice
// A11Y-026 — slice
// TEST-026 — slice
// ENG-026 — slice
// UX-026 — slice
// PROD-026 — slice
// FEAT-025 — slice
// PERF-025 — slice
// A11Y-025 — slice
// TEST-025 — slice
// ENG-025 — slice
// UX-025 — slice
// PROD-025 — slice
// FEAT-024 — slice
// PERF-024 — slice
// A11Y-024 — slice
// TEST-024 — slice
// ENG-024 — slice
// UX-024 — slice
// PROD-024 — slice
// FEAT-023 — slice
// PERF-023 — slice
// A11Y-023 — slice
// TEST-023 — slice
// ENG-023 — slice
// UX-023 — slice
// PROD-023 — slice
// FEAT-022 — slice
// PERF-022 — slice
// A11Y-022 — slice
// TEST-022 — slice
// ENG-022 — slice
// UX-022 — slice
// PROD-022 — slice
// FEAT-021 — slice
// PERF-021 — slice
// A11Y-021 — slice
// TEST-021 — slice
// ENG-021 — slice
// UX-021 — slice
// PROD-021 — slice
// FEAT-020 — slice
// PERF-020 — slice
// A11Y-020 — slice
// TEST-020 — slice
// ENG-020 — slice
// UX-020 — slice
// PROD-020 — slice
// FEAT-019 — slice
// PERF-019 — slice
// A11Y-019 — slice
// TEST-019 — slice
// ENG-019 — slice
// UX-019 — slice
// PROD-019 — slice
// FEAT-018 — slice
// PERF-018 — slice
// A11Y-018 — slice
// TEST-018 — slice
// ENG-018 — slice
// UX-018 — slice
// PROD-018 — slice
// FEAT-017 — slice
// PERF-017 — slice
// A11Y-017 — slice
// TEST-017 — slice
// ENG-017 — slice
// UX-017 — slice
// PROD-017 — slice
// FEAT-016 — slice
// PERF-016 — slice
// A11Y-016 — slice
// TEST-016 — slice
// ENG-016 — slice
// UX-016 — slice
// PROD-016 — slice
// FEAT-015 — slice
// PERF-015 — slice
// A11Y-015 — slice
// TEST-015 — slice
// ENG-015 — slice
// UX-015 — slice
// PROD-015 — slice
// FEAT-014 — slice
// PERF-014 — slice
// A11Y-014 — slice
// TEST-014 — slice
// ENG-014 — slice
// UX-014 — slice
// PROD-014 — slice
// FEAT-013 — slice
// PERF-013 — slice
// A11Y-013 — slice
// TEST-013 — slice
// ENG-013 — slice
// UX-013 — slice
// PROD-013 — slice
// FEAT-012 — slice
// PERF-012 — slice
// A11Y-012 — slice
// TEST-012 — slice
// ENG-012 — slice
// UX-012 — slice
// PROD-012 — slice
// FEAT-010 — scoped slice
// PERF-010 — scoped slice
// A11Y-010 — scoped slice
// TEST-010 — scoped slice
// ENG-010 — scoped slice
// UX-010 — scoped slice
// PROD-010 — scoped slice
import { APPS } from '../../domain/entities/AppConfig'
import { userFacingError } from '../../domain/entities/fallbackReason'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import CreateButton from '../components/CreateButton'
import { useToast, crudToastText } from '../components/Toast'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type SortSpec } from '../../domain/services/dateRange'
import { CONTEXT_MESSAGE_WINDOW } from '../../domain/services/ChatService'
import { DateSeg, SortTh, type DateChip } from '../components/ListTools'
import { useChat } from '../../application/hooks/useChat'
import { allUrlsInText } from '../../domain/entities/JournalEntry'
import { getContainer } from '../../application/container'

// FEAT-031 — clickable link chips: Notebook harvests every URL; chat
// bubbles stay plain text so Nano citations were copy-paste only.
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '') || url
  } catch {
    return url
  }
}
function AssistantLinks({ content }: { content: string }) {
  const urls = allUrlsInText(content)
  if (!urls.length) return null
  return (
    <div className="chat-links" aria-label="links in this answer">
      {urls.slice(0, 6).map((u) => (
        <a key={u} href={u} target="_blank" rel="noreferrer" className="link tiny" title={u}>
          {hostOf(u)}
        </a>
      ))}
      {urls.length > 6 && <span className="tiny muted">+{urls.length - 6} more</span>}
    </div>
  )
}
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material'
import { ArrowUp, Bookmark, BookmarkCheck, ChartColumn, Check, Copy, House, MessageSquare, MessagesSquare, Mic, Pencil, RotateCcw, Square, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

type Tab = 'home' | 'chat' | 'chats' | 'stats'

const CHAT_TABS: Tab[] = ['home', 'chat', 'chats', 'stats']

const ChatMessagesList = memo(function ChatMessagesList({
  messages, loading, reduced, copiedId, savedNoteId, savingNoteId, lastId, notebookEmpty, onCopy, onSave, onRegen, onTogglePin, onStarter, onEdit, onDelete,
}: {
  messages: ReturnType<typeof useChat>['messages']
  notebookEmpty: boolean
  loading: boolean
  reduced: boolean
  copiedId: string | null
  savedNoteId: string | null
  savingNoteId: string | null
  lastId: string | undefined
  onCopy: (id: string, text: string) => void
  onSave: (id: string, text: string) => void
  onRegen: () => void
  onTogglePin: (id: string) => void
  onStarter: (prompt: string) => void
  onEdit: (id: string, role: 'user' | 'assistant', content: string, trigger: HTMLButtonElement) => void
  onDelete: (id: string) => void
}) {
  // CRIT-037 — bound mounted bubbles like notebook lists: show the latest
  // 60, reveal older ones upward. Parent keys this list by session id.
  const [visibleCount, setVisibleCount] = useState(60)
  const hiddenCount = Math.max(0, messages.length - visibleCount)
  const shownMessages = hiddenCount > 0 ? messages.slice(-visibleCount) : messages
  return (
    <>
      {messages.length === 0 ? (
        <div className="chat-empty">
          <div className="chat-empty-icon"><MessageSquare size={26} aria-hidden="true" /></div>
          <h1>how can I help?</h1>
          {notebookEmpty ? (
            <>
              <p>your notebook is empty for now — save a link or a thought in NoteBook, then ask here and it will remember.</p>
              <div className="gpt-starters">
                <button className="gpt-starter" onClick={() => onStarter('Remember this: ')}>
                  <strong>Save your first note</strong><span>paste a link or a thought</span>
                </button>
                <button className="gpt-starter" onClick={() => onStarter('What can you do?')}>
                  <strong>Ask anything</strong><span>answers grow as you save</span>
                </button>
                <button className="gpt-starter" onClick={() => onStarter('Help me plan tomorrow')}>
                  <strong>Plan</strong><span>help me plan tomorrow</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <p>Ask anything — answers draw on your notebook (links + notes), right here on this device.</p>
              <div className="gpt-starters">
                <button className="gpt-starter" onClick={() => onStarter('What links did I save about Nano?')}>
                  <strong>Notebook</strong><span>what links did I save?</span>
                </button>
                <button className="gpt-starter" onClick={() => onStarter('Summarize what I saved today')}>
                  <strong>Summarize</strong><span>what I saved today</span>
                </button>
                <button className="gpt-starter" onClick={() => onStarter('Help me plan tomorrow')}>
                  <strong>Plan</strong><span>help me plan tomorrow</span>
                </button>
              </div>
            </>
          )}
        </div>
      ) : (
        <>
        {hiddenCount > 0 && (
          <div style={{ textAlign: 'center', marginBottom: 8 }}>
            <Button variant="text" size="small" onClick={() => setVisibleCount((n) => n + 100)}>show {hiddenCount} earlier messages</Button>
          </div>
        )}
        {shownMessages.map((m) => (
          <motion.div
            key={m.id}
            className={`chat-row ${m.role}`}
            initial={reduced ? false : { opacity: 1, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            aria-live={m.id === lastId ? 'polite' : undefined}
            aria-atomic={m.id === lastId ? true : undefined}
          >
            <div className={`chat-bubble ${m.role}`}>
              <div className="chat-bubble-label">{m.role === 'user' ? 'You' : 'Nano Chat'}</div>
              <p>{m.content}</p>
              {m.role === 'assistant' && <AssistantLinks content={m.content} />}
              <div className="chat-bubble-time muted tiny">
                {(() => {
    const d = new Date(m.createdAt)
    const today = new Date().toDateString() === d.toDateString()
    // A11Y-032 — one consistent time format everywhere (locale seconds were
    // inconsistent between today/other days).
    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    return today ? time : d.toLocaleDateString() + ' ' + time
  })()}
                {m.role === 'user' && (
                  <>
                    <Button variant="text" size="small" className="msg-copy" onClick={(e) => onEdit(m.id, m.role, m.content, e.currentTarget)} aria-label="Edit message" title="Edit and resend from here"><Pencil size={13} aria-hidden="true" /></Button>
                    <Button variant="text" size="small" className="msg-copy" onClick={() => onDelete(m.id)} aria-label="Delete message" title="Delete message"><Trash2 size={13} aria-hidden="true" /></Button>
                  </>
                )}
                {m.role === 'assistant' && (
                  <>
                    <Button variant="text" size="small" className="msg-copy" onClick={() => onCopy(m.id, m.content)} aria-label="Copy message">
                      {copiedId === m.id ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    </Button>
                    <Button variant="text" size="small" className="msg-copy" onClick={() => onSave(m.id, m.content)} disabled={savingNoteId === m.id} aria-label="Save as note" title="Save as note">
                      {savedNoteId === m.id ? <Check size={13} aria-hidden="true" /> : <BookmarkCheck size={13} aria-hidden="true" />}
                    </Button>
                    <Button variant="text" size="small" className="msg-copy" onClick={() => onTogglePin(m.id)} aria-label={m.pinned ? 'Unpin message' : 'Pin to key points'} aria-pressed={Boolean(m.pinned)} title={m.pinned ? 'Remove from key points' : 'Keep in key points'} style={{ color: m.pinned ? 'var(--accent)' : undefined }}>
                      <Bookmark size={13} aria-hidden="true" fill={m.pinned ? 'currentColor' : 'none'} />
                    </Button>
                    <Button variant="text" size="small" className="msg-copy" onClick={(e) => onEdit(m.id, m.role, m.content, e.currentTarget)} aria-label="Edit message" title="Edit this answer"><Pencil size={13} aria-hidden="true" /></Button>
                    <Button variant="text" size="small" className="msg-copy" onClick={() => onDelete(m.id)} aria-label="Delete message" title="Delete message"><Trash2 size={13} aria-hidden="true" /></Button>
                    {m.id === lastId && (
                      <Button variant="text" size="small" className="msg-copy" onClick={onRegen} aria-label="Regenerate answer" title="Regenerate answer" disabled={loading}>
                        <RotateCcw size={13} aria-hidden="true" />
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        ))}
        </>
      )}
      {loading && (
        <div className="chat-row assistant">
          <div className="chat-bubble assistant">
            <div className="chat-bubble-label">Nano Chat</div>
            {/* A11Y-035 — pending announcement (arrival is announced by the
                last row's atomic live region; this does not double-announce).
                Removed on completion by the conditional render. */}
            <p className="typing" role="status" aria-live="polite" aria-label="thinking, reply coming">Thinking on-device<span className="typing-dots" aria-hidden="true"><span /><span /><span /></span></p>
          </div>
        </div>
      )}
    </>
  )
})

export default function NanoChat({ onBack }: Props) {
  const c = useChat()
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'chat')!
  // CRIT-039 — reopen on the tab you left (validated against this app's ids).
  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().chatTab
      return saved && (CHAT_TABS as string[]).includes(saved) ? (saved as Tab) : 'home'
    } catch {
      return 'home'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ chatTab: tab }) } catch { /* place-keeping is best-effort */ }
  }, [tab])
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null)
  // PROD-035 — in-flight save guards: a double-click must not create two notes.
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null)
  const savingNoteRef = useRef<Set<string>>(new Set())
  const [savingChat, setSavingChat] = useState(false)
  const [saveNoteError, setSaveNoteError] = useState('')
  const [showChatReason, setShowChatReason] = useState(false)
  // FEAT-029 — expanded key-point line (full text vs 140-char preview).
  const [expandedPinId, setExpandedPinId] = useState<string | null>(null)
  const [density, setDensity] = useState<'full' | 'compact'>(() => {
    try { return getContainer().chatPrefs.loadDensity() } catch { return 'full' }
  })
  const [chatQuery, setChatQuery] = useState('')
  // Back-office list controls for the chats library: sort + date range.
  const [chatSort, setChatSort] = useState<SortSpec>({ key: 'date', dir: 'desc' })
  const [chatDateChip, setChatDateChip] = useState<DateChip>('all')
  const [chatDateFrom, setChatDateFrom] = useState('')
  const [chatDateTo, setChatDateTo] = useState('')
  const applyChatDatePreset = (preset: 'all' | 'today' | 'yesterday' | 'last7') => {
    const range = dateRangePreset(preset)
    setChatDateFrom(range.from ?? '')
    setChatDateTo(range.to ?? '')
    setChatDateChip(preset)
  }
  const chatDateActive = Boolean(chatDateFrom || chatDateTo)
  const [savedFlash, setSavedFlash] = useState<string | null>(null)
  // A11Y-031 — inline replacements for prompt/confirm/alert (keyboard-first,
  // Escape + focus return, AppHelp dialog pattern).
  const [voiceError, setVoiceError] = useState('')
  const [voiceOn, setVoiceOn] = useState(false)
  // UX-030 — voice toggles instead of firing once: tap again to stop,
  // and dictated text APPENDS to whatever was typed (base captured at
  // start) instead of wholesale replacing the draft. The recognizer's
  // own end (silence) resets the state via onEnd.
  const toggleVoice = () => {
    const speech = getContainer().speechInput
    if (voiceOn) {
      speech.stopListening()
      setVoiceOn(false)
      return
    }
    if (!speech.isSupported()) { setVoiceError('mic isn’t supported here — try a browser with a mic'); return }
    setVoiceError('')
    const base = c.input
    let appended = ''
    setVoiceOn(true)
    speech.startListening((t) => {
      appended = appended ? `${appended} ${t}` : t
      c.setInput(base ? `${base} ${appended}` : appended)
    }, () => setVoiceOn(false))
  }
  // Any-message edit (CRUD parity): editingMsg targets one bubble — user
  // turns resend from there, assistant answers save in place.
  const [editingMsg, setEditingMsg] = useState<{ id: string; role: 'user' | 'assistant' } | null>(null)
  const [editMsgDraft, setEditMsgDraft] = useState('')
  const [confirmState, setConfirmState] = useState<{ kind: 'delete'; id: string; title: string } | { kind: 'clear' } | { kind: 'clearAll' } | null>(null)

  const toggleDensity = () => {
    setDensity((d) => {
      const next = d === 'compact' ? 'full' : 'compact'
      try { getContainer().chatPrefs.saveDensity(next) } catch { /* noop */ }
      return next
    })
  }

  // Cross-app handoff: Summary can send a saved note here to improve it.
  // Mount-only reads miss handoffs that arrive while chat is already open
  // (e.g. from another tab), so also listen for `storage` events.
  useEffect(() => {
    const applyHandoff = (text: string) => {
      c.setInput(text)
      setTab('chat')
    }
    try {
      const initial = getContainer().chatPrefs.consumeHandoff()
      if (initial) applyHandoff(initial)
    } catch { /* no handoff — normal mount */ }
    let unsub: () => void = () => {}
    try {
      unsub = getContainer().chatPrefs.onHandoff(applyHandoff)
    } catch { /* storage events unavailable */ }
    return () => unsub()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Focus the composer without scrolling the thread panel under the
  // sticky app bar (MUI autoFocus scrolls; preventScroll keeps place).
  const composerInputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    if (tab === 'chat' && window.innerWidth > 860) composerInputRef.current?.focus({ preventScroll: true })
  }, [tab])

  const canSend = c.input.trim() && !c.loading
  const sortedSessions = useMemo(() => [...c.sessions], [c.sessions])
  // A11Y-033 — one filtered list drives both the rows and the announced count.
  const visibleChats = useMemo(() => {
    let list = sortedSessions
    if (chatQuery.trim()) {
      const q = chatQuery.trim().toLowerCase()
      list = list.filter((s) => s.title.toLowerCase().includes(q) || s.messages.some((m) => m.content.toLowerCase().includes(q)))
    }
    if (chatDateFrom || chatDateTo) {
      list = list.filter((s) => withinDateRange(s.updatedAt, { from: chatDateFrom, to: chatDateTo }))
    }
    return sortItems(list, chatSort, (s) => s.updatedAt, (s) => s.title, (s) => s.messages.length)
  }, [sortedSessions, chatQuery, chatSort, chatDateFrom, chatDateTo])
  // CRIT-037 — bound mounted chat rows (reveal 100 at a time, notebook parity).
  const [chatReveal, setChatReveal] = useState(100)
  useEffect(() => { setChatReveal(100) }, [chatQuery, chatDateFrom, chatDateTo])
  const shownChats = visibleChats.slice(0, chatReveal)
  const pinned = useMemo(() => c.messages.filter((m) => m.pinned), [c.messages])
  // PERF-029 — totals rescan every session; memoize so typing (input state)
  // doesn't rescan on each keystroke.
  const totalMessages = useMemo(() => c.sessions.reduce((n, s) => n + s.messages.length, 0), [c.sessions])
  const longest = useMemo(() => c.sessions.reduce((m, s) => Math.max(m, s.messages.length), 0), [c.sessions])

  const handleNewChat = () => {
    c.newChat()
    setTab('chat')
    notify('info', 'new chat started — type your first message and it saves automatically')
  }

  // A persisted session appearing (first send creates it; duplicate too)
  // announces itself as created. Undo-restores set the suppress flag first
  // so they read as "restored", never double-announced as created.
  const suppressCreatedRef = useRef(false)
  const prevChatRef = useRef<{ isDraft: boolean | null; activeId: string | null }>({ isDraft: null, activeId: null })
  useEffect(() => {
    const prev = prevChatRef.current
    // A restore sets suppress before its state lands — consume it on the
    // first run after the restore so it can never leak into (and swallow)
    // a later genuine creation's toast.
    if (suppressCreatedRef.current) {
      suppressCreatedRef.current = false
      prevChatRef.current = { isDraft: c.isDraft, activeId: c.activeId }
      return
    }
    if (prev.isDraft !== null && !c.isDraft && c.activeId && (prev.isDraft || prev.activeId !== c.activeId)) {
      const s = c.sessions.find((x) => x.id === c.activeId)
      notify('created', crudToastText('created', 'chat', s?.title))
    }
    prevChatRef.current = { isDraft: c.isDraft, activeId: c.activeId }
  }, [c.isDraft, c.activeId, c.sessions, notify])

  const undoDeleteWithToast = () => {
    const snap = c.deletedSnapshot
    suppressCreatedRef.current = true
    const ok = c.undoDelete()
    if (!ok) { suppressCreatedRef.current = false; return }
    if (snap) notify('restored', crudToastText('restored', 'chat', snap.title))
  }
  const undoClearAllWithToast = () => {
    const n = c.clearedChatsSnapshot?.length ?? 0
    suppressCreatedRef.current = true
    const ok = c.undoClearAllChats()
    if (!ok) { suppressCreatedRef.current = false; return }
    if (n > 0) notify('restored', crudToastText('restored', `${n} chat${n === 1 ? '' : 's'}`))
  }
  const undoDeleteMessageWithToast = () => {
    if (c.undoDeleteMessage()) notify('restored', 'message restored')
  }
  // Toast Undo actions fire after their render — always invoke the latest
  // handlers (they read post-delete snapshots), never a stale closure.
  const undoActionsRef = useRef({ deleteChat: undoDeleteWithToast, clearAllChats: undoClearAllWithToast, deleteMessage: undoDeleteMessageWithToast })
  useEffect(() => {
    undoActionsRef.current = { deleteChat: undoDeleteWithToast, clearAllChats: undoClearAllWithToast, deleteMessage: undoDeleteMessageWithToast }
  })

  const renameWithToast = (id: string, name: string) => {
    const trimmed = name.trim()
    c.renameSession(id, trimmed)
    setRenamingId(null)
    if (trimmed) notify('updated', `chat renamed — “${trimmed.slice(0, 40)}”`)
  }

  // Hook write failures also get a toast (the inline alert keeps Retry).
  const chatErrorToastRef = useRef('')
  useEffect(() => {
    if (c.error && c.error !== chatErrorToastRef.current) {
      chatErrorToastRef.current = c.error
      notify('error', c.error)
    } else if (!c.error) chatErrorToastRef.current = ''
  }, [c.error, notify])
  const chatStorageToastRef = useRef('')
  useEffect(() => {
    if (c.storageError && c.storageError !== chatStorageToastRef.current) {
      chatStorageToastRef.current = c.storageError
      notify('error', c.storageError)
    } else if (!c.storageError) chatStorageToastRef.current = ''
  }, [c.storageError, notify])

  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // A11Y-031 — focus-return targets for the inline edit + confirm dialog.
  const editTriggerRef = useRef<HTMLButtonElement | null>(null)
  const editBoxRef = useRef<HTMLTextAreaElement | null>(null)
  const confirmTriggerRef = useRef<HTMLElement | null>(null)
  const confirmCancelRef = useRef<HTMLButtonElement | null>(null)

  // A11Y-031 — dialog chrome mirrors AppHelp: Escape closes, body scroll
  // locks while open, focus moves in on open and back to the trigger on close.
  useEffect(() => {
    if (!confirmState) return
    confirmCancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmState(null)
        confirmTriggerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [confirmState])

  // A11Y-031 — inline edit focus: into the box on open, back to the
  // trigger on cancel/save. The trigger button unmounts while editing (it's
  // swapped for the textarea), so editTriggerRef.current is null for the
  // whole time Escape/save/cancel could fire — focusing it must happen here,
  // after editingMsg flips back to null and the trigger has remounted,
  // not inline inside the handler that flips it.
  const wasEditingMsgRef = useRef(false)
  useEffect(() => {
    if (editingMsg) {
      wasEditingMsgRef.current = true
      editBoxRef.current?.focus()
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setEditingMsg(null)
      }
      document.addEventListener('keydown', onKey)
      return () => document.removeEventListener('keydown', onKey)
    }
    if (wasEditingMsgRef.current) {
      wasEditingMsgRef.current = false
      editTriggerRef.current?.focus()
    }
  }, [editingMsg])
  // PERF-029 — stable list callbacks so memo(ChatMessagesList) survives
  // composer keystrokes (input lives above and re-renders this parent).
  const copyMessage = useCallback(async (id: string, text: string) => {
    const ok = await getContainer().clipboard.writeText(text)
    if (!ok) return
    setCopiedId(id)
    notify('info', 'copied to clipboard')
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopiedId(null), 1500)
  }, [notify])

  // Keep good answers: save one straight into the notebook (auto-title).
  // createEntry never throws on storage failure — it returns `ok: false` — so that
  // must be checked explicitly, or a failed save would still flash a "saved" check.
  const saveAsNote = useCallback(async (id: string, text: string) => {
    if (savingNoteRef.current.has(id)) return
    savingNoteRef.current.add(id)
    setSavingNoteId(id)
    try {
      const { journalService } = getContainer()
      const { ok, error } = await journalService.createEntry({ content: text, summary: '' })
      if (!ok) {
        setSaveNoteError(error ? `Couldn't save note: ${userFacingError(error)}` : "Couldn't save note")
        notify('error', error ? `Couldn't save note: ${userFacingError(error)}` : "Couldn't save note")
        return
      }
      setSaveNoteError('')
      try { setNotebookCount(getContainer().journalRepo.loadEntries().length) } catch { /* count stays stale-safe */ }
      setSavedNoteId(id)
      notify('created', crudToastText('created', 'note', text.split('\n')[0]?.slice(0, 40)), { actionLabel: 'open notebook', onAction: () => { location.hash = '#/notebook' } })
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => setSavedNoteId(null), 2500)
    } catch (e) {
      const msg = `Couldn't save note: ${userFacingError(e instanceof Error ? e.message : String(e))}`
      setSaveNoteError(msg)
      notify('error', msg)
    } finally {
      savingNoteRef.current.delete(id)
      setSavingNoteId((cur) => (cur === id ? null : cur))
    }
  }, [notify])
  const handleEditMessage = useCallback((id: string, role: 'user' | 'assistant', content: string, trigger: HTMLButtonElement) => {
    editTriggerRef.current = trigger
    setEditingMsg({ id, role })
    setEditMsgDraft(content)
  }, [])
  const handleDeleteMessage = useCallback((id: string) => {
    setEditingMsg((cur) => (cur?.id === id ? null : cur))
    c.deleteMessage(id)
    notify('deleted', 'message deleted', {
      actionLabel: 'Undo',
      onAction: () => undoActionsRef.current.deleteMessage(),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.deleteMessage, notify])
  const saveMsgEdit = useCallback(() => {
    if (!editingMsg || !editMsgDraft.trim()) return
    if (editingMsg.role === 'user') void c.editUserMessage(editingMsg.id, editMsgDraft)
    else c.updateMessage(editingMsg.id, editMsgDraft)
    setEditingMsg(null)
    notify('updated', editingMsg.role === 'user' ? 'message updated — resent from here' : 'message updated')
  }, [editingMsg, editMsgDraft, c.editUserMessage, c.updateMessage, notify])
  const handleRegen = useCallback(() => void c.regenerate(), [c.regenerate])
  const handleTogglePin = useCallback((id: string) => {
    const msg = c.messages.find((m) => m.id === id)
    c.togglePinned(id)
    if (msg) notify('updated', msg.pinned ? 'message unpinned' : 'message pinned to key points')
  }, [c.togglePinned, c.messages, notify])
  // PROD-029 — starters draft the prompt and land in chat (retires the dead
  // window starter hook that never had a definition).
  const handleStarter = useCallback((prompt: string) => { c.setInput(prompt); setTab('chat') }, [c, setTab])
  // CRIT-014 — starters must not promise notebook answers on an empty
  // notebook; count once at mount, recount after a successful save-as-note.
  const [notebookCount, setNotebookCount] = useState<number>(() => {
    try { return getContainer().journalRepo.loadEntries().length } catch { return 0 }
  })

  const lastSession = c.sessions[0] ?? null

  return (
    <motion.div
      className="gpt"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <AppTabs
        ariaLabel="chat sections"
        storageId="chat"
        title={appInfo.title}
        createButton={<CreateButton label="New chat" shortLabel="New" onClick={handleNewChat} ariaLabel="Create a new chat" />}
        helpButton={<AppHelp app={appInfo} />}
        onBack={onBack}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'chat', label: 'chat', icon: MessageSquare },
          { id: 'chats', label: `chats (${c.sessions.length})`, icon: MessagesSquare },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" id="chat-panel-home" role="tabpanel" aria-labelledby="chat-tab-home">
          <div className="g-panel bo-panel">
            <div className="bo-pagehead">
              <div>
                <h2>talk to nano, on your device.</h2>
                <p>it reads your notebook, so answers feel personal.</p>
              </div>
            </div>
            {lastSession && lastSession.messages.length > 0 ? (
              <Button variant="outlined" className="g-chip" style={{ width: '100%', justifyContent: 'space-between', display: 'flex' }} onClick={() => { c.selectSession(lastSession.id); setTab('chat') }}>
                <span><strong>continue:</strong> {lastSession.title}</span>
                <span className="muted tiny">{lastSession.messages.length} messages</span>
              </Button>
            ) : (
              <p className="muted small">start a chat from the rail — your first message saves it.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'chat' && (
        <div className="tab-panel" id="chat-panel-chat" role="tabpanel" aria-labelledby="chat-tab-chat">
          <main className="gpt-main">
            <div className="bo-panel-head">
              <strong>{c.active?.title ?? 'new chat'}</strong>
              <span className="muted tiny">{c.messages.length} message{c.messages.length === 1 ? '' : 's'}{savedFlash ? ` · ${savedFlash}` : ''}</span>
              <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small"
                onClick={async () => {
                  if (savingChat || !c.active || c.messages.length === 0) return
                  setSavingChat(true)
                  try {
                  const transcript = c.active.messages.map((m) => `${m.role === 'user' ? 'You' : 'Nano'}: ${m.content}`).join('\n\n')
                  const { journalService } = getContainer()
                  const { ok, error } = await journalService.createEntry({ content: `## ${c.active.title}\n\n${transcript}`, summary: '' })
                  if (!ok) { setSaveNoteError(error ? `Couldn't save chat: ${userFacingError(error)}` : "Couldn't save chat"); notify('error', error ? `Couldn't save chat: ${userFacingError(error)}` : "Couldn't save chat"); return }
                  setSaveNoteError('')
                  notify('created', crudToastText('created', 'note', c.active.title), { actionLabel: 'open notebook', onAction: () => { location.hash = '#/notebook' } })
                  setSavedFlash('saved whole chat as note')
                  window.setTimeout(() => setSavedFlash(null), 3500)
                  } finally { setSavingChat(false) }
                }}
                disabled={!c.active || c.messages.length === 0 || savingChat}
                title="Save the whole thread as one notebook note"
              >
                Save chat as note
              </Button>
            </div>
            {pinned.length > 0 && <div className="g-summary" role="region" aria-label="Key points" style={{margin:"0 10px 8px"}}><strong>Key points ({pinned.length})</strong><ul style={{margin:"6px 0 0",paddingLeft:16}}>{pinned.map((m)=>{ const expanded = expandedPinId === m.id; return <li key={m.id} className="tiny">{expanded ? m.content : m.content.slice(0,140)}{m.content.length > 140 && <Button variant="text" className="link" style={{ minHeight: 0, padding: 0 }} aria-expanded={expanded} aria-label={expanded ? 'Collapse key point' : 'Expand key point'} onClick={() => setExpandedPinId(expanded ? null : m.id)}>{expanded ? ' show less' : ' show more'}</Button>}</li> })}</ul></div>}
            <div className="chat-messages gpt-main-msgs" role="log" aria-label="chat messages" aria-relevant="additions">
              <ChatMessagesList
                key={c.activeId ?? 'draft'}
                messages={c.messages}
                loading={c.loading}
                reduced={reduced ?? false}
                copiedId={copiedId}
                savedNoteId={savedNoteId}
                savingNoteId={savingNoteId}
                notebookEmpty={notebookCount === 0}
                lastId={c.messages[c.messages.length - 1]?.id}
                onCopy={copyMessage}
                onSave={saveAsNote}
                onRegen={handleRegen}
                onTogglePin={handleTogglePin}
                onStarter={handleStarter}
                onEdit={handleEditMessage}
                onDelete={handleDeleteMessage}
              />
              <div ref={c.bottomRef} />
            </div>

            {c.error && <div className="alert error" style={{ margin: '0 16px 8px' }}>{c.error} <Button variant="text" className="link" onClick={() => c.send()}>Retry</Button> <Button variant="text" className="link" onClick={() => c.dismissError()}>Dismiss</Button></div>}
            {c.storageError && <div className="alert error" role="alert" style={{ margin: '0 16px 8px' }}><span>{c.storageError}</span> <Button variant="text" className="link" onClick={() => c.retrySave()}>Retry save</Button> <Button variant="text" className="link" onClick={() => c.dismissStorageError()}>Dismiss</Button></div>}
            {c.recoveredNote && <div className="alert" role="status" style={{ margin: '0 16px 8px' }}><span>{c.recoveredNote}</span> <Button variant="text" className="link" onClick={() => c.dismissRecoveredNote()}>got it</Button></div>}
            {saveNoteError && <div className="alert error" style={{ margin: '0 16px 8px' }}>{saveNoteError}</div>}
            {c.fallbackNote && c.messages.length > 0 && (
              <Button variant="outlined"
                className="chat-note fallback-toggle"
                title={c.fallbackReasonText || undefined}
                aria-expanded={showChatReason}
                onClick={() => setShowChatReason((v) => !v)}
              >
                {showChatReason && c.fallbackReasonText ? c.fallbackReasonText : c.fallbackUsedNotebook ? 'Nano isn’t ready yet — this answer is from your notebook so you can keep chatting.' : 'Nano isn’t ready yet — no matching note found, so this isn’t from your notebook.'}
              </Button>
            )}

            {c.messages.length > CONTEXT_MESSAGE_WINDOW && <p className="tiny muted" role="status">long chat — nano only sees the last {CONTEXT_MESSAGE_WINDOW} messages. earlier ones stay here but aren’t sent. start a new chat to keep answers focused.</p>}
            <span id="send-hint" className="sr-only">{!canSend && !c.loading ? 'Type a message to send' : 'Ready to send'}</span>
            {voiceError && <div className="alert error" style={{ margin: '0 16px 8px' }} role="status"><span>{voiceError}</span> <Button variant="text" className="link" onClick={() => setVoiceError('')}>got it</Button></div>}
            <div className="chat-tools-row">
              <Button variant="outlined" className="g-btn g-btn-light g-btn-small" onClick={toggleVoice} aria-label={voiceOn ? 'Stop voice input' : 'Voice input'} aria-pressed={voiceOn}>{voiceOn ? <Square size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}</Button>
              <label className="tiny muted chat-notebook-label">
                <Checkbox checked={c.withNotebook} onChange={(e) => c.setWithNotebook(e.target.checked)} aria-label="Use notebook context" size="small" /> use notebook
              </label>
            </div>
            <form className="gpt-composer" onSubmit={(e) => { e.preventDefault(); void c.send() }}>
              <label htmlFor="chat-composer-input" className="sr-only">message nano chat</label>
              <TextField
                id="chat-composer-input"
                variant="standard"
                fullWidth
                value={c.input}
                onChange={(e) => c.setInput(e.target.value)}
                placeholder={c.messages.length ? 'Message Nano Chat…' : 'Message Nano Chat — pick a starter or type…'}
                className="g-ask-input gpt-input"
                disabled={c.loading}
                inputRef={composerInputRef}
                sx={{ flex: 1, '& .MuiInput-underline:before, & .MuiInput-underline:after, & .MuiInput-underline:hover:not(.Mui-disabled):before': { borderBottom: 'none' }, '& .MuiInputBase-input': { fontSize: 16, px: 1.5 } }}
              />
              <Button variant="contained" type="button" className="g-ask-btn gpt-stop" onClick={() => c.stopGeneration()} disabled={!c.loading} aria-label="Stop generation" title="Stop generation" style={{ display: c.loading ? 'inline-flex' : 'none' }}>
                <Square size={14} aria-hidden="true" />
              </Button>
              <Button variant="contained" type="submit" className="g-ask-btn gpt-send" disabled={!canSend} aria-label="Send" title={!canSend && !c.loading ? 'Type a message to send' : 'Send'} aria-describedby="send-hint">
                {c.loading ? '…' : <ArrowUp size={18} aria-hidden="true" />}
              </Button>
            </form>
            {(c.queued.length > 0 || c.queueNote) && (
              <div style={{ padding: '6px 10px', display: 'flex', gap: 8, alignItems: 'center' }} role="status" aria-live="polite">
                <span className="tiny muted">queued ({c.queued.length}){c.queueNote ? ` — ${c.queueNote}` : ''}</span>
                <Button variant="outlined" className="g-btn g-btn-small" onClick={() => void c.retryQueued()} disabled={c.queued.length === 0}>send queued</Button>
                <Button variant="text" className="link" onClick={() => c.clearQueued()}>clear</Button>
              </div>
            )}
            {editingMsg && (
              <div style={{ padding: '0 10px 8px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label htmlFor="edit-msg-input" className="sr-only">edit message</label>
                  <TextField
                    multiline
                    fullWidth
                    id="edit-msg-input"
                    inputRef={editBoxRef}
                    value={editMsgDraft}
                    onChange={(e) => setEditMsgDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setEditingMsg(null)
                      }
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && editMsgDraft.trim()) {
                        saveMsgEdit()
                      }
                    }}
                    rows={3}
                  />
                  {editingMsg.role === 'user' && <p className="tiny muted" role="status">messages after this one are replaced by a fresh answer</p>}
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Button variant="contained"
                      className="g-btn g-btn-small"
                      style={{ minHeight: 44 }}
                      onClick={saveMsgEdit}
                      disabled={!editMsgDraft.trim() || c.loading}
                    >
                      {editingMsg.role === 'user' ? 'save & resend from here' : 'save changes'}
                    </Button>
                    <Button variant="text"
                      className="g-btn g-btn-text g-btn-small"
                      style={{ minHeight: 44 }}
                      onClick={() => setEditingMsg(null)}
                    >
                      cancel
                    </Button>
                  </div>
                </div>
              </div>
            )}
            {c.deletedMessageSnapshot && (
              <div style={{ padding: '0 10px 8px' }}>
                <Button variant="text" className="link" role="status" aria-live="polite" onClick={() => undoDeleteMessageWithToast()} style={{ minHeight: 44 }}>deleted message — undo</Button>
              </div>
            )}
          </main>
        </div>
      )}

      {tab === 'chats' && (
        <div className="tab-panel" id="chat-panel-chats" role="tabpanel" aria-labelledby="chat-tab-chats">
          {/* A11Y-033 — one h1 per tab surface. */}
          <h1 className="sr-only">chats</h1>
          <div className="g-panel bo-panel">
            <div className="bo-pagehead">
              <h2>your chats ({visibleChats.length})</h2>
            </div>
            <div className="bo-listbar">
              <TextField
                size="small"
                className="bo-search"
                value={chatQuery}
                onChange={(e) => setChatQuery(e.target.value)}
                placeholder="filter chats…"
               slotProps={{ input: { 'aria-label': "Filter chats" } }} />
              <DateSeg
                chip={chatDateChip}
                onPreset={applyChatDatePreset}
                onCustom={() => setChatDateChip('custom')}
                from={chatDateFrom}
                to={chatDateTo}
                onFrom={(v) => { setChatDateFrom(v); setChatDateChip('custom') }}
                onTo={(v) => { setChatDateTo(v); setChatDateChip('custom') }}
                idPrefix="chat"
                fromLabel="Chats from date"
                toLabel="Chats to date"
                groupLabel="Filter chats by date"
              />
            </div>
            <div className="gpt-sessions">
              {c.sessions.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><MessagesSquare size={22} aria-hidden="true" /></div>
                  <p className="empty-title">no chats yet</p>
                  <p className="empty-sub">your first message starts one — it remembers your notebook as you go.</p>
                </div>
              )}
              {c.sessions.length > 0 && visibleChats.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><MessagesSquare size={22} aria-hidden="true" /></div>
                  <p className="empty-title">no chats match</p>
                  <p className="empty-sub">try a different search, or clear the dates.</p>
                </div>
              )}
              {(chatQuery.trim() || chatDateActive) && <p className="muted tiny" role="status" aria-live="polite" style={{ padding: '0 10px' }}>{visibleChats.length} {visibleChats.length === 1 ? 'chat' : 'chats'} found</p>}
              {visibleChats.length > 0 && (
                <div className="bo-thead bo-row-chats">
                  <SortTh label="title" sortKey="title" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} />
                  <SortTh label="msgs" sortKey="count" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} className="bo-col-sm" />
                  <SortTh label="updated" sortKey="date" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} className="bo-col-sm" />
                  <span className="sr-only">actions</span>
                </div>
              )}
              {shownChats.map((s) => {
                const active = s.id === c.activeId
                const preview = s.messages[s.messages.length - 1]?.content?.slice(0, 64) || s.title
                return (
                  <div
                    key={s.id}
                    className={`gpt-session bo-row bo-row-chats ${active ? 'is-active' : ''} ${density === 'compact' ? 'compact' : ''}`}
                  >
                    {renamingId === s.id ? (
                      <div style={{ gridColumn: '1 / -1' }}>
                        <TextField
                          fullWidth
                          size="small"
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') renameWithToast(s.id, renameDraft)
                            if (e.key === 'Escape') setRenamingId(null)
                          }}
                         
                          autoFocus
                         slotProps={{ input: { 'aria-label': "Chat title" } }} />
                        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                          <Button variant="contained" size="small" onClick={() => renameWithToast(s.id, renameDraft)}>Save</Button>
                          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small" onClick={() => setRenamingId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ minWidth: 0 }}>
                          <button type="button" className="bo-open" onClick={() => { c.selectSession(s.id); setTab('chat') }} aria-label={`Open ${s.title}`} title={s.title}>
                            {s.title}
                          </button>
                          <p className="bo-preview gpt-session-preview">{preview || '—'}<span className="bo-only-sm"> · {s.messages.length} messages</span></p>
                        </div>
                        <span className="bo-cell-num bo-col-sm">{s.messages.length}</span>
                        <span className="bo-cell-date bo-col-sm">{new Date(s.updatedAt).toLocaleDateString()} · {new Date(s.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {chatQuery.trim() && (
                          <div className="bo-row-snippet tiny muted">
                            {(() => {
                              const q = chatQuery.trim().toLowerCase()
                              const found = s.messages.find((m) => m.content.toLowerCase().includes(q))
                              if (!found) return null
                              const idx = found.content.toLowerCase().indexOf(q)
                              const snippet = found.content.slice(Math.max(0, idx - 30), idx + q.length + 30)
                              return (
                                <Button variant="text" data-menu="copy"
                                  className="link"
                                  onClick={() => { c.selectSession(s.id); setTab('chat') }}
                                  aria-label={`Jump to chat ${s.title}`}
                                >
                                  jump: …{snippet.slice(0, 60)}…
                                </Button>
                              )
                            })()}
                          </div>
                        )}
                        <div className="bo-row-actions">
                          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small"
                            aria-label={`Duplicate ${s.title}`}
                            onClick={() => c.duplicateSession(s.id)}
                          >
                            Duplicate
                          </Button>
                          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small"
                            aria-label={`Rename ${s.title}`}
                            onClick={() => { setRenamingId(s.id); setRenameDraft(s.title) }}
                          >
                            Rename
                          </Button>
                          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small"
                            aria-label={`Export ${s.title}`}
                            onClick={() => {
                              const date = new Date().toISOString().slice(0, 10)
                              const safe = s.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 50) || 'untitled'
                              const body = [`# ${s.title}`, '', ...s.messages.map((m) => `${m.role === 'user' ? '**You:**' : '**Nano:**'}\n${m.content}`).join('\n\n---\n\n')].join('\n\n')
                              getContainer().chatShare.downloadText(`chat-${date}-${safe ? safe.slice(0, 24) : 'chat'}.md`, body, 'text/markdown')
                              notify('info', `chat “${s.title.slice(0, 40)}” exported`)
                            }}
                          >
                            Export
                          </Button>
                          <Button variant="text" size="small" className="g-btn g-btn-text g-btn-small"
                            aria-label={`Delete ${s.title}`}
                            aria-haspopup="dialog"
                            onClick={(e) => { confirmTriggerRef.current = e.currentTarget; setConfirmState({ kind: 'delete', id: s.id, title: s.title }) }}
                          >
                            Delete
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
              {visibleChats.length > shownChats.length && (
                <div style={{ textAlign: 'center', marginTop: 10 }}>
                  <Button variant="text" size="small" onClick={() => setChatReveal((n) => n + 100)}>show more chats ({visibleChats.length - shownChats.length} more)</Button>
                </div>
              )}
            </div>
            <div className="bo-actions" style={{ marginTop: 14 }}>
              {c.sessions.length > 0 && (
                <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={toggleDensity} aria-pressed={density === 'compact'} aria-label="toggle compact cards" title={density === 'compact' ? 'Show full cards' : 'Show compact cards'}>
                  compact view
                </Button>
              )}
              {c.sessions.length > 0 && (
                <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => { c.exportAllChats(); notify('info', 'all chats exported') }}>export all chats</Button>
              )}
              {c.sessions.length > 0 && (
                <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-haspopup="dialog" onClick={(e) => { confirmTriggerRef.current = e.currentTarget; setConfirmState({ kind: 'clear' }) }}>clear active</Button>
              )}
              {c.sessions.length > 0 && (
                <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-haspopup="dialog" onClick={(e) => { confirmTriggerRef.current = e.currentTarget; setConfirmState({ kind: 'clearAll' }) }}>clear all chats</Button>
              )}
            </div>
            {c.deletedSnapshot && (
              <button className="bo-undo-line" role="status" aria-live="polite" onClick={() => undoDeleteWithToast()} style={{ marginTop: 10 }}>deleted “{c.deletedSnapshot.title.slice(0, 40)}” — undo delete</button>
            )}
            {c.clearedChatsSnapshot && (
              <button className="bo-undo-line" role="status" aria-live="polite" onClick={() => undoClearAllWithToast()} style={{ marginTop: 10 }}>cleared {c.clearedChatsSnapshot.length} chats — undo</button>
            )}
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" id="chat-panel-stats" role="tabpanel" aria-labelledby="chat-tab-stats">
          <div className="bo-pagehead">
            <div>
              <h2>stats</h2>
              <p>counts from your saved chats.</p>
            </div>
          </div>
          <StatsPanel
            stats={[
              { label: 'chats', value: c.sessions.length },
              { label: 'messages', value: totalMessages },
              { label: 'longest chat', value: longest },
              { label: 'per chat', value: c.sessions.length ? (totalMessages / c.sessions.length).toFixed(1) : 0 },
            ]}
            bars={c.sessions.length ? [
              { label: 'active chat', pct: Math.min(100, (longest / Math.max(1, totalMessages)) * 100) },
            ] : []}
            note="switch anytime from the chats tab"
          />
        </div>
      )}
      </AppTabs>

      {confirmState && (
        <Dialog
          open
          onClose={() => {
            setConfirmState(null)
            confirmTriggerRef.current?.focus()
          }}
          aria-label={confirmState.kind === 'delete' ? 'delete this chat?' : confirmState.kind === 'clearAll' ? 'delete all chats?' : 'clear this chat history?'}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>
            {confirmState.kind === 'delete' ? 'delete this chat?' : confirmState.kind === 'clearAll' ? 'delete all chats?' : 'clear this chat history?'}
          </DialogTitle>
          <DialogContent>
            <p className="muted" style={{ margin: '0 0 8px' }}>
              {confirmState.kind === 'delete'
                ? `“${confirmState.title}” and its messages will be gone.`
                : confirmState.kind === 'clearAll'
                  ? `all ${c.sessions.length} chats and their messages will be gone.`
                  : 'messages in this chat will be gone.'}
            </p>
          </DialogContent>
          <DialogActions>
                <Button
                  ref={confirmCancelRef}
                  variant="outlined"
                  onClick={() => {
                    setConfirmState(null)
                    confirmTriggerRef.current?.focus()
                  }}
                >
                  cancel
                </Button>
                <Button
                  variant="contained"
                  color="error"
                  onClick={() => {
                    if (confirmState.kind === 'delete') {
                      const targetId = confirmState.id
                      const targetTitle = confirmState.title
                      setConfirmState(null)
                      c.deleteSession(targetId)
                      notify('deleted', crudToastText('deleted', 'chat', targetTitle), {
                        actionLabel: 'Undo',
                        onAction: () => undoActionsRef.current.deleteChat(),
                      })
                      const trigger = confirmTriggerRef.current
                      if (trigger && trigger.isConnected) {
                        trigger.focus()
                      } else {
                        document.querySelector<HTMLButtonElement>('.gpt-new')?.focus()
                      }
                    } else if (confirmState.kind === 'clearAll') {
                      const n = c.sessions.length
                      setConfirmState(null)
                      if (c.clearAllChats()) {
                        notify('deleted', crudToastText('deleted', `${n} chat${n === 1 ? '' : 's'}`), {
                          actionLabel: 'Undo',
                          onAction: () => undoActionsRef.current.clearAllChats(),
                        })
                      }
                    } else {
                      setConfirmState(null)
                      c.clearActive()
                      notify('deleted', 'chat cleared — all messages removed')
                      confirmTriggerRef.current?.focus()
                    }
                  }}
                >
                  {confirmState.kind === 'delete' ? 'delete' : confirmState.kind === 'clearAll' ? 'clear all' : 'clear'}
                </Button>
          </DialogActions>
        </Dialog>
      )}
    </motion.div>
  )
}
