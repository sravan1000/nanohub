// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { rankNotesByRelevance } from '../contextRank'
import type { JournalEntry } from '../../entities/JournalEntry'

const entry = (id: string, over: Partial<JournalEntry> = {}): JournalEntry => ({
  id,
  title: `title ${id}`,
  content: `filler ${id}`,
  links: [],
  summary: '',
  date: '2026-12-19',
  createdAt: '2026-12-19T10:00:00.000Z',
  ...over,
})

const ids = (list: JournalEntry[]) => list.map((e) => e.id)

describe('rankNotesByRelevance — GLOBAL-040', () => {
  test('at or under the limit every memory returns in original order (a copy)', () => {
    const memories = [entry('a'), entry('b', { content: 'alpha beta' }), entry('c')]
    const out = rankNotesByRelevance('alpha beta', memories, 10)
    expect(ids(out)).toEqual(['a', 'b', 'c'])
    expect(out).not.toBe(memories)
  })

  test('a relevant older note beats newer irrelevant ones; ties break toward newer, output stays chronological', () => {
    const memories = Array.from({ length: 12 }, (_, i) =>
      entry(`e${i}`, i === 1 ? { content: 'alpha beta planning' } : {}))
    const out = rankNotesByRelevance('alpha beta', memories, 3)
    // e1 scores 2, the rest 0 → top-3 = [e1, e11, e10], re-sorted by age.
    expect(ids(out)).toEqual(['e1', 'e10', 'e11'])
  })

  test('the result never exceeds the limit', () => {
    const memories = Array.from({ length: 20 }, (_, i) => entry(`e${i}`, { content: 'alpha' }))
    expect(rankNotesByRelevance('alpha', memories, 5)).toHaveLength(5)
  })

  test('question words of two letters or fewer are not terms — falls back to recency slice', () => {
    const memories = Array.from({ length: 8 }, (_, i) => entry(`e${i}`))
    expect(ids(rankNotesByRelevance('to be or', memories, 3))).toEqual(['e5', 'e6', 'e7'])
  })

  test('matching is case-insensitive substring over title+content+summary+links', () => {
    const memories = [
      entry('oldest', { summary: 'the BUDGET review' }),
      entry('linky', { links: ['https://example.com/budget-guide'] }),
      ...Array.from({ length: 6 }, (_, i) => entry(`f${i}`)),
    ]
    const out = rankNotesByRelevance('Budget', memories, 2)
    expect(ids(out)).toEqual(['oldest', 'linky'])
  })

  test('a term matches inside a longer word (substring semantics)', () => {
    const memories = [
      entry('plural', { content: 'we track budgets weekly' }),
      ...Array.from({ length: 6 }, (_, i) => entry(`f${i}`)),
    ]
    const out = rankNotesByRelevance('budget', memories, 1)
    expect(ids(out)).toEqual(['plural'])
  })
})
