// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { normalizeThemePreference, resolveTheme } from '../theme'

describe('normalizeThemePreference', () => {
  test('valid values pass through', () => {
    expect(normalizeThemePreference('light')).toBe('light')
    expect(normalizeThemePreference('dark')).toBe('dark')
    expect(normalizeThemePreference('system')).toBe('system')
  })

  test('missing or garbage fails closed to system', () => {
    expect(normalizeThemePreference(null)).toBe('system')
    expect(normalizeThemePreference(undefined)).toBe('system')
    expect(normalizeThemePreference('')).toBe('system')
    expect(normalizeThemePreference('blue')).toBe('system')
    expect(normalizeThemePreference('LIGHT')).toBe('system')
  })
})

describe('resolveTheme', () => {
  test('explicit light/dark ignore the system scheme', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('light', false)).toBe('light')
    expect(resolveTheme('dark', true)).toBe('dark')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  test('system follows the OS scheme', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })
})
