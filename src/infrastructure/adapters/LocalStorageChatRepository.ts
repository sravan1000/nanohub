import type { ChatMessage, ChatSession } from '../../domain/entities/Chat'
import { createId } from '../../domain/entities/Chat'
import type { IChatRepository, ChatStorageResult } from '../../domain/ports/IChatRepository'
import { STORAGE_KEYS } from '../persistence/keys'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

function sessionsKey(): string {
  return (STORAGE_KEYS as any).CHAT_SESSIONS || 'nano-hub:chat:sessions:v1'
}

export class LocalStorageChatRepository implements IChatRepository {
  loadSessions(): ChatSession[] {
    try {
      const raw = localStorage.getItem(sessionsKey())
      if (raw) return safeParse<ChatSession[]>(raw, [])
      // migrate legacy single chat (nano-hub:chat:v1)
      const legacy = safeParse<ChatMessage[]>(localStorage.getItem(STORAGE_KEYS.CHAT), [])
      if (legacy.length) {
        const s: ChatSession = {
          id: createId(),
          title: legacy[0]?.content?.slice(0, 42) || 'Migrated chat',
          messages: legacy,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        this.saveSessions([s])
        localStorage.removeItem(STORAGE_KEYS.CHAT)
        return [s]
      }
      return []
    } catch {
      return []
    }
  }

  saveSessions(sessions: ChatSession[]): ChatStorageResult {
    try {
      const sorted = [...sessions].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      localStorage.setItem(sessionsKey(), JSON.stringify(sorted))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed' }
    }
  }

  getSession(id: string): ChatSession | undefined {
    return this.loadSessions().find((s) => s.id === id)
  }

  createSession(title = 'New chat'): ChatSession {
    const now = new Date().toISOString()
    const s: ChatSession = { id: createId(), title, messages: [], createdAt: now, updatedAt: now }
    const all = this.loadSessions()
    const next = [s, ...all]
    const r = this.saveSessions(next)
    if (!r.ok) throw new Error(r.error || 'Create failed')
    return s
  }

  renameSession(id: string, title: string): ChatStorageResult {
    const next = this.loadSessions().map((s) => (s.id === id ? { ...s, title: title.trim() || s.title, updatedAt: new Date().toISOString() } : s))
    return this.saveSessions(next)
  }

  deleteSession(id: string): ChatStorageResult {
    const next = this.loadSessions().filter((s) => s.id !== id)
    return this.saveSessions(next)
  }

  clearAll(): ChatStorageResult {
    try {
      localStorage.removeItem(sessionsKey())
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Clear failed' }
    }
  }

  loadLegacyMessages(): ChatMessage[] {
    try { return safeParse<ChatMessage[]>(localStorage.getItem(STORAGE_KEYS.CHAT), []) } catch { return [] }
  }

  clearLegacy(): ChatStorageResult {
    try { localStorage.removeItem(STORAGE_KEYS.CHAT); return { ok: true } } catch (e: unknown) { return { ok: false, error: String(e) } }
  }
}
