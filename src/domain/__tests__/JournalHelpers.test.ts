// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { deriveAutoTitle, firstUrlInText } from '../entities/JournalEntry'

describe('firstUrlInText', () => {
  test('finds https links inside text', () => {
    expect(firstUrlInText('check this https://web.dev/articles/gemini-nano for details')).toBe(
      'https://web.dev/articles/gemini-nano',
    )
  })

  test('normalizes bare www. to https', () => {
    expect(firstUrlInText('read www.example.com today')).toBe('https://www.example.com')
  })

  test('returns null without a link', () => {
    expect(firstUrlInText('just a thought, no link')).toBeNull()
  })
})

describe('deriveAutoTitle', () => {
  test('first line, capped at 5–8 words', () => {
    const t = deriveAutoTitle('this is a very long first line that keeps going and going indeed', 'https://web.dev/x', 'Note 12/9')
    expect(t.startsWith('this is a very long first line that')).toBe(true)
    expect(t.endsWith('…')).toBe(true)
    expect(t.slice(0, -1).split(/\s+/).length).toBeLessThanOrEqual(8)
  })

  test('short first line is used as-is', () => {
    expect(deriveAutoTitle('my great take\ndetail here', undefined, 'Note 12/9')).toBe('my great take')
  })

  test('link-only note titles from the site, never the raw url', () => {
    expect(deriveAutoTitle('https://example.com/x', 'https://example.com/x', 'Note 12/9')).toBe('example.com')
  })

  test('link plus note prefers the note line over the site', () => {
    expect(deriveAutoTitle('https://web.dev/x\nwhy nano is great', 'https://web.dev/x', 'Note 12/9')).toBe('why nano is great')
  })

  test('no text and no link falls back to the date title', () => {
    expect(deriveAutoTitle('', undefined, 'Note 12/9')).toBe('Note 12/9')
  })
})
