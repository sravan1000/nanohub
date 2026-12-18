// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createAppTheme } from '../appTheme'

// CRIT-055 — light-theme muted text (`--text-3` / MUI `ink3`) painted the
// ubiquitous small secondary labels at 4.29:1 / 3.98:1 on `--bg`, below the
// WCAG AA 4.5:1 floor for normal text. Pin every muted-on-ground pair.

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
