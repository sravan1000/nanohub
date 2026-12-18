/**
 * Minimal maintained test for home navigation (explore button bug).
 * Run: bun test src/application/__tests__/router.test.ts
 * Or: bun run test
 *
 * Covers:
 * - home (empty hash / #/) resolves to 'home'
 * - #/apps resolves to 'apps' — this is what Explore button sets
 * - #/day1 resolves to 'day1'
 * - unknown hashes fall back to home (fail-closed)
 * - viewToHash round-trip for all views
 */
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { resolveViewFromHash, viewToHash } from '../router'

describe('resolveViewFromHash — explore apps bug regression', () => {
  test('home from empty hash', () => {
    expect(resolveViewFromHash('')).toBe('home')
    expect(resolveViewFromHash('#/')).toBe('home')
    expect(resolveViewFromHash('#')).toBe('home')
  })

  test('#/apps resolves to apps (Explore button target)', () => {
    expect(resolveViewFromHash('#/apps')).toBe('apps')
  })

  test('#/notebook resolves to notebook (Nice name, no day)', () => {
    expect(resolveViewFromHash('#/notebook')).toBe('notebook')
  })

  test('#/chat resolves to chat (Nice name, no day)', () => {
    expect(resolveViewFromHash('#/chat')).toBe('chat')
  })

  test('#/summary resolves to summary (Nice name, no day)', () => {
    expect(resolveViewFromHash('#/summary')).toBe('summary')
  })

  test('#/export resolves to export; legacy #/video still lands there', () => {
    expect(resolveViewFromHash('#/export')).toBe('export')
    expect(viewToHash('export')).toBe('#/export')
    expect(resolveViewFromHash('#/video')).toBe('export')
  })

  test('legacy #/day1 #/day2 redirect to nice names', () => {
    expect(resolveViewFromHash('#/day1')).toBe('notebook')
    expect(resolveViewFromHash('#/day2')).toBe('chat')
  })

  test('removed apps fail closed to home', () => {
    expect(resolveViewFromHash('#/planner')).toBe('home')
    expect(resolveViewFromHash('#/agent')).toBe('home')
    expect(resolveViewFromHash('#/day3')).toBe('home')
  })

  test('unknown hashes fail closed to home', () => {
    expect(resolveViewFromHash('#/unknown')).toBe('home')
    expect(resolveViewFromHash('#/day99')).toBe('home')
    expect(resolveViewFromHash('#/apps/extra')).toBe('home')
  })

  test('#/settings resolves to the settings page', () => {
    expect(resolveViewFromHash('#/settings')).toBe('settings')
    expect(viewToHash('settings')).toBe('#/settings')
  })

  test('#/reports resolves to the common reports page (CRIT-076)', () => {
    expect(resolveViewFromHash('#/reports')).toBe('reports')
    expect(viewToHash('reports')).toBe('#/reports')
  })

  test('viewToHash round-trip', () => {
    for (const v of ['home', 'apps', 'settings', 'reports', 'notebook', 'chat', 'summary', 'export'] as const) {
      expect(resolveViewFromHash(viewToHash(v))).toBe(v)
    }
  })
})
