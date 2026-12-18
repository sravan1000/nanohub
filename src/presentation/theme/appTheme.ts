import { createTheme, type Theme } from '@mui/material/styles'

// THE theme plug point: one factory turns the resolved light/dark choice
// into the MUI theme every component shares. Swap palettes/components here
// and the whole app follows. Hexes mirror the --bg/--surface/--text tokens
// in index.css (still used by app-body CSS) — keep in sync.
//
// "Studio" system (v2): warm stone ground, white surfaces, warm ink,
// one vermillion live signal. Display type is Fraunces (serif); body is
// the platform sans. Radii are deliberately varied per component.
export type AppThemeMode = 'light' | 'dark'

export const THEME_TOKENS = {
  light: {
    primary: '#1c1b17',
    onPrimary: '#ffffff',
    bg: '#e9e8e1',
    paper: '#ffffff',
    ink: '#1c1b17',
    ink2: '#4a4841',
    ink3: '#66645c',
    divider: '#d8d7cf',
    borderStrong: '#bfbeb4',
    error: '#c62f2f',
    warning: '#7a5a12',
    success: '#1f7a4d',
    hover: 'rgba(28, 27, 23, 0.05)',
    selected: 'rgba(28, 27, 23, 0.09)',
    well: '#f1f0ea',
    disabledBg: '#e3e2d8',
  },
  dark: {
    primary: '#f0eee6',
    onPrimary: '#1c1b17',
    bg: '#161613',
    paper: '#1f1e1a',
    ink: '#f0eee6',
    ink2: '#c9c7bc',
    ink3: '#a19f94',
    divider: '#35342e',
    borderStrong: '#4c4b43',
    error: '#f28b82',
    warning: '#f5e6a3',
    success: '#69b57f',
    hover: 'rgba(240, 238, 230, 0.07)',
    selected: 'rgba(240, 238, 230, 0.13)',
    well: '#2a2924',
    disabledBg: '#35342e',
  },
} as const

const cache = new Map<AppThemeMode, Theme>()

export function createAppTheme(mode: AppThemeMode): Theme {
  const cached = cache.get(mode)
  if (cached) return cached
  const c = THEME_TOKENS[mode]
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
        disabled: c.ink2,
        disabledBackground: c.disabledBg,
      },
    },
    shape: { borderRadius: 14 },
    breakpoints: { values: { xs: 0, sm: 600, md: 720, lg: 960, xl: 1280 } },
    typography: {
      fontFamily: "system-ui, -apple-system, 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
      h1: { fontFamily: "'Fraunces', 'Iowan Old Style', Georgia, serif", fontWeight: 500, letterSpacing: '-0.015em' },
      h2: { fontFamily: "'Fraunces', 'Iowan Old Style', Georgia, serif", fontWeight: 500, letterSpacing: '-0.01em' },
      h3: { fontWeight: 650, letterSpacing: '-0.01em' },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: { borderRadius: 999, minHeight: 44, boxShadow: 'none', paddingInline: 20 },
          contained: {
            boxShadow: 'none',
            '&.Mui-disabled': { backgroundColor: c.disabledBg, color: c.ink2 },
          },
          outlined: {
            borderColor: c.borderStrong,
            '&.Mui-disabled': { borderColor: c.borderStrong, color: c.ink2 },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: { borderRadius: 12 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 12,
            backgroundColor: c.well,
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: c.ink3 },
          },
          notchedOutline: { borderColor: c.borderStrong },
        },
      },
      MuiTextField: {
        styleOverrides: {
          root: {
            '& .MuiInputLabel-root': { color: c.ink3, fontWeight: 550 },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: 20 },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: { backgroundImage: 'none' },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 20 },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 14 },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { fontWeight: 600, borderRadius: 999 },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: { textTransform: 'none', fontWeight: 600 },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: { fontSize: 12, borderRadius: 8, padding: '6px 10px' },
        },
      },
    },
  })
  cache.set(mode, theme)
  return theme
}
