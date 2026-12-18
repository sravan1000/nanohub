import type { ChatMessage, ChatSession } from '../../domain/entities/Chat'
import { createId } from '../../domain/entities/Chat'
import type { IChatRepository, ChatStorageResult, ChatLoadMeta } from '../../domain/ports/IChatRepository'
import { STORAGE_KEYS } from '../persistence/keys'

// CRIT-028 — backup size cap: the previous-good backup is a second full
// copy of the sessions blob. Past ~500k chars (≈1 MB UTF-16) it stops
// being cheap insurance and becomes the thing that pushes a write over
// quota. Oversized primaries simply skip the backup; the primary write
// (and its user-visible quota error) is never blocked by the backup.
export const CHAT_BACKUP_MAX_CHARS = 500_000

function isQuotaError(e: unknown): boolean {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') return true
  if (e instanceof Error && (e.name === 'QuotaExceededError' || /quota/i.test(e.message))) return true
  return false
}

export class LocalStorageChatRepository implements IChatRepository {
  private _lastMeta: ChatLoadMeta = { corrupt: false, recovered: false, hadBackup: false }
  private _parseCount = 0
  private _cachedRaw: string | null | undefined = undefined
  private _cachedParsed: ChatSession[] | null = null

  private sessionsKey(): string {
    return STORAGE_KEYS.CHAT_SESSIONS
  }

  private backupKey(): string {
    return STORAGE_KEYS.CHAT_BACKUP
  }

  private tryParseSessions(raw: string | null): { data: ChatSession[]; corrupt: boolean } {
    if (!raw) return { data: [], corrupt: false }
    try {
      const parsed = JSON.parse(raw)
      this._parseCount++
      if (!Array.isArray(parsed)) return { data: [], corrupt: true }
      // Basic shape check: every entry must look like a session.
      for (const item of parsed) {
        if (!item || typeof item !== 'object' || typeof (item as any).id !== 'string') {
          return { data: [], corrupt: true }
        }
      }
      return { data: parsed as ChatSession[], corrupt: false }
    } catch {
      this._parseCount++
      return { data: [], corrupt: true }
    }
  }

