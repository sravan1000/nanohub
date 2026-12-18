import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { CssBaseline, ThemeProvider as MuiThemeProvider } from '@mui/material'
import { getContainer } from '../../application/container'
import { createAppTheme } from '../theme/appTheme'
import { resolveTheme } from '../../domain/services/theme'
import type { ResolvedTheme, ThemePreference } from '../../domain/ports/IThemePreferences'

export interface ThemeState {
  preference: ThemePreference
  resolved: ResolvedTheme
  setPreference: (preference: ThemePreference) => void
}

// Safe outside a provider (component tests): system preference, no-op setter.
const ThemeContext = createContext<ThemeState>({
  preference: 'system',
  resolved: 'light',
  setPreference: () => {},
})

export function useTheme(): ThemeState {
  return useContext(ThemeContext)
}

function systemDarkNow(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  } catch {
    return false
  }
}

function loadPreference(): ThemePreference {
  try {
    return getContainer().themePrefs.load()
  } catch {
    return 'system'
  }
}

/**
 * Owns the appearance choice: reads the saved preference through the
 * themePrefs port, resolves 'system' against the OS scheme (live), and
 * stamps data-theme on <html> so every app restyles at once. The boot
 * script in index.html sets the same attribute before first paint.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(loadPreference)
  const [systemDark, setSystemDark] = useState<boolean>(systemDarkNow)

  useEffect(() => {
    let mql: MediaQueryList | null = null
    try {
      mql = window.matchMedia('(prefers-color-scheme: dark)')
      const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches)
      mql.addEventListener('change', onChange)
      return () => mql?.removeEventListener('change', onChange)
    } catch {
      return undefined
    }
  }, [])

  // CRIT-030 — another tab's appearance choice syncs here via `storage`
  // (fires only in non-writer tabs); re-read through the port.
  useEffect(() => {
    const onStorage = () => setPreferenceState(loadPreference())
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const resolved = resolveTheme(preference, systemDark)

  useEffect(() => {
    document.documentElement.dataset.theme = resolved
    // Keep browser chrome (theme-color) in step with the chosen theme.
    const hex = resolved === 'dark' ? '#161613' : '#e9e8e1'
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', hex))
  }, [resolved])

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next)
    try {
      getContainer().themePrefs.save(next)
    } catch {
      // private mode — choice applies now, just won't persist
    }
  }, [])

  const muiTheme = useMemo(() => createAppTheme(resolved), [resolved])

  return (
    <ThemeContext.Provider value={{ preference, resolved, setPreference }}>
      <MuiThemeProvider theme={muiTheme}>
        <CssBaseline enableColorScheme />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  )
}
