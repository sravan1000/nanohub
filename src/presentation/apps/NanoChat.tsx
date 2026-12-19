import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Button, ButtonBase, Checkbox, TextField } from '@mui/material'
import { ArrowUp, BookmarkCheck, Check, Copy, CopyPlus, FileText, MessageSquare, MessagesSquare, Mic, Pencil, Pin, RotateCcw, Square, Trash2 } from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import { userFacingError } from '../../domain/entities/fallbackReason'
import { allUrlsInText } from '../../domain/entities/JournalEntry'
import { CONTEXT_MESSAGE_WINDOW, messageMarkdown } from '../../domain/services/ChatService'
import { dateRangePreset, nextSort, sortItems, withinDateRange, type SortSpec } from '../../domain/services/dateRange'
import { getContainer } from '../../application/container'
import { useChat } from '../../application/hooks/useChat'
import ActionBar, { RowIconAction } from '../components/ActionBar'
import AppHelp from '../components/AppHelp'
import AppIcon from '../components/AppIcon'
import AppTabs from '../components/AppTabs'
import CollectionView from '../components/CollectionTable'
import ConfirmDialog from '../components/ConfirmDialog'
import CreateButton from '../components/CreateButton'
import DetailHeader from '../components/DetailHeader'
import EmptyState from '../components/EmptyState'
import { InlineRenameForm, LabeledField } from '../components/LabeledField'
import { DateSeg, ExportMenu, SearchField, SortSelect, SortTh, type DateChip } from '../components/ListTools'
import StatusBanner from '../components/StatusBanner'
import { PageContainer, PageHeader, SurfaceCard } from '../components/Surface'
import { useToast, crudToastText } from '../components/Toast'

type Tab = 'chat' | 'chats'
const CHAT_TABS: Tab[] = ['chat', 'chats']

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

