import type { ChatStorageResult, IChatRepository } from '../ports/IChatRepository'
import type { INanoService } from '../ports/INanoService'
import type { ChatMessage, ChatSession } from '../entities/Chat'
import type { JournalEntry } from '../entities/JournalEntry'
import { createAssistantMessage, createId, createUserMessage, makeSessionTitle } from '../entities/Chat'
import { rankNotesByRelevance } from './contextRank'

// Windowing for the model prompt. CRIT-034 — notes are relevance-ranked
// (shared policy with askMemory, contextRank.ts), not recency-sliced, and
// truncation is reported in the prompt AND surfaced to the user via the
// returned contextScope, rather than hidden.
export const CONTEXT_NOTE_WINDOW = 10
export const CONTEXT_MESSAGE_WINDOW = 6

export class ChatService {
  constructor(
    private readonly repo: IChatRepository,
    private readonly nano: INanoService,
  ) {}

  // PROD-031 — grounded fallback. When nano.prompt throws we ask the same
  // port for a keyword-grounded answer instead of returning a static
  // "from your notebook" lie. usedNotebook is true only when askMemory
  // actually cited a note (its grounded answer starts with "Based on").
  private async fallbackAnswer(
    question: string,
    notebook: JournalEntry[],
    opts?: { ignoreNotebook?: boolean },
  ): Promise<{ text: string; usedNotebook: boolean }> {
    const corpus = opts?.ignoreNotebook ? [] : notebook
    try {
      const r = await this.nano.askMemory(question, corpus)
      const text = (r.answer ?? '').trim()
      if (!text) {
        return { text: "I couldn't find a matching note yet — try wording it closer to your note, or add the note first.", usedNotebook: false }
      }
      // ENG-035 — structured signal from the port; `startsWith` kept only
      // as a legacy-stub fallback for adapters that predate the field.
      return { text, usedNotebook: r.usedNotebook ?? text.startsWith('Based on') }
    } catch {
      return { text: "Nano isn't ready yet — I couldn't find a matching note for that.", usedNotebook: false }
    }
  }

  loadSessions(): ChatSession[] { return this.repo.loadSessions() }
  getSession(id: string): ChatSession | undefined { return this.repo.getSession(id) }
  createSession(title = 'New chat'): ChatSession { return this.repo.createSession(title) }
  renameSession(id: string, title: string) { return this.repo.renameSession(id, title) }
  deleteSession(id: string) { return this.repo.deleteSession(id) }

  // FEAT-030 — fork: copy messages (fresh ids) under a "copy of" title.
  duplicateSession(id: string): { session: ChatSession; storage: ChatStorageResult; quotaError?: string } {
    const sessions = this.loadSessions()
    const src = sessions.find((s) => s.id === id)
    if (!src) throw new Error('Session not found')
    const now = new Date().toISOString()
    const copy: ChatSession = {
      id: createId(),
      title: `copy of ${src.title}`,
      messages: src.messages.map((m) => ({ ...m, id: createId() })),
      createdAt: now,
      updatedAt: now,
    }
    const r = this.repo.saveSessions([copy, ...sessions])
    if (!r.ok) {
      if (r.kind === 'quota') {
        return { session: copy, storage: r, quotaError: r.error || 'Storage quota exceeded — copy is kept in memory, tap Retry when storage is free' }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: copy, storage: r }
  }
  clearAll() { return this.repo.clearAll() }
  // ENG-031 — single-session clear through the service so hooks never
  // reach past it into the repository.
  clearSession(id: string): { session: ChatSession; storage: ChatStorageResult } {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === id)
    if (idx === -1) throw new Error('Session not found')
    const target = sessions[idx]!
    const cleared: ChatSession = { ...target, messages: [], updatedAt: new Date().toISOString(), title: 'New chat' }
    const next = sessions.map((s) => (s.id === id ? cleared : s))
    const r = this.repo.saveSessions(next)
    return { session: cleared, storage: r }
  }

