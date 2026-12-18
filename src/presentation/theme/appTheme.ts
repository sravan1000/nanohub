import { createTheme, type Theme } from '@mui/material/styles'

// THE theme plug point: one factory turns the resolved light/dark choice
// into the MUI theme every component shares. Swap palettes/components here
// and the whole app follows. Hexes mirror the --bg/--surface/--text tokens
// in index.css (still used by not-yet-migrated app-body CSS) — keep in sync.
export type AppThemeMode = 'light' | 'dark'

const LIGHT = {
  primary: '#161617',
  onPrimary: '#ffffff',
  bg: '#f4f4f2',
  paper: '#ffffff',
  ink: '#161617',
  ink2: '#3f4145',
  ink3: '#6f7176',
  divider: '#e4e4e0',
  error: '#d92d20',
  warning: '#b45309',
  success: '#1e7d46',
  hover: 'rgba(22, 22, 23, 0.06)',
  selected: 'rgba(22, 22, 23, 0.10)',
  well: '#ececea',
}

const DARK = {
  primary: '#f4f4f2',
  onPrimary: '#161617',
  bg: '#111112',
  paper: '#1c1c1e',
  ink: '#f4f4f2',
  ink2: '#c9c9c7',
  ink3: '#9a9a97',
  divider: '#2e2e30',
  error: '#f28b82',
  warning: '#f5d76e',
  success: '#69b57f',
  hover: 'rgba(244, 244, 242, 0.08)',
  selected: 'rgba(244, 244, 242, 0.14)',
  well: '#262628',
}

const cache = new Map<AppThemeMode, Theme>()

export function createAppTheme(mode: AppThemeMode): Theme {
  const cached = cache.get(mode)
  if (cached) return cached
  const c = mode === 'dark' ? DARK : LIGHT
  const theme = createTheme({
    palette: {
      mode,
      primary: { main: c.primary, contrastText: c.onPrimary },
      secondary: { main: c.ink2, contrastText: c.paper },
      background: { default: c.bg, paper: c.paper },
      text: { primary: c.ink, secondary: c.ink2, disabled: c.ink3 },
      divider: c.divider,
      error: { main: c.error },
      warning: { main: c.warning },
      success: { main: c.success },
      action: {
        hover: c.hover,
        selected: c.selected,
        focus: c.selected,
        disabledBackground: c.well,
      },
    },
    shape: { borderRadius: 16 },
    breakpoints: { values: { xs: 0, sm: 600, md: 720, lg: 960, xl: 1280 } },
    typography: {
      fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 999, minHeight: 44, boxShadow: 'none' },
          contained: { boxShadow: 'none' },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: { borderRadius: 999 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 14,
            backgroundColor: c.well,
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: c.ink3 },
          },
          notchedOutline: { borderColor: mode === 'dark' ? '#3d3d40' : '#d3d3ce' },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: 24 },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 28 },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 16 },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 600 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600 },
        },
      },
    },
  })
  cache.set(mode, theme)
  return theme
}
