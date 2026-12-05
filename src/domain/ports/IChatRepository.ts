import type { ChatMessage } from '../entities/Chat'

export interface ChatStorageResult {
  ok: boolean
  error?: string
}

export interface IChatRepository {
  loadMessages(): ChatMessage[]
  saveMessages(messages: ChatMessage[]): ChatStorageResult
  clearMessages(): ChatStorageResult
}
