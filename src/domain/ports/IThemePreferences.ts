export type ThemePreference = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

// Appearance preference behind a port so presentation never touches
// localStorage directly (AGENTS §3). The user picks light/dark/system
// in settings; the choice applies to the hub and every app.
export interface IThemePreferences {
  load(): ThemePreference
  save(preference: ThemePreference): void
}
