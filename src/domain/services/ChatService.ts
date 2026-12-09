import type { IChatRepository } from '../ports/IChatRepository'
import type { INanoService } from '../ports/INanoService'
import type { ChatMessage, ChatSession } from '../entities/Chat'
import type { JournalEntry } from '../entities/JournalEntry'
import { createAssistantMessage, createUserMessage, makeSessionTitle } from '../entities/Chat'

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

  ensureFirstSession(): ChatSession {
    const sessions = this.loadSessions()
    if (sessions.length) return sessions[0]!
    return this.repo.createSession('New chat')
  }

  async sendInSession(sessionId: string, userText: string, notebook: JournalEntry[]): Promise<{ session: ChatSession; userMsg: ChatMessage; assistantMsg: ChatMessage; fallback: boolean }> {
    const sessions = this.loadSessions()
    const idx = sessions.findIndex((s) => s.id === sessionId)
    if (idx === -1) throw new Error('Session not found')
    const session = sessions[idx]!
    const userMsg = createUserMessage(userText)
    const history = [...session.messages, userMsg]

    const promptContext = this.buildContext(history, notebook)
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

  private buildContext(history: ChatMessage[], notebook: JournalEntry[]): string {
    const last6 = history.slice(-6).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')
    const nb = notebook.slice(-8).map((n) => `- ${n.title}${n.link ? ` [${n.link}]` : ''}: ${n.summary || n.content.slice(0, 240)}`).join('\n')
    return `You are Nano Chat — friendly, concise, direct, like a helpful companion. Answer in plain language, keep under 120 words unless asked longer. Use notebook context below if relevant, but don't hallucinate beyond it.\n\nNOTEBOOK:\n${nb || 'No notes saved yet.'}\n\nCHAT:\n${last6}\n\nAssistant:`
  }
}
