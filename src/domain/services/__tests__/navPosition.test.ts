// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { DEFAULT_NAV_POSITION, normalizeNavPosition } from '../navPosition'

describe('normalizeNavPosition — GLOBAL-040', () => {
  test('the three offered positions pass through unchanged', () => {
    expect(normalizeNavPosition('left')).toBe('left')
    expect(normalizeNavPosition('right')).toBe('right')
    expect(normalizeNavPosition('bottom')).toBe('bottom')
  })

  test('the retired legacy top header falls back to the left sidebar', () => {
    expect(normalizeNavPosition('top')).toBe('left')
  })

  test('null, undefined, empty and garbage values fall back to the default', () => {
    expect(normalizeNavPosition(null)).toBe('left')
    expect(normalizeNavPosition(undefined)).toBe('left')
    expect(normalizeNavPosition('')).toBe('left')
    expect(normalizeNavPosition('LEFT')).toBe('left')
    expect(normalizeNavPosition('sidebar')).toBe('left')
  })

  test('the default is the left sidebar', () => {
    expect(DEFAULT_NAV_POSITION).toBe('left')
  })
})
