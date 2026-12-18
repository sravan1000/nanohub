import type { ResolvedTheme, ThemePreference } from '../ports/IThemePreferences'

// Pure theme helpers (mirrors dateRange.ts): normalization fails closed
// to the dark first-run default, resolution is the only place 'system'
// becomes a concrete light/dark answer.
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark'

export function normalizeThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value
  return DEFAULT_THEME_PREFERENCE
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'light') return 'light'
  if (preference === 'dark') return 'dark'
  return systemDark ? 'dark' : 'light'
}
