import type { INavPreferences, NavPosition } from '../../domain/ports/INavPreferences'
import { DEFAULT_NAV_POSITION, normalizeNavPosition } from '../../domain/services/navPosition'
import { STORAGE_KEYS } from '../persistence/keys'

// Owns the nav-position localStorage key so presentation stays pure
// (AGENTS §3), mirroring LocalStorageTheme.
export class LocalStorageNav implements INavPreferences {
  load(): NavPosition {
    try {
      return normalizeNavPosition(localStorage.getItem(STORAGE_KEYS.NAV))
    } catch {
      return DEFAULT_NAV_POSITION
    }
  }

  save(position: NavPosition): void {
    try {
      localStorage.setItem(STORAGE_KEYS.NAV, position)
    } catch {
      // private mode — the choice just won't persist
    }
  }
}
