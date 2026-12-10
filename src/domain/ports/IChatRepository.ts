import type { ChatMessage, ChatSession } from '../entities/Chat'

export type ChatStorageKind = 'quota' | 'corrupt' | 'empty' | 'validation' | 'unknown'

export interface ChatStorageResult {
  ok: boolean
  error?: string
  kind?: ChatStorageKind
}

export interface ChatLoadMeta {
  corrupt: boolean
  recovered: boolean
  hadBackup: boolean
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
  /** Last load diagnostic — set by loadSessions() when JSON was corrupt. */
  getLoadMeta(): ChatLoadMeta
  /** Number of JSON.parse calls for sessions in this instance (for single-parse pin). */
  getParseCount?(): number
}
