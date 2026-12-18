import type { IStorageUsage, StorageUsageEntry } from '../../domain/ports/IStorageUsage'
import { groupStorageUsage } from '../../domain/services/storageUsage'

// CRIT-019 — adapter owns the localStorage scan so Settings stays pure
// (AGENTS §3). Best-effort: any throw (private mode, locked storage)
// yields empty groups rather than breaking the settings page.
export class LocalStorageUsage implements IStorageUsage {
  usage(): StorageUsageEntry[] {
    try {
      const raw: Array<{ key: string; valueLength: number }> = []
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i)
        if (!key || !key.startsWith('nano-hub:')) continue
        raw.push({ key, valueLength: localStorage.getItem(key)?.length ?? 0 })
      }
      return groupStorageUsage(raw)
    } catch {
      return groupStorageUsage([])
    }
  }
}