const ChatMessagesList = memo(function ChatMessagesList({
  messages, loading, reduced, copiedId, copiedMdId, savedNoteId, savingNoteId, lastId, notebookEmpty, onCopy, onCopyMarkdown, onSave, onRegen, onTogglePin, onStarter, onEdit, onDelete,
}: {
  messages: ReturnType<typeof useChat>['messages']
  notebookEmpty: boolean
  loading: boolean
  reduced: boolean
  copiedId: string | null
  copiedMdId: string | null
  savedNoteId: string | null
  savingNoteId: string | null
  lastId: string | undefined
  onCopy: (id: string, text: string) => void
  onCopyMarkdown: (id: string, role: 'user' | 'assistant', content: string) => void
  onSave: (id: string, text: string) => void
  onRegen: () => void
  onTogglePin: (id: string) => void
  onStarter: (prompt: string) => void
  onEdit: (id: string, role: 'user' | 'assistant', content: string, trigger: HTMLButtonElement) => void
  onDelete: (id: string) => void
}) {
  const [visibleCount, setVisibleCount] = useState(60)
  const hiddenCount = Math.max(0, messages.length - visibleCount)
  const shownMessages = hiddenCount > 0 ? messages.slice(-visibleCount) : messages
  const starters = notebookEmpty
    ? [
        { title: 'Save your first note', desc: 'paste a link or a thought', prompt: 'Remember this: ' },
        { title: 'Ask anything', desc: 'answers grow as you save', prompt: 'What can you do?' },
        { title: 'Plan', desc: 'help me plan tomorrow', prompt: 'Help me plan tomorrow' },
      ]
    : [
        { title: 'Notebook', desc: 'what links did I save?', prompt: 'What links did I save about Nano?' },
        { title: 'Summarize', desc: 'what I saved today', prompt: 'Summarize what I saved today' },
        { title: 'Plan', desc: 'help me plan tomorrow', prompt: 'Help me plan tomorrow' },
      ]

  return (
    <>
      {messages.length === 0 ? (
        <div className="chat-empty">
          <EmptyState
            icon={MessageSquare}
            title="how can I help?"
            description={notebookEmpty
              ? 'your notebook is empty for now — save a link or a thought in NoteBook, then ask here and it will remember.'
              : 'Ask anything — answers draw on your notebook (links + notes), right here on this device.'}
          >
            <div className="gpt-starters">
              {starters.map((s) => (
                <ButtonBase
                  key={s.title}
                  type="button"
                  className="gpt-starter"
                  onClick={() => onStarter(s.prompt)}
                  sx={{
                    borderRadius: '14px',
                    border: '1px solid',
                    borderColor: 'divider',
                    bgcolor: 'action.hover',
                    p: 2,
                    textAlign: 'left',
                    justifyContent: 'flex-start',
                    alignItems: 'flex-start',
                    flexDirection: 'column',
                    '&:hover': { borderColor: 'text.disabled', bgcolor: 'action.selected' },
                  }}
                >
                  <strong>{s.title}</strong>
                  <span>{s.desc}</span>
                </ButtonBase>
              ))}
            </div>
          </EmptyState>
        </div>
      ) : (
        <>
          {hiddenCount > 0 && (
            <div className="ui-show-more">
              <Button variant="text" size="small" onClick={() => setVisibleCount((n) => n + 100)}>
                show {hiddenCount} earlier messages
              </Button>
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
                    const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    return today ? time : d.toLocaleDateString() + ' ' + time
                  })()}
                  {m.role === 'user' && (
                    <>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onCopy(m.id, m.content)} aria-label="Copy message">
                        {copiedId === m.id ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      </Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onCopyMarkdown(m.id, m.role, m.content)} aria-label="Copy as markdown" title="Copy as markdown">
                        {copiedMdId === m.id ? <Check size={13} aria-hidden="true" /> : <FileText size={13} aria-hidden="true" />}
                      </Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={(e) => onEdit(m.id, m.role, m.content, e.currentTarget)} aria-label="Edit message" title="Edit and resend from here"><Pencil size={13} aria-hidden="true" /></Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onDelete(m.id)} aria-label="Delete message" title="Delete message"><Trash2 size={13} aria-hidden="true" /></Button>
                    </>
                  )}
                  {m.role === 'assistant' && (
                    <>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onCopy(m.id, m.content)} aria-label="Copy message">
                        {copiedId === m.id ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      </Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onCopyMarkdown(m.id, m.role, m.content)} aria-label="Copy as markdown" title="Copy as markdown">
                        {copiedMdId === m.id ? <Check size={13} aria-hidden="true" /> : <FileText size={13} aria-hidden="true" />}
                      </Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onSave(m.id, m.content)} disabled={savingNoteId === m.id} aria-label="Save to notes" title="Save to notes">
                        {savedNoteId === m.id ? <Check size={13} aria-hidden="true" /> : <BookmarkCheck size={13} aria-hidden="true" />}
                      </Button>
                      <Button variant="text" size="small" className="msg-copy" onClick={() => onTogglePin(m.id)} aria-label={m.pinned ? 'Unpin message' : 'Pin to key points'} aria-pressed={Boolean(m.pinned)} title={m.pinned ? 'Remove from key points' : 'Keep in key points'} style={{ color: m.pinned ? 'var(--accent)' : undefined }}>
                        <Pin size={13} aria-hidden="true" fill={m.pinned ? 'currentColor' : 'none'} />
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
            <p className="typing" role="status" aria-live="polite" aria-label="thinking, reply coming">Thinking<span className="typing-dots" aria-hidden="true"><span /><span /><span /></span></p>
          </div>
        </div>
      )}
    </>
  )
})

interface Props {
  onOpenApp: (id: AppId) => void
}

