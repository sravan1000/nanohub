import type { ChatMessage } from '../../domain/entities/Chat'
import type { IChatRepository, ChatStorageResult } from '../../domain/ports/IChatRepository'
import { STORAGE_KEYS } from '../persistence/keys'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

export class LocalStorageChatRepository implements IChatRepository {
  loadMessages(): ChatMessage[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CHAT)
      return safeParse<ChatMessage[]>(raw, [])
    } catch {
      return []
    }
  }

  saveMessages(messages: ChatMessage[]): ChatStorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.CHAT, JSON.stringify(messages))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed' }
    }
  }

  clearMessages(): ChatStorageResult {
    try {
      localStorage.removeItem(STORAGE_KEYS.CHAT)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Clear failed' }
    }
  }
}
