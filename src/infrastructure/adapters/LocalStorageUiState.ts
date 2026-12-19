import type { IUiStatePreferences, UiState } from '../../domain/ports/IUiStatePreferences'
import { STORAGE_KEYS } from '../persistence/keys'

function isUiState(value: unknown): value is UiState {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/** CRIT-039 — one merged place-keeping slot (`nano-hub:ui:v1`).
 *  Corrupt/non-object saves fail closed to an empty state. */
export class LocalStorageUiState implements IUiStatePreferences {
  loadUiState(): UiState {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.UI_STATE)
      if (!raw) return {}
      const parsed = JSON.parse(raw) as unknown
      return isUiState(parsed) ? parsed : {}
    } catch {
      return {}
    }
  }

  saveUiState(patch: Partial<UiState>): boolean {
    try {
      const merged = { ...this.loadUiState(), ...patch }
      localStorage.setItem(STORAGE_KEYS.UI_STATE, JSON.stringify(merged))
      return true
    } catch {
      // private mode / quota — reported as false; place-keeping callers
      // may ignore it, user-action callers surface it (ENG-036).
      return false
    }
  }
}
