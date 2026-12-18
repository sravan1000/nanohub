/**
 * Shared list date-range contract (notes / chats / recordings).
 * Run: bun test src/domain/__tests__/dateRange.test.ts
 */
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { dateRangePreset, isoLocalDay, localDayString, sortByTimestamp, withinDateRange } from '../services/dateRange'

describe('localDayString / isoLocalDay', () => {
  test('pads month and day', () => {
    expect(localDayString(new Date(2026, 0, 5, 12))).toBe('2026-01-05')
    expect(localDayString(new Date(2026, 11, 25, 1))).toBe('2026-12-25')
  })

  test('isoLocalDay round-trips a midday timestamp on its local day', () => {
    const d = new Date(2026, 5, 15, 12, 0, 0)
    expect(isoLocalDay(d.toISOString())).toBe('2026-06-15')
  })

  test('unparseable timestamps yield empty day', () => {
    expect(isoLocalDay('not-a-date')).toBe('')
    expect(isoLocalDay('')).toBe('')
  })
})

describe('withinDateRange — inclusive local-day bounds', () => {
  const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString()

  test('empty range admits everything', () => {
    expect(withinDateRange(day(2026, 1, 1), {})).toBe(true)
    expect(withinDateRange(day(2026, 1, 1), { from: '', to: '' })).toBe(true)
  })

  test('from/to bounds are inclusive', () => {
    const range = { from: '2026-03-10', to: '2026-03-12' }
    expect(withinDateRange(day(2026, 3, 9), range)).toBe(false)
    expect(withinDateRange(day(2026, 3, 10), range)).toBe(true)
    expect(withinDateRange(day(2026, 3, 12), range)).toBe(true)
    expect(withinDateRange(day(2026, 3, 13), range)).toBe(false)
  })

  test('single-bound ranges', () => {
    expect(withinDateRange(day(2026, 3, 10), { from: '2026-03-10' })).toBe(true)
    expect(withinDateRange(day(2026, 3, 9), { from: '2026-03-10' })).toBe(false)
    expect(withinDateRange(day(2026, 3, 10), { to: '2026-03-10' })).toBe(true)
    expect(withinDateRange(day(2026, 3, 11), { to: '2026-03-10' })).toBe(false)
  })

  test('unparseable timestamps fail a bounded range but pass an open one', () => {
    expect(withinDateRange('junk', { from: '2026-01-01' })).toBe(false)
    expect(withinDateRange('junk', {})).toBe(true)
  })
})

describe('dateRangePreset', () => {
  const now = new Date(2026, 0, 8, 12) // Jan 8 local

  test('all is unbounded', () => {
    expect(dateRangePreset('all', now)).toEqual({})
  })

  test('today pins both bounds to the local day', () => {
    expect(dateRangePreset('today', now)).toEqual({ from: '2026-01-08', to: '2026-01-08' })
  })

  test('last7 spans today and the six prior days', () => {
    expect(dateRangePreset('last7', now)).toEqual({ from: '2026-01-02', to: '2026-01-08' })
  })
})

describe('sortByTimestamp', () => {
  const items = [
    { t: '2026-01-02T00:00:00.000Z', title: 'bravo' },
    { t: '2026-01-03T00:00:00.000Z', title: 'alpha' },
    { t: '2026-01-01T00:00:00.000Z', title: 'charlie' },
  ]
  const timeOf = (i: (typeof items)[number]) => i.t
  const titleOf = (i: (typeof items)[number]) => i.title

  test('newest / oldest / title, without mutating input', () => {
    expect(sortByTimestamp(items, 'newest', timeOf, titleOf).map((i) => i.title)).toEqual(['alpha', 'bravo', 'charlie'])
    expect(sortByTimestamp(items, 'oldest', timeOf, titleOf).map((i) => i.title)).toEqual(['charlie', 'bravo', 'alpha'])
    expect(sortByTimestamp(items, 'title', timeOf, titleOf).map((i) => i.title)).toEqual(['alpha', 'bravo', 'charlie'])
    expect(items.map((i) => i.title)).toEqual(['bravo', 'alpha', 'charlie'])
  })
})
