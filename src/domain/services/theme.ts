import type { ResolvedTheme, ThemePreference } from '../ports/IThemePreferences'

// Pure theme helpers (mirrors dateRange.ts): normalization fails closed
// to 'system', resolution is the only place 'system' becomes a concrete
// light/dark answer.
export function normalizeThemePreference(value: string | null | undefined): ThemePreference {
  if (value === 'light' || value === 'dark' || value === 'system') return value
  return 'system'
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'light') return 'light'
  if (preference === 'dark') return 'dark'
  return systemDark ? 'dark' : 'light'
}
