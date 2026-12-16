import type { ITabRailPreferences } from '../../domain/ports/ITabRailPreferences'

// ENG-029 — adapter owns tab-rail localStorage keys so presentation
// stays pure (AGENTS §3).
export class LocalStorageTabRail implements ITabRailPreferences {
  loadCollapsed(storageId: string): boolean | null {
    try {
      const saved = localStorage.getItem(`nano-hub:tabrail:${storageId}`)
      return saved === null ? null : saved === '1'
    } catch {
      return null
    }
  }

  saveCollapsed(storageId: string, collapsed: boolean): void {
    try {
      localStorage.setItem(`nano-hub:tabrail:${storageId}`, collapsed ? '1' : '0')
    } catch {
      // private mode — collapse just won't persist
    }
  }
}
