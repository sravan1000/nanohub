export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  pinned?: boolean
}

export interface ChatSession {
  id: string
  title: string // derived from first user message, truncated
  messages: ChatMessage[]
  createdAt: string
  updatedAt: string
}

export function createId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function createUserMessage(content: string): ChatMessage {
  return { id: createId(), role: 'user', content: content.trim(), createdAt: new Date().toISOString() }
}

export function createAssistantMessage(content: string): ChatMessage {
  return { id: createId(), role: 'assistant', content: content.trim(), createdAt: new Date().toISOString() }
}

export function makeSessionTitle(firstText: string): string {
  const t = firstText.trim().replace(/\s+/g, ' ')
  if (!t) return 'New chat'
  return t.length > 42 ? t.slice(0, 42) + '…' : t
}