export default function NanoChat({ onOpenApp }: Props) {
  const c = useChat()
  const { notify } = useToast()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'chat')!

  const [tab, setTab] = useState<Tab>(() => {
    try {
      const saved = getContainer().uiStatePrefs.loadUiState().chatTab
      return saved && (CHAT_TABS as string[]).includes(saved) ? (saved as Tab) : 'chat'
    } catch {
      return 'chat'
    }
  })
  useEffect(() => {
    try { getContainer().uiStatePrefs.saveUiState({ chatTab: tab }) } catch { /* place-keeping is best-effort */ }
  }, [tab])

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  // FEAT-034 — check-icon feedback for the markdown-copy button (separate
  // from the plain-copy copiedId so the two buttons never flash together).
  const [copiedMdId, setCopiedMdId] = useState<string | null>(null)
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null)
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null)
  const savingNoteRef = useRef<Set<string>>(new Set())
  const [savingChat, setSavingChat] = useState(false)
  const [saveNoteError, setSaveNoteError] = useState('')
  const [showChatReason, setShowChatReason] = useState(false)
  const [density, setDensity] = useState<'full' | 'compact'>(() => {
    try { return getContainer().chatPrefs.loadDensity() } catch { return 'full' }
  })
  const [chatQuery, setChatQuery] = useState('')
  // PERF-034 — filter on a 150ms-debounced snapshot so a keystroke burst
  // costs one indexed pass, not one full rescan per character.
  const [debouncedChatQuery, setDebouncedChatQuery] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebouncedChatQuery(chatQuery), 150)
    return () => clearTimeout(t)
  }, [chatQuery])
  // UX-032 — thread-only print: selecting "print this chat" renders a
  // print sheet for that session outside the app shell, prints, and
  // unmounts it on afterprint (long fallback for dialog-less contexts).
  const [printTargetId, setPrintTargetId] = useState<string | null>(null)
  const printTarget = printTargetId ? c.sessions.find((s) => s.id === printTargetId) ?? null : null
  useEffect(() => {
    if (!printTargetId) return
    const raf = requestAnimationFrame(() => getContainer().chatShare.print())
    const clear = () => setPrintTargetId(null)
    window.addEventListener('afterprint', clear)
    const t = setTimeout(clear, 30000)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('afterprint', clear)
      clearTimeout(t)
    }
  }, [printTargetId])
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
  const [voiceError, setVoiceError] = useState('')
  const [voiceOn, setVoiceOn] = useState(false)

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
    let voiceLang = 'en-US'
    try { voiceLang = getContainer().summarySettingsRepo.loadLang() } catch { /* en-US default */ }
    speech.startListening((t) => {
      appended = appended ? `${appended} ${t}` : t
      c.setInput(base ? `${base} ${appended}` : appended)
    }, () => setVoiceOn(false), voiceLang)
  }

  const [editingMsg, setEditingMsg] = useState<{ id: string; role: 'user' | 'assistant' } | null>(null)
  const [editMsgDraft, setEditMsgDraft] = useState('')
  const [confirmState, setConfirmState] = useState<{ kind: 'clear' } | { kind: 'clearAll' } | null>(null)

  const toggleDensity = () => {
    setDensity((d) => {
      const next = d === 'compact' ? 'full' : 'compact'
      try { getContainer().chatPrefs.saveDensity(next) } catch { /* noop */ }
      return next
    })
  }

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

  const composerInputRef = useRef<HTMLInputElement | null>(null)
  useEffect(() => {
    if (tab === 'chat' && window.innerWidth > 860) composerInputRef.current?.focus({ preventScroll: true })
  }, [tab])

  const canSend = c.input.trim() && !c.loading
  const sortedSessions = useMemo(() => [...c.sessions], [c.sessions])
  // PERF-034 — precomputed lowercase haystack per session (title + all
  // message bodies), rebuilt only when sessions change; a search keystroke
  // then costs one `includes` per session instead of one `toLowerCase`
  // per message.
  const chatSearchIndex = useMemo(() => new Map(
    c.sessions.map((s) => [s.id, `${s.title}\n${s.messages.map((m) => m.content).join('\n')}`.toLowerCase()]),
  ), [c.sessions])
  const visibleChats = useMemo(() => {
    let list = sortedSessions
    if (debouncedChatQuery.trim()) {
      const q = debouncedChatQuery.trim().toLowerCase()
      list = list.filter((s) => chatSearchIndex.get(s.id)?.includes(q))
    }
    if (chatDateFrom || chatDateTo) {
      list = list.filter((s) => withinDateRange(s.updatedAt, { from: chatDateFrom, to: chatDateTo }))
    }
    return sortItems(list, chatSort, (s) => s.updatedAt, (s) => s.title, (s) => s.messages.length)
  }, [sortedSessions, debouncedChatQuery, chatSearchIndex, chatSort, chatDateFrom, chatDateTo])

  const [chatReveal, setChatReveal] = useState(100)
  useEffect(() => { setChatReveal(100) }, [chatQuery, chatDateFrom, chatDateTo])
  const shownChats = visibleChats.slice(0, chatReveal)
  const pinned = useMemo(() => c.messages.filter((m) => m.pinned), [c.messages])

  const handleNewChat = () => {
    c.newChat()
    setTab('chat')
    notify('info', 'new chat started — type your first message and it saves automatically')
  }

  const suppressCreatedRef = useRef(false)
  const prevChatRef = useRef<{ isDraft: boolean | null; activeId: string | null }>({ isDraft: null, activeId: null })
  useEffect(() => {
    const prev = prevChatRef.current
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
  const undoActionsRef = useRef({ deleteChat: undoDeleteWithToast, clearAllChats: undoClearAllWithToast, deleteMessage: undoDeleteMessageWithToast })
  useEffect(() => {
    undoActionsRef.current = { deleteChat: undoDeleteWithToast, clearAllChats: undoClearAllWithToast, deleteMessage: undoDeleteMessageWithToast }
  })

  const renameWithToast = (id: string, name: string) => {
    const trimmed = name.trim()
    c.renameSession(id, trimmed)
    setRenamingId(null)
    if (trimmed) notify('updated', `chat renamed — “${trimmed}”`)
  }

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
  const copyMdTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editTriggerRef = useRef<HTMLButtonElement | null>(null)
  const editBoxRef = useRef<HTMLTextAreaElement | null>(null)
  const confirmTriggerRef = useRef<HTMLElement | null>(null)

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

  const copyMessage = useCallback(async (id: string, text: string) => {
    const ok = await getContainer().clipboard.writeText(text)
    // UX-036 — a refused clipboard write must say so (UX-032 parity with
    // notebook/summary copy), never fail silently.
    if (!ok) { notify('error', 'couldn’t copy — select the text manually'); return }
    setCopiedId(id)
    notify('info', 'copied to clipboard')
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopiedId(null), 1500)
  }, [notify])

  // FEAT-034 — per-bubble copy as markdown (speaker role preserved, same
  // format as whole-session Export MD via messageMarkdown).
  const copyMessageMarkdown = useCallback(async (id: string, role: 'user' | 'assistant', content: string) => {
    const ok = await getContainer().clipboard.writeText(messageMarkdown(role, content))
    if (!ok) { notify('error', 'couldn’t copy — select the text manually'); return }
    setCopiedMdId(id)
    notify('info', 'copied as markdown')
    if (copyMdTimer.current) clearTimeout(copyMdTimer.current)
    copyMdTimer.current = setTimeout(() => setCopiedMdId(null), 1500)
  }, [notify])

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
      notify('created', crudToastText('created', 'note', text.split('\n')[0]), { actionLabel: 'open notebook', onAction: () => onOpenApp('notebook') })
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
  }, [notify, onOpenApp])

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

  // TEST-033 — depend on the stable setInput, not the whole hook object
  // (a fresh object per render defeated the ChatMessagesList memo).
  const handleStarter = useCallback((prompt: string) => { c.setInput(prompt); setTab('chat') }, [c.setInput])
  const [notebookCount, setNotebookCount] = useState<number>(() => {
    try { return getContainer().journalRepo.loadEntries().length } catch { return 0 }
  })

  return (
    <motion.div
      className="gpt"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer>
        <AppTabs
          ariaLabel="chat sections"
          storageId="chat"
          title={appInfo.title}
          subtitle={appInfo.why}
          icon={<AppIcon id="chat" fallback={appInfo.icon} />}
          createButton={<CreateButton label="New chat" shortLabel="New" onClick={handleNewChat} ariaLabel="Create a new chat" />}
          helpButton={<AppHelp app={appInfo} />}
          value={tab}
          onChange={(id) => setTab(id as Tab)}
          tabs={[
            { id: 'chat', label: 'thread', icon: MessageSquare },
            { id: 'chats', label: `chats (${c.sessions.length})`, icon: MessagesSquare },
          ]}
        >
          {tab === 'chat' && (
            <div className="tab-panel" id="chat-panel-chat" role="tabpanel" aria-labelledby="chat-tab-chat">
              <SurfaceCard as="main" className="bo-panel gpt-main">
                <DetailHeader
                  backLabel="all chats"
                  onBack={() => setTab('chats')}
                  actions={(
                    <Button
                      variant="text"
                      size="small"
                      className="g-btn g-btn-text g-btn-small"
                      onClick={async () => {
                        if (savingChat || !c.active || c.messages.length === 0) return
                        setSavingChat(true)
                        try {
                          const transcript = c.active.messages.map((m) => `${m.role === 'user' ? 'You' : 'Nano'}: ${m.content}`).join('\n\n')
                          const { journalService } = getContainer()
                          const { ok, error } = await journalService.createEntry({ content: `## ${c.active.title}\n\n${transcript}`, summary: '' })
                          if (!ok) {
                            setSaveNoteError(error ? `Couldn't save chat: ${userFacingError(error)}` : "Couldn't save chat")
                            notify('error', error ? `Couldn't save chat: ${userFacingError(error)}` : "Couldn't save chat")
                            return
                          }
                          setSaveNoteError('')
                          notify('created', crudToastText('created', 'note', c.active.title), { actionLabel: 'open notebook', onAction: () => onOpenApp('notebook') })
                          setSavedFlash('saved whole chat to notes')
                          window.setTimeout(() => setSavedFlash(null), 3500)
                        } finally { setSavingChat(false) }
                      }}
                      disabled={!c.active || c.messages.length === 0 || savingChat}
                      title="Save the whole thread as one notebook note"
                    >
                      Save to notes
                    </Button>
                  )}
                />
                <PageHeader
                  title={c.active?.title ?? 'new chat'}
                  subtitle={`${c.messages.length} message${c.messages.length === 1 ? '' : 's'}${savedFlash ? ` · ${savedFlash}` : ''}${c.contextScope ? ` · ${c.contextScope}` : ''}`}
                />

                {pinned.length > 0 && (
                  <SurfaceCard inset className="g-summary" role="region" aria-label="Key points">
                    <strong>Key points ({pinned.length})</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 16 }}>
                      {pinned.map((m) => (
                          <li key={m.id} className="tiny">
                            {m.content}
                          </li>
                        ))}
                    </ul>
                  </SurfaceCard>
                )}

                <div className="chat-messages gpt-main-msgs" role="log" aria-label="chat messages" aria-relevant="additions">
                  <ChatMessagesList
                    key={c.activeId ?? 'draft'}
                    messages={c.messages}
                    loading={c.loading}
                    reduced={reduced ?? false}
                    copiedId={copiedId}
                    copiedMdId={copiedMdId}
                    savedNoteId={savedNoteId}
                    savingNoteId={savingNoteId}
                    notebookEmpty={notebookCount === 0}
                    lastId={c.messages[c.messages.length - 1]?.id}
                    onCopy={copyMessage}
                    onCopyMarkdown={copyMessageMarkdown}
                    onSave={saveAsNote}
                    onRegen={handleRegen}
                    onTogglePin={handleTogglePin}
                    onStarter={handleStarter}
                    onEdit={handleEditMessage}
                    onDelete={handleDeleteMessage}
                  />
                  <div ref={c.bottomRef} />
                  {/* FEAT-035 — sticky pill when replies landed below the fold */}
                  {c.unseenBelow > 0 && (
                    <div className="ui-jump-latest" role="status" aria-live="polite">
                      <Button variant="outlined" size="small" className="bo-chip ui-jump-btn" onClick={c.jumpToLatest} aria-label="Jump to latest">
                        {c.unseenBelow === 1 ? '1 new message below' : `${c.unseenBelow} new messages below`}
                      </Button>
                    </div>
                  )}
                </div>

                {c.error && (
                  <StatusBanner tone="error" actionLabel="Retry" onAction={() => c.send()} secondaryLabel="Dismiss" onSecondary={() => c.dismissError()}>
                    {c.error}
                  </StatusBanner>
                )}
                {c.storageError && (
                  <StatusBanner tone="error" actionLabel="Retry save" onAction={() => c.retrySave()} secondaryLabel="Dismiss" onSecondary={() => c.dismissStorageError()}>
                    {c.storageError}
                  </StatusBanner>
                )}
                {c.recoveredNote && (
                  <StatusBanner tone="info" actionLabel="got it" onAction={() => c.dismissRecoveredNote()}>
                    {c.recoveredNote}
                  </StatusBanner>
                )}
                {saveNoteError && <StatusBanner tone="error">{saveNoteError}</StatusBanner>}
                {c.fallbackNote && c.messages.length > 0 && (
                  <Button
                    variant="outlined"
                    className="chat-note fallback-toggle"
                    title={c.fallbackReasonText || undefined}
                    aria-expanded={showChatReason}
                    onClick={() => setShowChatReason((v) => !v)}
                  >
                    {showChatReason && c.fallbackReasonText ? c.fallbackReasonText : c.fallbackUsedNotebook ? 'Nano isn’t ready yet — this answer is from your notebook so you can keep chatting.' : 'Nano isn’t ready yet — no matching note found, so this isn’t from your notebook.'}
                  </Button>
                )}

                {c.messages.length > CONTEXT_MESSAGE_WINDOW && (
                  <p className="tiny muted" role="status">
                    long chat — nano only sees the last {CONTEXT_MESSAGE_WINDOW} messages. earlier ones stay here but aren’t sent. start a new chat to keep answers focused.
                  </p>
                )}
                <span id="send-hint" className="sr-only">{!canSend && !c.loading ? 'Type a message to send' : 'Ready to send'}</span>
                {voiceError && (
                  <StatusBanner tone="error" role="status" actionLabel="got it" onAction={() => setVoiceError('')}>
                    {voiceError}
                  </StatusBanner>
                )}

                <div className="ui-composer-wrap">
                  <div className="chat-tools-row">
                    <Button
                      variant="outlined"
                      className="g-btn g-btn-light g-btn-small"
                      onClick={toggleVoice}
                      aria-label={voiceOn ? 'Stop voice input' : 'Voice input'}
                      aria-pressed={voiceOn}
                    >
                      {voiceOn ? <Square size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
                    </Button>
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
                      multiline
                      rows={1}
                      maxRows={6}
                      value={c.input}
                      onChange={(e) => c.setInput(e.target.value)}
                      onKeyDown={(e) => {
                        // UX-035 — Enter sends, Shift+Enter newline (IME-safe).
                        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                          e.preventDefault()
                          e.currentTarget.closest('form')?.requestSubmit()
                        }
                      }}
                      placeholder={c.messages.length ? 'Message Nano Chat…' : 'Message Nano Chat — pick a starter or type…'}
                      className="g-ask-input gpt-input"
                      disabled={c.loading}
                      inputRef={composerInputRef}
                      sx={{ flex: 1, '& .MuiInput-underline:before, & .MuiInput-underline:after, & .MuiInput-underline:hover:not(.Mui-disabled):before': { borderBottom: 'none' }, '& .MuiInputBase-input': { fontSize: 16, px: 1.5 } }}
                    />
                    <Button
                      variant="contained"
                      type="button"
                      className="g-ask-btn gpt-stop"
                      onClick={() => c.stopGeneration()}
                      disabled={!c.loading}
                      aria-label="Stop generation"
                      title="Stop generation"
                      style={{ display: c.loading ? 'inline-flex' : 'none' }}
                    >
                      <Square size={14} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="contained"
                      type="submit"
                      className="g-ask-btn gpt-send"
                      disabled={!canSend}
                      aria-label="Send"
                      title={!canSend && !c.loading ? 'Type a message to send' : 'Send'}
                      aria-describedby="send-hint"
                    >
                      {c.loading ? '…' : <ArrowUp size={18} aria-hidden="true" />}
                    </Button>
                  </form>
                </div>

                {(c.queued.length > 0 || c.queueNote) && (
                  <div className="ui-queued-row" role="status" aria-live="polite">
                    <span className="tiny muted">queued ({c.queued.length}){c.queueNote ? ` — ${c.queueNote}` : ''}</span>
                    <Button variant="outlined" className="g-btn g-btn-small" onClick={() => void c.retryQueued()} disabled={c.queued.length === 0}>send queued</Button>
                    <Button variant="text" className="link" onClick={() => c.clearQueued()}>clear</Button>
                  </div>
                )}

                {editingMsg && (
                  <SurfaceCard inset className="ui-edit-msg">
                    <LabeledField
                      id="edit-msg-input"
                      label="edit message"
                      multiline
                      rows={3}
                      inputRef={editBoxRef}
                      value={editMsgDraft}
                      onChange={(e) => setEditMsgDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setEditingMsg(null)
                        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && editMsgDraft.trim()) saveMsgEdit()
                      }}
                      hint={editingMsg.role === 'user' ? 'messages after this one are replaced by a fresh answer' : undefined}
                    />
                    <ActionBar>
                      <Button variant="contained" className="g-btn g-btn-small" onClick={saveMsgEdit} disabled={!editMsgDraft.trim() || c.loading}>
                        {editingMsg.role === 'user' ? 'save & resend from here' : 'save changes'}
                      </Button>
                      <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={() => setEditingMsg(null)}>
                        cancel
                      </Button>
                    </ActionBar>
                  </SurfaceCard>
                )}
              </SurfaceCard>
            </div>
          )}

          {tab === 'chats' && (
            <div className="tab-panel" id="chat-panel-chats" role="tabpanel" aria-labelledby="chat-tab-chats">
              <CollectionView
                title={`your chats (${visibleChats.length})`}
                toolbar={(
                  <>
                    <SearchField value={chatQuery} onChange={setChatQuery} placeholder="filter chats…" ariaLabel="Filter chats" />
                    <SortSelect spec={chatSort} onSortKey={(k) => setChatSort(nextSort(chatSort, k))} ariaLabel="Sort chats" options={[{ key: 'title', label: 'title' }, { key: 'count', label: 'messages' }, { key: 'date', label: 'updated' }]} />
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
                    {c.sessions.length > 0 && (
                      <ExportMenu items={[
                        { label: 'export all chats', onClick: () => { c.exportAllChats(); notify('info', 'all chats exported') } },
                      ]} />
                    )}
                  </>
                )}
                subToolbar={(chatQuery.trim() || chatDateActive) ? (
                  <p className="muted tiny" role="status" aria-live="polite" style={{ margin: '4px 0 8px' }}>
                    {visibleChats.length} {visibleChats.length === 1 ? 'chat' : 'chats'} found
                  </p>
                ) : undefined}
                isEmpty={visibleChats.length === 0}
                emptyState={c.sessions.length === 0 ? (
                  <EmptyState
                    icon={MessagesSquare}
                    title="no chats yet"
                    description="your first message starts one — it remembers your notebook as you go."
                  />
                ) : (
                  <EmptyState
                    icon={MessagesSquare}
                    title="no chats match"
                    description="try a different search, or clear the dates."
                    action={chatDateActive ? (
                      <Button variant="outlined" className="g-btn g-btn-light" onClick={() => applyChatDatePreset('all')}>clear dates</Button>
                    ) : undefined}
                  />
                )}
                tableHeader={(
                  <div className="bo-thead bo-row-chats">
                    <SortTh label="title" sortKey="title" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} />
                    <SortTh label="msgs" sortKey="count" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} className="bo-col-sm" />
                    <SortTh label="updated" sortKey="date" spec={chatSort} onSort={(k) => setChatSort(nextSort(chatSort, k))} className="bo-col-sm" />
                    <span className="sr-only">actions</span>
                  </div>
                )}
                hasMore={visibleChats.length > shownChats.length}
                moreLabel={`show more chats (${visibleChats.length - shownChats.length} more)`}
                onShowMore={() => setChatReveal((n) => n + 100)}
                footerActions={c.sessions.length > 0 ? (
                  <>
                    <Button variant="text" className="g-btn g-btn-text g-btn-small" onClick={toggleDensity} aria-pressed={density === 'compact'} aria-label="toggle compact cards" title={density === 'compact' ? 'Show full cards' : 'Show compact cards'}>
                      compact view
                    </Button>
                    <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-haspopup="dialog" onClick={(e) => { confirmTriggerRef.current = e.currentTarget; setConfirmState({ kind: 'clear' }) }}>
                      clear active
                    </Button>
                    <Button variant="text" className="g-btn g-btn-text g-btn-small" aria-haspopup="dialog" onClick={(e) => { confirmTriggerRef.current = e.currentTarget; setConfirmState({ kind: 'clearAll' }) }}>
                      clear all chats
                    </Button>
                  </>
                ) : undefined}
              >
                {shownChats.map((s, rowIndex) => {
                  const active = s.id === c.activeId
                  const preview = s.messages[s.messages.length - 1]?.content || s.title
                  return (
                    <div
                      key={s.id}
                      className={`gpt-session bo-row bo-row-chats ${active ? 'is-active' : ''} ${density === 'compact' ? 'compact' : ''}`}
                      // FEAT-033 — ↑/↓ roving across row Open buttons (mirrors
                      // the AppTabs rail), clamped at the ends; Enter/Space
                      // activate natively. Rows stay Tab-reachable too.
                      onKeyDown={(e) => {
                        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
                        const openBtn = (e.target as HTMLElement).closest('.bo-open')
                        if (!openBtn) return
                        const panel = e.currentTarget.closest('.bo-panel') ?? e.currentTarget.parentElement
                        if (!panel) return
                        const btns = [...panel.querySelectorAll<HTMLButtonElement>('.bo-open')]
                        const idx = btns.indexOf(openBtn as HTMLButtonElement)
                        if (idx < 0 || btns.length === 0) return
                        e.preventDefault()
                        const nextIdx = e.key === 'Home' ? 0
                          : e.key === 'End' ? btns.length - 1
                          : Math.min(btns.length - 1, Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1)))
                        btns[nextIdx]?.focus()
                      }}
                    >
                      {renamingId === s.id ? (
                        <InlineRenameForm
                          value={renameDraft}
                          onChange={setRenameDraft}
                          onSave={() => renameWithToast(s.id, renameDraft)}
                          onCancel={() => setRenamingId(null)}
                          ariaLabel="Chat title"
                        />
                      ) : (
                        <>
                          <div style={{ minWidth: 0 }}>
                            <button type="button" className="bo-open" onClick={() => { c.selectSession(s.id); setTab('chat') }} aria-label={`Open ${s.title}, ${rowIndex + 1} of ${shownChats.length}`} title={s.title}>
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
                                  <Button
                                    variant="text"
                                    data-menu="copy"
                                    className="link"
                                    onClick={() => { c.selectSession(s.id); setTab('chat') }}
                                    aria-label={`Jump to chat ${s.title}`}
                                  >
                                    jump: …{snippet}…
                                  </Button>
                                )
                              })()}
                            </div>
                          )}
                          <div className="bo-row-actions">
                            <RowIconAction
                              label="Duplicate"
                              ariaLabel={`Duplicate ${s.title}`}
                              onClick={() => c.duplicateSession(s.id)}
                              icon={<CopyPlus size={16} aria-hidden="true" />}
                            />
                            <RowIconAction
                              label="Rename"
                              ariaLabel={`Rename ${s.title}`}
                              onClick={() => { setRenamingId(s.id); setRenameDraft(s.title) }}
                              icon={<Pencil size={16} aria-hidden="true" />}
                            />
                            {/* UX-032 — one share menu per session: markdown,
                                plain text with roles, or thread-only print. */}
                            <ExportMenu
                              ariaLabel={`Share ${s.title}`}
                              items={[
                                {
                                  label: 'markdown',
                                  title: 'Download this chat as markdown',
                                  onClick: () => {
                                    const date = new Date().toISOString().slice(0, 10)
                                    const safe = s.title.replace(/[\\/:*?"<>|]/g, '') || 'untitled'
                                    const sections = s.messages.map((m) => messageMarkdown(m.role, m.content))
                                    const body = [`# ${s.title}`, '', sections.join('\n\n---\n\n')].join('\n\n')
                                    getContainer().chatShare.downloadText(`chat-${date}-${safe || 'chat'}.md`, body, 'text/markdown')
                                    notify('info', `chat “${s.title}” exported`)
                                  },
                                },
                                {
                                  label: 'plain text',
                                  title: 'Download this chat as plain text with speaker roles',
                                  onClick: () => {
                                    const date = new Date().toISOString().slice(0, 10)
                                    const safe = s.title.replace(/[\\/:*?"<>|]/g, '') || 'untitled'
                                    const body = [`${s.title}`, '', ...s.messages.map((m) => `${m.role === 'user' ? 'You' : 'Nano'}: ${m.content}`)].join('\n\n')
                                    getContainer().chatShare.downloadText(`chat-${date}-${safe || 'chat'}.txt`, body, 'text/plain')
                                    notify('info', `chat “${s.title}” exported`)
                                  },
                                },
                                {
                                  label: 'print this chat',
                                  title: 'Print only this chat',
                                  onClick: () => setPrintTargetId(s.id),
                                },
                              ]}
                            />
                            <RowIconAction
                              label="Delete"
                              ariaLabel={`Delete ${s.title}`}
                              onClick={() => { c.deleteSession(s.id); notify('deleted', crudToastText('deleted', 'chat', s.title), { actionLabel: 'Undo', onAction: () => undoActionsRef.current.deleteChat() }) }}
                              icon={<Trash2 size={16} aria-hidden="true" />}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )
                })}
              </CollectionView>
            </div>
          )}

          <ConfirmDialog
            open={confirmState !== null}
            triggerRef={confirmTriggerRef}
            title={confirmState?.kind === 'clearAll' ? 'delete all chats?' : 'clear this chat history?'}
            description={confirmState?.kind === 'clearAll'
              ? `all ${c.sessions.length} chats and their messages will be gone.`
              : 'messages in this chat will be gone.'}
            confirmLabel={confirmState?.kind === 'clearAll' ? 'clear all' : 'clear'}
            onCancel={() => setConfirmState(null)}
            onConfirm={() => {
              if (confirmState?.kind === 'clearAll') {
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
              }
            }}
          />
        </AppTabs>
      </PageContainer>
      {/* UX-032 — print sheet lives outside .app-shell so print CSS can
          hide the whole hub chrome and show only this thread. */}
      {printTarget && createPortal(
        <div className="chat-print-sheet" aria-hidden="true">
          <h1>{printTarget.title}</h1>
          {printTarget.messages.map((m) => (
            <p key={m.id}><strong>{m.role === 'user' ? 'You:' : 'Nano:'}</strong> {m.content}</p>
          ))}
        </div>,
        document.body,
      )}
    </motion.div>
  )
}