  // FEAT-029 — finish the pinned model: toggle one message's key-points
  // pin in a single saveSessions() write so it survives reload.
  togglePinned(sessionId: string, messageId: string): { session: ChatSession; pinned: boolean; storage: ChatStorageResult; quotaError?: string } {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const midx = session.messages.findIndex((m) => m.id === messageId)
    if (midx === -1) throw new Error('Message not found')
    const pinned = !(session.messages[midx]!.pinned ?? false)
    const updated: ChatSession = {
      ...session,
      messages: session.messages.map((m, i) => (i === midx ? { ...m, pinned } : m)),
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    if (!r.ok) {
      if (r.kind === 'quota') {
        return { session: updated, pinned, storage: r, quotaError: r.error || 'Storage quota exceeded — pin is kept in memory, tap Retry when storage is free' }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, pinned, storage: r }
  }

  // Per-message Update (CRUD parity with notebook detail edits): rewrite
  // one bubble's text in place — user or assistant — without re-prompting.
  // Editing a user turn *and* re-asking is editUserMessage below.
  updateMessage(sessionId: string, messageId: string, content: string): { session: ChatSession; storage: ChatStorageResult; quotaError?: string } {
    const trimmed = content.trim()
    if (!trimmed) throw new Error('Message is empty')
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const midx = session.messages.findIndex((m) => m.id === messageId)
    if (midx === -1) throw new Error('Message not found')
    const updated: ChatSession = {
      ...session,
      messages: session.messages.map((m, i) => (i === midx ? { ...m, content: trimmed } : m)),
      updatedAt: new Date().toISOString(),
    }
    const r = this.repo.saveSessions(sessions.map((s) => (s.id === sessionId ? updated : s)))
    if (!r.ok) {
      if (r.kind === 'quota') {
        return { session: updated, storage: r, quotaError: r.error || 'Storage quota exceeded — edit is kept in memory, tap Retry when storage is free' }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, storage: r }
  }

  // Per-message Delete (CRUD parity with notebook row delete): remove one
  // bubble. The session itself survives, even when it becomes empty.
  deleteMessage(sessionId: string, messageId: string): { session: ChatSession; storage: ChatStorageResult; quotaError?: string } {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    if (!session.messages.some((m) => m.id === messageId)) throw new Error('Message not found')
    const updated: ChatSession = {
      ...session,
      messages: session.messages.filter((m) => m.id !== messageId),
      updatedAt: new Date().toISOString(),
    }
    const r = this.repo.saveSessions(sessions.map((s) => (s.id === sessionId ? updated : s)))
    if (!r.ok) {
      if (r.kind === 'quota') {
        return { session: updated, storage: r, quotaError: r.error || 'Storage quota exceeded — delete is kept in memory, tap Retry when storage is free' }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, storage: r }
  }

  // Edit any user turn and re-ask from there: everything after the edited
  // message is truncated and replaced by a fresh assistant reply.
  async editUserMessage(
    sessionId: string,
    messageId: string,
    newText: string,
    notebook: JournalEntry[],
    opts?: { ignoreNotebook?: boolean },
  ): Promise<{ session: ChatSession; fallback: boolean; usedNotebook: boolean; contextScope?: string; storage: ChatStorageResult; quotaError?: string }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const userIdx = session.messages.findIndex((m) => m.id === messageId)
    if (userIdx === -1 || session.messages[userIdx]!.role !== 'user') throw new Error('No user message to edit')
    const truncated = session.messages.slice(0, userIdx)
    const editedUser = { ...session.messages[userIdx]!, content: newText.trim() || session.messages[userIdx]!.content, updatedAt: new Date().toISOString() }
    const history = [...truncated, editedUser]
    const { prompt: promptContext, scope: contextScope } = this.buildContext(history, notebook, opts)
    let assistantText = ''
    let fallback = false
    let usedNotebook = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      const fb = await this.fallbackAnswer(editedUser.content, notebook, opts)
      assistantText = fb.text
      usedNotebook = fb.usedNotebook
      fallback = true
    }
    const updated: ChatSession = {
      ...session,
      messages: [...history, createAssistantMessage(assistantText)],
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    if (!r.ok) {
      if (r.kind === 'quota') {
        return { session: updated, fallback, usedNotebook, contextScope: contextScope || undefined, storage: r, quotaError: r.error || 'Storage quota exceeded — your reply is kept in memory, tap retry when storage is free' }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, fallback, usedNotebook, contextScope: contextScope || undefined, storage: r }
  }

  async sendInSession(sessionId: string, userText: string, notebook: JournalEntry[], opts?: { ignoreNotebook?: boolean }): Promise<{
    session: ChatSession
    userMsg: ChatMessage
    assistantMsg: ChatMessage
    fallback: boolean
    usedNotebook: boolean
    contextScope?: string
    storage: ChatStorageResult
    quotaError?: string
  }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const userMsg = createUserMessage(userText)
    const history = [...session.messages, userMsg]

    const { prompt: promptContext, scope: contextScope } = this.buildContext(history, notebook, opts)
    let assistantText = ''
    let fallback = false
    let usedNotebook = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      const fb = await this.fallbackAnswer(userText, notebook, opts)
      assistantText = fb.text
      usedNotebook = fb.usedNotebook
      fallback = true
    }
    const assistantMsg = createAssistantMessage(assistantText)
    const nextMessages = [...history, assistantMsg]
    const isFirstUser = session.messages.length === 0
    const nextTitle = isFirstUser ? makeSessionTitle(userText) : session.title
    const updated: ChatSession = {
      ...session,
      title: nextTitle,
      messages: nextMessages,
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    // ENG-032: don't lose the reply when quota fails. Return the updated
    // session in memory so the caller can keep it visible and surface
    // quota as an inline .alert.error with retry (never fabricate success).
    // Non-quota failures still throw so callers show generic error.
    if (!r.ok) {
      if (r.kind === 'quota') {
        return {
          session: updated,
          userMsg,
          assistantMsg,
          fallback,
          usedNotebook,
          contextScope: contextScope || undefined,
          storage: r,
          quotaError: r.error || 'Storage quota exceeded — your reply is kept in memory, tap retry when storage is free',
        }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, userMsg, assistantMsg, fallback, usedNotebook, contextScope: contextScope || undefined, storage: r }
  }

  async editLastUserAndResend(
    sessionId: string,
    newText: string,
    notebook: JournalEntry[],
    opts?: { ignoreNotebook?: boolean },
  ): Promise<{ session: ChatSession; fallback: boolean; usedNotebook: boolean; contextScope?: string; storage: ChatStorageResult; quotaError?: string }> {
    // Delegates to editUserMessage with the last user turn — one truncate
    // + resend path for every user-message edit, last or not.
    const session = this.loadSessions().find((s) => s.id === sessionId)
    if (!session) throw new Error('Session not found')
    let lastUserId: string | null = null
    for (let i = session.messages.length - 1; i >= 0; i--) {
      const m = session.messages[i]
      if (m && m.role === 'user') { lastUserId = m.id; break }
    }
    if (!lastUserId) throw new Error('No user message to edit')
    return this.editUserMessage(sessionId, lastUserId, newText, notebook, opts)
  }

  async regenerateLast(
    sessionId: string,
    notebook: JournalEntry[],
    opts?: { ignoreNotebook?: boolean },
  ): Promise<{ session: ChatSession; fallback: boolean; usedNotebook: boolean; contextScope?: string; storage: ChatStorageResult; quotaError?: string }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    // The reply to replace is the trailing assistant message; the user turn
    // before it is re-prompted, not duplicated.
    let userIdx = -1
    for (let i = session.messages.length - 1; i >= 0; i--) {
      const m = session.messages[i]
      if (m && m.role === 'user') { userIdx = i; break }
    }
    if (userIdx === -1 || userIdx === session.messages.length - 1) {
      throw new Error('Nothing to regenerate')
    }
    const history = session.messages.slice(0, userIdx + 1)
    const { prompt: promptContext, scope: contextScope } = this.buildContext(history, notebook, opts)
    let assistantText = ''
    let fallback = false
    let usedNotebook = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      const question = (history[history.length - 1]?.content ?? '').trim() || 'hello'
      const fb = await this.fallbackAnswer(question, notebook, opts)
      assistantText = fb.text
      usedNotebook = fb.usedNotebook
      fallback = true
    }
    const updated: ChatSession = {
      ...session,
      messages: [...history, createAssistantMessage(assistantText)],
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    // ENG-032 — keep regenerated reply on quota too.
    if (!r.ok) {
      if (r.kind === 'quota') {
        return {
          session: updated,
          fallback,
          usedNotebook,
          contextScope: contextScope || undefined,
          storage: r,
          quotaError: r.error || 'Storage quota exceeded — your reply is kept in memory, tap retry when storage is free',
        }
      }
      throw new Error(r.error || 'Save failed')
    }
    return { session: updated, fallback, usedNotebook, contextScope: contextScope || undefined, storage: r }
  }

  /** Expose load diagnostic for UI (corrupt backup recovery). */
  getLoadMeta() {
    return this.repo.getLoadMeta?.() ?? { corrupt: false, recovered: false, hadBackup: false }
  }

  // ENG-031 — retry path also goes through the service so hooks never
  // touch the repo directly (keeps the port purity grep clean).
  saveSessions(sessions: ChatSession[]): ChatStorageResult {
    return this.repo.saveSessions(sessions)
  }

  // CRIT-034 — returns the prompt plus a user-facing scope line: notes
  // are relevance-ranked against the latest user turn (shared policy
  // with askMemory), and any omission is named here for BOTH the model
  // prompt and the thread UI.
  private buildContext(history: ChatMessage[], notebook: JournalEntry[], opts?: { ignoreNotebook?: boolean }): { prompt: string; scope: string } {
    const last6 = history.slice(-CONTEXT_MESSAGE_WINDOW).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')
    const droppedTurns = Math.max(0, history.length - CONTEXT_MESSAGE_WINDOW)
    // PERF-033 — total-context budget so oversize notebooks stay bounded.
    const BUDGET = 4000
    const question = [...history].reverse().find((m) => m.role === 'user')?.content ?? ''
    const ranked = opts?.ignoreNotebook ? [] : rankNotesByRelevance(question, notebook, CONTEXT_NOTE_WINDOW)
    const droppedNotes = Math.max(0, notebook.length - ranked.length)
    let nb = ranked.map((n) => `- ${n.title}${n.links.length ? ` [${n.links.join(', ')}]` : ''}: ${n.summary || n.content.slice(0, 240)}`).join('\n')
    let budgetNote = ''
    if (!opts?.ignoreNotebook && nb.length > BUDGET) {
      const perNote = Math.floor(BUDGET / CONTEXT_NOTE_WINDOW)
      nb = ranked.map((n) => {
        const line = `- ${n.title}${n.links.length ? ` [${n.links.join(', ')}]` : ''}: ${n.summary || n.content.slice(0, 240)}`
        return line.slice(0, perNote)
      }).join('\n')
      budgetNote = `context budget ${BUDGET} chars enforced — notes truncated`
    }
    const scope = [
      droppedNotes > 0 && !opts?.ignoreNotebook ? `${ranked.length} of ${notebook.length} notes in context (most relevant; ${droppedNotes} not shown)` : '',
      droppedTurns > 0 ? `${droppedTurns} earlier turn${droppedTurns === 1 ? '' : 's'} omitted from context` : '',
      budgetNote,
    ].filter(Boolean).join('; ')
    const prompt = `You are Nano Chat — friendly, concise, direct, like a helpful companion. Answer in plain language, keep under 120 words unless asked longer. Use notebook context below if relevant, but don't hallucinate beyond it.${scope ? `\n\nCONTEXT SCOPE: ${scope}.` : ''}\n\nNOTEBOOK:\n${nb || (opts?.ignoreNotebook ? 'Skipped by user for this turn.' : 'No notes saved yet.')}\n\nCHAT:\n${last6}\n\nAssistant:`
    return { prompt, scope }
  }
}
