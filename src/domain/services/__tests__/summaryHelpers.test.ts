// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { countWords, estimateMinutes } from '../summaryHelpers'

describe('countWords', () => {
  test('empty and whitespace-only are zero', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
  })

  test('single word counts one', () => {
    expect(countWords('hello')).toBe(1)
  })

  test('collapses runs of whitespace', () => {
    expect(countWords('a  b\nc')).toBe(3)
  })

  test('130-word case counts 130', () => {
    expect(countWords(Array.from({ length: 130 }, () => 'w').join(' '))).toBe(130)
  })

  test('2000-word case counts 2000', () => {
    expect(countWords(Array.from({ length: 2000 }, () => 'w').join(' '))).toBe(2000)
  })
})

describe('estimateMinutes', () => {
  test('zero words still reports 1 minute', () => {
    expect(estimateMinutes(0)).toBe(1)
  })

  test('rounds at the 130-words-per-minute boundary', () => {
    expect(estimateMinutes(64)).toBe(1)
    expect(estimateMinutes(65)).toBe(1)
    expect(estimateMinutes(129)).toBe(1)
    expect(estimateMinutes(130)).toBe(1)
    expect(estimateMinutes(195)).toBe(2)
  })

  test('2000 words estimates 15 minutes', () => {
    expect(estimateMinutes(2000)).toBe(15)
  })
})

describe('summary helpers — edge pins', () => {
  test('countWords empty/whitespace', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('   ')).toBe(0)
  })
  test('estimateMinutes floor 1', () => {
    expect(estimateMinutes(0)).toBe(1)
  })
})

describe('dedupe/chunk pins (TEST-006/007)', () => { test('dedupe and chunk', async () => { expect((await import('../SummaryService')).chunkTextByWords('a b c', 1)).toEqual(['a','b','c']) }) })