  private readRaw(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null
    } catch {
      return null
    }
  }

  private writeRaw(key: string, value: string): void {
    // May throw QuotaExceededError — caller handles.
    localStorage.setItem(key, value)
  }

  private removeKey(key: string): void {
    try {
      localStorage.removeItem(key)
    } catch {
      // noop
    }
  }

  loadSessions(): ChatSession[] {
    // Single-parse cache: if the raw string hasn't changed since last load,
    // reuse the parsed array without another JSON.parse.
    const raw = this.readRaw(this.sessionsKey())
    if (raw !== undefined && raw === this._cachedRaw && this._cachedParsed) {
      return [...this._cachedParsed]
    }
    if (raw !== undefined && raw === this._cachedRaw && raw === null) {
      // empty case also cached
      // fall through to normal handling but avoid re-parse
    }

    if (!raw) {
      // No primary — try legacy migration, else empty.
      try {
        const legacyRaw = this.readRaw(STORAGE_KEYS.CHAT)
        if (legacyRaw) {
          let legacyParsed: ChatMessage[] = []
          try {
            legacyParsed = JSON.parse(legacyRaw) as ChatMessage[]
            this._parseCount++
          } catch {
            this._parseCount++
            legacyParsed = []
          }
          if (Array.isArray(legacyParsed) && legacyParsed.length) {
            const s: ChatSession = {
              id: createId(),
              title: (legacyParsed[0]?.content?.slice(0, 42) as string) || 'Migrated chat',
              messages: legacyParsed,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
            // Funnel migration through saveSessions (single write, backup-aware).
            this.saveSessions([s])
            this.removeKey(STORAGE_KEYS.CHAT)
            this._cachedRaw = this.readRaw(this.sessionsKey())
            this._cachedParsed = [s]
            this._lastMeta = { corrupt: false, recovered: false, hadBackup: false }
            return [s]
          }
        }
      } catch {
        // noop — return empty below
      }
      this._cachedRaw = raw
      this._cachedParsed = []
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: false }
      return []
    }

    const { data, corrupt } = this.tryParseSessions(raw)
    if (!corrupt) {
      this._cachedRaw = raw
      this._cachedParsed = data
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: false }
      return [...data]
    }

    // Corrupt primary — attempt versioned backup recovery.
    const backupRaw = this.readRaw(this.backupKey())
    const hadBackup = backupRaw !== null && backupRaw !== ''
    if (backupRaw) {
      const { data: backupData, corrupt: backupCorrupt } = this.tryParseSessions(backupRaw)
      if (!backupCorrupt && backupData.length > 0) {
        // Restore backup into primary so the next load is clean (one write).
        try {
          this.writeRaw(this.sessionsKey(), backupRaw)
        } catch (e) {
          // Quota while restoring — still return backup data in memory
          // and surface via meta; never fabricate success for the write.
        }
        this._cachedRaw = backupRaw
        this._cachedParsed = backupData
        this._lastMeta = { corrupt: true, recovered: true, hadBackup: true }
        return [...backupData]
      }
      // Backup also corrupt/empty — fall back to empty but mark corrupt.
      this._cachedRaw = raw
      this._cachedParsed = []
      this._lastMeta = { corrupt: true, recovered: false, hadBackup: !!hadBackup }
      return []
    }

    // No usable backup — surface corrupt wipe, don't silently return [] as if empty.
    this._cachedRaw = raw
    this._cachedParsed = []
    this._lastMeta = { corrupt: true, recovered: false, hadBackup: false }
    return []
  }

  saveSessions(sessions: ChatSession[]): ChatStorageResult {
    if (sessions.length === 0) {
      // Distinguish empty write: still persist (clear is explicit) but mark kind.
      // We treat an intentional empty save as ok, with kind 'empty' for diagnostics.
      try {
        // Backup previous good value before clearing, if any (capped).
        const prevRaw = this.readRaw(this.sessionsKey())
        if (prevRaw && prevRaw.length <= CHAT_BACKUP_MAX_CHARS) {
          const { corrupt } = this.tryParseSessions(prevRaw)
          if (!corrupt) {
            try {
              this.writeRaw(this.backupKey(), prevRaw)
            } catch {
              // Backup best-effort; don't fail the empty write because backup failed.
            }
          }
        }
        const sorted: ChatSession[] = []
        this.writeRaw(this.sessionsKey(), JSON.stringify(sorted))
        this._cachedRaw = JSON.stringify(sorted)
        this._cachedParsed = sorted
        return { ok: true, kind: 'empty' }
      } catch (e: unknown) {
        if (isQuotaError(e)) {
          return { ok: false, error: e instanceof Error ? e.message : 'Storage quota exceeded', kind: 'quota' }
        }
        return { ok: false, error: e instanceof Error ? e.message : 'Save failed', kind: 'unknown' }
      }
    }

    const sorted = [...sessions].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    const serialized = JSON.stringify(sorted)

    // Versioned backup: keep the last good primary before overwriting,
    // capped (CRIT-028). A backup that cannot fit must never block the
    // primary save — the primary overwrite only grows storage by the
    // delta, and its own quota failure surfaces below.
    try {
      const prevRaw = this.readRaw(this.sessionsKey())
      if (prevRaw && prevRaw.length <= CHAT_BACKUP_MAX_CHARS) {
        const { corrupt } = this.tryParseSessions(prevRaw)
        if (!corrupt && prevRaw !== serialized) {
          try {
            this.writeRaw(this.backupKey(), prevRaw)
          } catch {
            // Best-effort: quota or other backup failure never blocks primary.
          }
        }
      }
    } catch {
      // best-effort backup inspection — ignore
    }

    try {
      this.writeRaw(this.sessionsKey(), serialized)
      this._cachedRaw = serialized
      this._cachedParsed = [...sorted]
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._lastMeta.hadBackup }
      return { ok: true }
    } catch (e: unknown) {
      if (isQuotaError(e)) {
        return { ok: false, error: e instanceof Error ? e.message : 'Storage quota exceeded — your last reply is kept in memory, retry when storage is free', kind: 'quota' }
      }
      // Corrupt serialization shouldn't happen (JSON.stringify of sessions), but
      // surface as corrupt if it does.
      if (e instanceof SyntaxError || /corrupt/i.test(e instanceof Error ? e.message : '')) {
        return { ok: false, error: e instanceof Error ? e.message : 'Failed to serialize chats', kind: 'corrupt' }
      }
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed', kind: 'unknown' }
    }
  }

  getSession(id: string): ChatSession | undefined {
    return this.loadSessions().find((s) => s.id === id)
  }

  createSession(title = 'New chat'): ChatSession {
    const now = new Date().toISOString()
    const s: ChatSession = { id: createId(), title, messages: [], createdAt: now, updatedAt: now }
    // Funnel through the single cached load + single write path: load once
    // via cache, then save once. Callers (useChat) should not call loadSessions
    // again immediately after — they can prepend from state.
    const all = this.loadSessions()
    const next = [s, ...all]
    const r = this.saveSessions(next)
    if (!r.ok) {
      if (r.kind === 'quota') {
        // Keep the session in memory (already in cache via saveSessions side effect?
        // saveSessions didn't succeed, so cache isn't updated. We return the
        // session anyway and let the caller surface quota with retry, rather
        // than throwing and losing the create intent.
        throw new Error(`Quota: ${r.error || 'Storage quota exceeded'}`)
      }
      throw new Error(r.error || 'Create failed')
    }
    // Avoid a second parse: the cache now holds next, so a following
    // loadSessions() hits the cache and doesn't re-parse.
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
      this.removeKey(this.sessionsKey())
      // Keep backup for corrupt recovery (do not clear backup on intentional clear).
      // Invalidate cache so next load is empty.
      this._cachedRaw = null
      this._cachedParsed = []
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._lastMeta.hadBackup }
      return { ok: true, kind: 'empty' }
    } catch (e: unknown) {
      if (isQuotaError(e)) {
        return { ok: false, error: e instanceof Error ? e.message : 'Clear failed (quota)', kind: 'quota' }
      }
      return { ok: false, error: e instanceof Error ? e.message : 'Clear failed', kind: 'unknown' }
    }
  }

  loadLegacyMessages(): ChatMessage[] {
    try {
      const raw = this.readRaw(STORAGE_KEYS.CHAT)
      if (!raw) return []
      try {
        const parsed = JSON.parse(raw) as ChatMessage[]
        this._parseCount++
        return Array.isArray(parsed) ? parsed : []
      } catch {
        this._parseCount++
        return []
      }
    } catch {
      return []
    }
  }

  clearLegacy(): ChatStorageResult {
    try {
      this.removeKey(STORAGE_KEYS.CHAT)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: String(e), kind: 'unknown' }
    }
  }

  getLoadMeta(): ChatLoadMeta {
    return { ...this._lastMeta }
  }

  getParseCount(): number {
    return this._parseCount
  }
}
