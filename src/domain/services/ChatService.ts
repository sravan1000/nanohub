import type { IChatRepository } from '../ports/IChatRepository'
import type { INanoService } from '../ports/INanoService'
import type { ChatMessage, ChatSession } from '../entities/Chat'
import type { JournalEntry } from '../entities/JournalEntry'
import { createAssistantMessage, createUserMessage, makeSessionTitle } from '../entities/Chat'

// Windowing for the model prompt: only the most recent context is sent, so
// long chats/old notes silently fall out of context. Truncation is reported
// in the prompt (see buildContext) rather than hidden.
export const CONTEXT_NOTE_WINDOW = 8
export const CONTEXT_MESSAGE_WINDOW = 6

export class ChatService {
  constructor(
    private readonly repo: IChatRepository,
    private readonly nano: INanoService,
  ) {}

  loadSessions(): ChatSession[] { return this.repo.loadSessions() }
  getSession(id: string): ChatSession | undefined { return this.repo.getSession(id) }
  createSession(title = 'New chat'): ChatSession { return this.repo.createSession(title) }
  renameSession(id: string, title: string) { return this.repo.renameSession(id, title) }
  deleteSession(id: string) { return this.repo.deleteSession(id) }
  clearAll() { return this.repo.clearAll() }

  async sendInSession(sessionId: string, userText: string, notebook: JournalEntry[], opts?: { ignoreNotebook?: boolean }): Promise<{ session: ChatSession; userMsg: ChatMessage; assistantMsg: ChatMessage; fallback: boolean }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const userMsg = createUserMessage(userText)
    const history = [...session.messages, userMsg]

    const promptContext = this.buildContext(history, notebook, opts)
    let assistantText = ''
    let fallback = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      assistantText = `On-device Nano isn't downloaded yet — I'm mirroring your message: "${userText.slice(0, 140)}". Enable Gemini Nano at chrome://flags for real answers, or your notebook will be used once Nano is ready.`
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
    if (!r.ok) throw new Error(r.error || 'Save failed')
    return { session: updated, userMsg, assistantMsg, fallback }
  }

  async editLastUserAndResend(sessionId: string, newText: string, notebook: JournalEntry[], opts?: { ignoreNotebook?: boolean }): Promise<{ session: ChatSession; fallback: boolean }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    let userIdx = -1
    for (let i = session.messages.length - 1; i >= 0; i--) {
      const m = session.messages[i]
      if (m && m.role === 'user') { userIdx = i; break }
    }
    if (userIdx === -1) throw new Error('No user message to edit')
    const truncated = session.messages.slice(0, userIdx)
    const editedUser = { ...session.messages[userIdx]!, content: newText.trim() || session.messages[userIdx]!.content, updatedAt: new Date().toISOString() }
    const history = [...truncated, editedUser]
    const promptContext = this.buildContext(history, notebook, opts)
    let assistantText = ''
    let fallback = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      assistantText = `On-device Nano isn't downloaded yet — I'm mirroring your message: "${newText.slice(0, 140)}". Enable Gemini Nano at chrome://flags for real answers, or your notebook will be used once Nano is ready.`
      fallback = true
    }
    const updated: ChatSession = {
      ...session,
      messages: [...history, createAssistantMessage(assistantText)],
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    if (!r.ok) throw new Error(r.error || 'Save failed')
    return { session: updated, fallback }
  }

  async regenerateLast(sessionId: string, notebook: JournalEntry[]): Promise<{ session: ChatSession; fallback: boolean }> {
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
    const userText = session.messages[userIdx]!.content
    const promptContext = this.buildContext(history, notebook)
    let assistantText = ''
    let fallback = false
    try {
      assistantText = await this.nano.prompt(promptContext)
    } catch {
      assistantText = `On-device Nano isn't downloaded yet — I'm mirroring your message: "${userText.slice(0, 140)}". Enable Gemini Nano at chrome://flags for real answers, or your notebook will be used once Nano is ready.`
      fallback = true
    }
    const updated: ChatSession = {
      ...session,
      messages: [...history, createAssistantMessage(assistantText)],
      updatedAt: new Date().toISOString(),
    }
    const nextAll = sessions.map((s) => (s.id === sessionId ? updated : s))
    const r = this.repo.saveSessions(nextAll)
    if (!r.ok) throw new Error(r.error || 'Save failed')
    return { session: updated, fallback }
  }

  private buildContext(history: ChatMessage[], notebook: JournalEntry[], opts?: { ignoreNotebook?: boolean }): string {
    const last6 = history.slice(-CONTEXT_MESSAGE_WINDOW).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')
    const droppedNotes = Math.max(0, notebook.length - CONTEXT_NOTE_WINDOW)
    const droppedTurns = Math.max(0, history.length - CONTEXT_MESSAGE_WINDOW)
    const nb = opts?.ignoreNotebook
      ? ''
      : notebook.slice(-CONTEXT_NOTE_WINDOW).map((n) => `- ${n.title}${n.links.length ? ` [${n.links.join(', ')}]` : ''}: ${n.summary || n.content.slice(0, 240)}`).join('\n')
    const scope = [
      droppedNotes > 0 && !opts?.ignoreNotebook ? `${droppedNotes} older note${droppedNotes === 1 ? '' : 's'} omitted from context` : '',
      droppedTurns > 0 ? `${droppedTurns} earlier turn${droppedTurns === 1 ? '' : 's'} omitted from context` : '',
    ].filter(Boolean).join('; ')
    return `You are Nano Chat — friendly, concise, direct, like a helpful companion. Answer in plain language, keep under 120 words unless asked longer. Use notebook context below if relevant, but don't hallucinate beyond it.${scope ? `\n\nCONTEXT SCOPE: ${scope}.` : ''}\n\nNOTEBOOK:\n${nb || (opts?.ignoreNotebook ? 'Skipped by user for this turn.' : 'No notes saved yet.')}\n\nCHAT:\n${last6}\n\nAssistant:`
  }
}
