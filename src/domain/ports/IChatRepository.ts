import type { ChatMessage, ChatSession } from '../entities/Chat'

export interface ChatStorageResult {
  ok: boolean
  error?: string
}

export interface IChatRepository {
  loadSessions(): ChatSession[]
  saveSessions(sessions: ChatSession[]): ChatStorageResult
  getSession(id: string): ChatSession | undefined
  createSession(title?: string): ChatSession
  renameSession(id: string, title: string): ChatStorageResult
  deleteSession(id: string): ChatStorageResult
  clearAll(): ChatStorageResult
  // legacy single-chat compat (migrates to sessions on load)
  loadLegacyMessages(): ChatMessage[]
  clearLegacy(): ChatStorageResult
}
