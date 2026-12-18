import type { IThemePreferences, ThemePreference } from '../../domain/ports/IThemePreferences'
import { DEFAULT_THEME_PREFERENCE, normalizeThemePreference } from '../../domain/services/theme'
import { STORAGE_KEYS } from '../persistence/keys'

// Owns the theme localStorage key so presentation stays pure (AGENTS §3).
// The same key string is read by the pre-paint boot script in index.html.
export class LocalStorageTheme implements IThemePreferences {
  load(): ThemePreference {
    try {
      return normalizeThemePreference(localStorage.getItem(STORAGE_KEYS.THEME))
    } catch {
      return DEFAULT_THEME_PREFERENCE
    }
  }

  save(preference: ThemePreference): void {
    try {
      localStorage.setItem(STORAGE_KEYS.THEME, preference)
    } catch {
      // private mode — the choice just won't persist
    }
  }
}
