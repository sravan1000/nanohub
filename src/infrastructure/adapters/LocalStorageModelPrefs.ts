import type { IModelPreferences } from '../../domain/ports/IModelPreferences'
import { STORAGE_KEYS } from '../persistence/keys'

// Owns the selected-model localStorage key so presentation stays pure
// (AGENTS §3).
export class LocalStorageModelPrefs implements IModelPreferences {
  loadSelected(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEYS.MODEL)
    } catch {
      return null
    }
  }

  saveSelected(id: string): void {
    try {
      localStorage.setItem(STORAGE_KEYS.MODEL, id)
    } catch {
      // private mode — the selection just won't persist
    }
  }
}
