import type { IChatRepository } from '../ports/IChatRepository'
import type { INanoService } from '../ports/INanoService'
import type { ChatMessage } from '../entities/Chat'
import type { JournalEntry } from '../entities/JournalEntry'
import { createAssistantMessage, createUserMessage } from '../entities/Chat'

export class ChatService {
  constructor(
    private readonly chatRepo: IChatRepository,
    private readonly nano: INanoService,
  ) {}

  loadMessages(): ChatMessage[] {
    return this.chatRepo.loadMessages()
  }

  saveMessages(messages: ChatMessage[]): ChatMessage[] {
    const r = this.chatRepo.saveMessages(messages)
    if (!r.ok) throw new Error(r.error || 'Save failed')
    return messages
  }

  clear(): void {
    this.chatRepo.clearMessages()
  }

  async send(userText: string, notebook: JournalEntry[]): Promise<{ userMsg: ChatMessage; assistantMsg: ChatMessage; messages: ChatMessage[]; fallback: boolean }> {
    const userMsg = createUserMessage(userText)
    const history = [...this.loadMessages(), userMsg]

    const promptContext = this.buildContext(history, notebook)
    let assistantText = ''
    let fallback = false
    try {
      const res = await this.nano.prompt(promptContext)
      assistantText = res
    } catch {
      // Fallback to simple echo — helps when Nano is not downloaded yet
      const last = history[history.length - 1]
      assistantText = `On this device, Nano isn't downloaded yet — so I'm just mirroring: "${last.content.slice(0, 140)}". Enable Gemini Nano at chrome://flags for real answers, or your notebook (Sources) will be used once Nano is ready.`
      fallback = true
    }
    const assistantMsg = createAssistantMessage(assistantText)
    const updated = [...history, assistantMsg]
    this.saveMessages(updated)
    return { userMsg, assistantMsg, messages: updated, fallback }
  }

  private buildContext(history: ChatMessage[], notebook: JournalEntry[]): string {
    const last6 = history.slice(-6).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n')

    const nbContext = notebook
      .slice(-8)
      .map((n) => `- ${n.title}${n.link ? ` [${n.link}]` : ''}: ${n.summary || n.content.slice(0, 240)}`)
      .join('\n')

    return `You are Nano Chat — friendly, concise, direct, like a helpful companion. Answer in plain language, keep under 120 words unless asked longer. Use notebook context below if relevant, but don't hallucinate beyond it.\n\nNOTEBOOK CONTEXT (only if relevant):\n${nbContext || 'No notes saved yet.'}\n\nCHAT:\n${last6}\n\nAssistant:`
  }
}
