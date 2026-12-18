import type { StorageUsageEntry } from '../ports/IStorageUsage'

// CRIT-006/019/028 — the decided ceiling stance: collections stay
// single-blob localStorage keys (no per-entity keys), but the user can
// see how much space each app takes against the typical ~5 MB browser
// quota, and chat backups stop copying past a size cap. Browsers give
// roughly 5 MB per origin (varies); sizes are counted in UTF-16 code
// units (×2 bytes) the way browsers charge them.
export const STORAGE_QUOTA_BYTES = 5 * 1024 * 1024

const GROUPS: Array<{ id: StorageUsageEntry['id']; label: string; match: (key: string) => boolean }> = [
  { id: 'notebook', label: 'notebook', match: (k) => k.includes(':journal') },
  { id: 'chat', label: 'chat', match: (k) => k.includes(':chat') },
  { id: 'summary', label: 'summary', match: (k) => k.includes(':summary') },
  // The export board still stores under its birth name (`:video:v1`).
  { id: 'export', label: 'export', match: (k) => k.includes(':video') || k.includes(':export') },
  { id: 'other', label: 'settings & other', match: () => true },
]

/** Group raw `nano-hub:` key sizes per collection. Always returns all
 *  five groups (0 when absent), largest first. */
export function groupStorageUsage(raw: Array<{ key: string; valueLength: number }>): StorageUsageEntry[] {
  const totals = new Map<StorageUsageEntry['id'], number>(GROUPS.map((g) => [g.id, 0]))
  for (const { key, valueLength } of raw) {
    const group = GROUPS.find((g) => g.match(key)) ?? GROUPS[GROUPS.length - 1]!
    totals.set(group.id, (totals.get(group.id) ?? 0) + (key.length + valueLength) * 2)
  }
  return GROUPS.map((g) => ({ id: g.id, label: g.label, bytes: totals.get(g.id) ?? 0 }))
    .sort((a, b) => b.bytes - a.bytes)
}

export function summarizeStorageUsage(entries: StorageUsageEntry[]): { totalBytes: number; percent: number } {
  const totalBytes = entries.reduce((sum, e) => sum + e.bytes, 0)
  const percent = Math.min(100, Math.round((totalBytes / STORAGE_QUOTA_BYTES) * 100))
  return { totalBytes, percent }
}

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
