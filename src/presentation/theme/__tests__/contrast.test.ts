// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createAppTheme, THEME_TOKENS } from '../appTheme'

// CRIT-055 — light-theme muted text (`--text-3` / MUI `ink3`) painted the
// ubiquitous small secondary labels at 4.29:1 / 3.98:1 on `--bg`, below the
// WCAG AA 4.5:1 floor for normal text. Pin every muted-on-ground pair.
// CRIT-054 — also pin zero token drift between THEME_TOKENS and index.css.

function luminance(hex: string): number {
  const rgb = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i + 1, i + 3), 16) / 255
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi! + 0.05) / (lo! + 0.05)
}

describe('CRIT-055 — muted text meets WCAG AA', () => {
  test('MUI light ink3 (text.disabled) is >= 4.5:1 on bg and paper', () => {
    const theme = createAppTheme('light')
    const ink3 = theme.palette.text.disabled
    expect(contrast(ink3, theme.palette.background.default)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(ink3, theme.palette.background.paper)).toBeGreaterThanOrEqual(4.5)
  })

  test('MUI dark ink3 is >= 4.5:1 on bg and paper', () => {
    const theme = createAppTheme('dark')
    const ink3 = theme.palette.text.disabled
    expect(contrast(ink3, theme.palette.background.default)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(ink3, theme.palette.background.paper)).toBeGreaterThanOrEqual(4.5)
  })

  test('CSS --text-3 tokens match the MUI muted ink and pass on --bg', () => {
    const css = readFileSync(new URL('../../../index.css', import.meta.url), 'utf8')
    const root = css.match(/:root\s*\{[^}]*\}/)?.[0] ?? ''
    const text3 = root.match(/--text-3:\s*(#[0-9a-fA-F]{6})/)?.[1]
    const bg = root.match(/--bg:\s*(#[0-9a-fA-F]{6})/)?.[1]
    const surface = root.match(/--surface:\s*(#[0-9a-fA-F]{6})/)?.[1]
    expect(text3).toBeDefined()
    expect(bg).toBeDefined()
    expect(contrast(text3!, bg!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(text3!, surface!)).toBeGreaterThanOrEqual(4.5)
    // The two token homes must not drift apart again (CRIT-054 symptom).
    expect(text3!.toLowerCase()).toBe(createAppTheme('light').palette.text.disabled.toLowerCase())
  })
})

describe('CRIT-054 — CSS and MUI palette tokens stay in sync', () => {
  const PAIRS: Array<[keyof typeof THEME_TOKENS.light, string]> = [
    ['bg', '--bg'],
    ['paper', '--surface'],
    ['well', '--surface-2'],
    ['divider', '--border'],
    ['borderStrong', '--border-strong'],
    ['ink', '--text'],
    ['ink2', '--text-2'],
    ['ink3', '--text-3'],
    ['primary', '--accent'],
    ['onPrimary', '--on-accent'],
    ['error', '--danger'],
    ['warning', '--warn-text'],
    ['success', '--ok'],
  ]

  function extractCssVars(block: string): Record<string, string> {
    const out: Record<string, string> = {}
    for (const m of block.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
      out[m[1]!] = m[2]!.toLowerCase()
    }
    return out
  }

  test('light, dark, and prefers-color-scheme fallback CSS blocks match THEME_TOKENS', () => {
    const css = readFileSync(new URL('../../../index.css', import.meta.url), 'utf8')
    const lightBlock = css.match(/:root\s*\{[^}]*\}/)?.[0] ?? ''
    const darkBlock = css.match(/:root\[data-theme="dark"\]\s*\{[^}]*\}/)?.[0] ?? ''
    const mediaBlock = css.match(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{[^}]*\}/)?.[0] ?? ''

    const lightVars = extractCssVars(lightBlock)
    const darkVars = extractCssVars(darkBlock)
    const mediaVars = extractCssVars(mediaBlock)

    for (const [tokenKey, cssVar] of PAIRS) {
      expect(lightVars[cssVar]).toBe(THEME_TOKENS.light[tokenKey].toLowerCase())
      expect(darkVars[cssVar]).toBe(THEME_TOKENS.dark[tokenKey].toLowerCase())
      expect(mediaVars[cssVar]).toBe(THEME_TOKENS.dark[tokenKey].toLowerCase())
    }
  })
})
