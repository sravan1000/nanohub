export type Role = 'user' | 'assistant' | 'system'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string // ISO
}

export interface ChatSession {
  messages: ChatMessage[]
  updatedAt: string
}

export function createMessageId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function createUserMessage(content: string): ChatMessage {
  return {
    id: createMessageId(),
    role: 'user',
    content: content.trim(),
    createdAt: new Date().toISOString(),
  }
}

export function createAssistantMessage(content: string): ChatMessage {
  return {
    id: createMessageId(),
    role: 'assistant',
    content: content.trim(),
    createdAt: new Date().toISOString(),
  }
}
