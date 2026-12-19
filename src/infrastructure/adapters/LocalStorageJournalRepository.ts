import { safeImportLinks, toJournalEntry, type CreateJournalEntryInput, type JournalEntry } from '../../domain/entities/JournalEntry'
import type { IJournalRepository, JournalLoadMeta, SaveResult, StorageResult } from '../../domain/ports/IJournalRepository'
import { STORAGE_KEYS } from '../persistence/keys'

function isQuotaError(e: unknown): boolean {
  if (e instanceof DOMException && e.name === 'QuotaExceededError') return true
  if (e instanceof Error && (e.name === 'QuotaExceededError' || /quota/i.test(e.message))) return true
  return false
}

/** Older saves used a single `link?: string` field — fold it into `links` on read.
 *  CRIT-033 — `mood`/`collection` were carried in every blob but set by
 *  no UI; strip them on read so old saves migrate cleanly.
 *  FEAT-032 — `history` is a live field again (previous-version snapshots
 *  written by JournalService.updateEntry and restored from detail), so it
 *  is sanitized instead of stripped: keep shape-valid items, cap 5. */
function sanitizeHistory(raw: unknown): JournalEntry['history'] {
  if (!Array.isArray(raw)) return undefined
  const out: NonNullable<JournalEntry['history']> = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const h = item as Record<string, unknown>
    if (typeof h.at !== 'string' || typeof h.content !== 'string') continue
    out.push({ at: h.at, content: h.content, summary: typeof h.summary === 'string' ? h.summary : '' })
    if (out.length >= 5) break
  }
  return out.length ? out : undefined
}

function migrateLinks(entries: (JournalEntry & { link?: string; history?: unknown; mood?: unknown; collection?: unknown })[]): JournalEntry[] {
  return entries.map(({ link, history, mood: _mood, collection: _collection, ...e }) => {
    const rawLinks = Array.isArray(e.links) ? e.links : link ? [link] : []
    return {
      ...e,
      // Stored blobs are untrusted input for the href render path: only
      // parseable http(s) links survive a load (CRIT-046 allowlist), so a
      // legacy or hand-edited `javascript:`/`data:` link can never become
      // a clickable href. Non-string junk is dropped first.
      links: safeImportLinks(rawLinks.filter((l): l is string => typeof l === 'string')),
      history: sanitizeHistory(history),
    }
  })
}

/** A stored entry must at least carry a string id + string content to
 *  survive a load; anything else is salvaged away (CRIT-025). */
function isEntryShape(value: unknown): value is JournalEntry & { link?: string } {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as JournalEntry).id === 'string' &&
    (value as JournalEntry).id !== '' &&
    typeof (value as JournalEntry).content === 'string'
  )
}

export class LocalStorageJournalRepository implements IJournalRepository {
  private _lastMeta: JournalLoadMeta = { corrupt: false, recovered: false, hadBackup: false }
  private _hadBackup = false

  /** Parse a raw blob: corrupt = unparseable or not an array. A parseable
   *  array salvages shape-valid entries (legacy `link` folded in). */
  private tryParseEntries(raw: string | null): { data: JournalEntry[]; corrupt: boolean } {
    if (raw === null) return { data: [], corrupt: false }
    try {
      const parsed = JSON.parse(raw) as unknown
      if (!Array.isArray(parsed)) return { data: [], corrupt: true }
      return { data: migrateLinks(parsed.filter(isEntryShape)), corrupt: false }
    } catch {
      return { data: [], corrupt: true }
    }
  }

  // CRIT-025 — corrupt primaries recover from the last-good backup instead
  // of silently rendering as an empty notebook (chat parity). A missing
  // primary is a legitimately empty notebook (e.g. after clear-all) and
  // never resurrects the backup.
  loadEntries(): JournalEntry[] {
    let raw: string | null
    try {
      raw = localStorage.getItem(STORAGE_KEYS.ENTRIES)
    } catch {
      return []
    }
    if (raw === null) {
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._hadBackup }
      return []
    }
    const primary = this.tryParseEntries(raw)
    if (!primary.corrupt) {
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._hadBackup }
      return primary.data
    }
    let backupRaw: string | null = null
    try {
      backupRaw = localStorage.getItem(STORAGE_KEYS.JOURNAL_BACKUP)
    } catch {
      backupRaw = null
    }
    this._hadBackup = backupRaw !== null && backupRaw !== ''
    if (backupRaw) {
      const backup = this.tryParseEntries(backupRaw)
      if (!backup.corrupt && backup.data.length > 0) {
        try {
          localStorage.setItem(STORAGE_KEYS.ENTRIES, backupRaw)
        } catch {
          // Quota while restoring — still return the backup data in memory.
        }
        this._lastMeta = { corrupt: true, recovered: true, hadBackup: true }
        return backup.data
      }
    }
    this._lastMeta = { corrupt: true, recovered: false, hadBackup: this._hadBackup }
    return []
  }

  getLoadMeta(): JournalLoadMeta {
    return { ...this._lastMeta }
  }

  saveEntries(entries: JournalEntry[]): StorageResult {
    const serialized = JSON.stringify(entries)
    try {
      // Keep the last good primary as the backup before overwriting —
      // only a shape-valid previous value qualifies.
      const prevRaw = localStorage.getItem(STORAGE_KEYS.ENTRIES)
      if (prevRaw !== null && prevRaw !== serialized && !this.tryParseEntries(prevRaw).corrupt) {
        try {
          localStorage.setItem(STORAGE_KEYS.JOURNAL_BACKUP, prevRaw)
          this._hadBackup = true
        } catch (backupErr) {
          if (isQuotaError(backupErr)) {
            return { ok: false, error: backupErr instanceof Error ? backupErr.message : 'Storage quota exceeded' }
          }
          // Non-quota backup failure shouldn't block the primary write.
        }
      }
      localStorage.setItem(STORAGE_KEYS.ENTRIES, serialized)
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._hadBackup }
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  addEntry(input: CreateJournalEntryInput): SaveResult<JournalEntry> {
    const entries = this.loadEntries()
    const record = toJournalEntry(input)
    const updated = [record, ...entries]
    const result = this.saveEntries(updated)
    return { data: record, entries: updated, result }
  }

  deleteEntry(id: string): SaveResult<void> {
    const entries = this.loadEntries().filter((e) => e.id !== id)
    const result = this.saveEntries(entries)
    return { entries, result }
  }

  updateEntry(id: string, patch: Partial<JournalEntry>): SaveResult<void> {
    const entries = this.loadEntries().map((e) =>
      e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e,
    )
    const result = this.saveEntries(entries)
    return { entries, result }
  }

  // Drop entries + the half-written draft, or the next fresh add box
  // rehydrates the pre-clear draft (PROD-033).
  clearAll(): StorageResult {
    try {
      localStorage.removeItem(STORAGE_KEYS.ENTRIES)
      localStorage.removeItem(STORAGE_KEYS.DRAFT)
      // Backup deliberately survives an intentional clear (chat parity):
      // it only ever resurfaces if a later primary is present-but-corrupt.
      this._lastMeta = { corrupt: false, recovered: false, hadBackup: this._hadBackup }
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  loadDraft(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.DRAFT) ?? ''
    } catch {
      return ''
    }
  }

  saveDraft(draft: string): StorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.DRAFT, draft)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  clearDraft(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT)
    } catch {
      // noop
    }
  }
}
