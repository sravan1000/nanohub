// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { applySpeakerLabels, countWords, estimateMinutes, extractActionItems, headTailWindow, micRecoveryHint, sampleBatches, savedRecordingStats, recordingMarkdown, segmentTranscript, draftPreview, recordingTranscriptText, wordCountOf } from '../summaryHelpers'
import { chunkTextByWords, dedupeRepeatedWords } from '../SummaryService'

describe('sampleBatches', () => {
  test('passes short lists through untouched', () => {
    expect(sampleBatches(['a', 'b', 'c'], 4)).toEqual(['a', 'b', 'c'])
    expect(sampleBatches([], 4)).toEqual([])
  })

  test('bounds long lists to an even spread including first and last', () => {
    const items = Array.from({ length: 23 }, (_, i) => `b${i}`)
    expect(sampleBatches(items, 4)).toEqual(['b0', 'b7', 'b15', 'b22'])
  })

  test('max of 1 keeps only the first item; max of 0 keeps none', () => {
    expect(sampleBatches(['a', 'b', 'c'], 1)).toEqual(['a'])
    expect(sampleBatches(['a', 'b', 'c'], 0)).toEqual([])
  })
})

describe('headTailWindow', () => {
  test('short text passes through unchanged', () => {
    expect(headTailWindow('hello world', 8000)).toBe('hello world')
  })

  test('long text keeps head and tail within budget with an omission marker', () => {
    const text = `${'H'.repeat(6000)}${'M'.repeat(6000)}${'T'.repeat(6000)}`
    const windowed = headTailWindow(text, 8000)
    expect(windowed.length).toBeLessThanOrEqual(8000)
    expect(windowed.startsWith('HHHH')).toBe(true)
    expect(windowed.endsWith('TTTT')).toBe(true)
    expect(windowed).toContain('middle omitted')
    expect(windowed).not.toContain('M'.repeat(100))
  })
})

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

// TEST-032 — dedupe/chunk boundary pins (the old duplicated edge-pins
// block lived here; countWords/estimateMinutes cases are owned by their
// own describes above).
describe('dedupeRepeatedWords — TEST-032', () => {
  test('collapses consecutive repeats separated by single spaces', () => {
    expect(dedupeRepeatedWords('the the cat')).toBe('the cat')
    expect(dedupeRepeatedWords('a a a b')).toBe('a b')
  })

  test('case-insensitive: keeps the first occurrence as written', () => {
    expect(dedupeRepeatedWords('The the cat')).toBe('The cat')
    expect(dedupeRepeatedWords('Word WORD word next')).toBe('Word next')
  })

  test('punctuation-adjacent repeats still collapse', () => {
    expect(dedupeRepeatedWords('hello hello.')).toBe('hello.')
    expect(dedupeRepeatedWords('word word, next')).toBe('word, next')
  })

  test('non-consecutive repeats are untouched', () => {
    expect(dedupeRepeatedWords('a b a b')).toBe('a b a b')
    expect(dedupeRepeatedWords('no repeats here')).toBe('no repeats here')
    expect(dedupeRepeatedWords('')).toBe('')
  })
})

describe('chunkTextByWords — TEST-032', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `w${i}`).join(' ')

  test('exact 900-word boundary stays one chunk; 901 splits 900 + 1', () => {
    expect(chunkTextByWords(words(900))).toHaveLength(1)
    const split = chunkTextByWords(words(901))
    expect(split).toHaveLength(2)
    expect(split[0]!.split(' ')).toHaveLength(900)
    expect(split[1]).toBe('w900')
  })

  test('custom chunk size packs in order', () => {
    expect(chunkTextByWords('a b c d e', 2)).toEqual(['a b', 'c d', 'e'])
    expect(chunkTextByWords('a b c', 1)).toEqual(['a', 'b', 'c'])
  })

  test('empty and whitespace-only input fall back to the raw text as one chunk', () => {
    expect(chunkTextByWords('')).toEqual([''])
    expect(chunkTextByWords('   ')).toEqual(['   '])
  })
})

describe("micRecoveryHint — UX-029", () => {
  test("blocked shows allow-mic steps", () => { expect(micRecoveryHint("blocked")).toContain("Allow mic in site settings") })
  test("unsupported shows try-Chrome steps", () => { expect(micRecoveryHint("unsupported")).toContain("Try Chrome/Edge") })
  test("speech shows try-Chrome steps", () => { expect(micRecoveryHint("speech")).toContain("Try Chrome/Edge") })
  test("null shows generic paste hint", () => { expect(micRecoveryHint(null)).toContain("Paste below") })
})

describe('extractActionItems — offline fallback extraction', () => {
  test('commitment sentences become bullets', () => {
    const out = extractActionItems('We talked about the roadmap. Priya will ship onboarding next week. Budget was approved. I need to write the checklist by Friday.')
    const lines = out.split('\n')
    expect(lines.length).toBe(2)
    expect(lines[0]).toContain('Priya will ship onboarding')
    expect(lines[1]).toContain('write the checklist')
  })

  test('no commitments yields the explicit none-found line', () => {
    expect(extractActionItems('The weather is nice today. We had coffee and chatted.')).toBe('No decisions or action items found.')
  })

  test('empty transcript yields the none-found line', () => {
    expect(extractActionItems('   ')).toBe('No decisions or action items found.')
  })

  test('line-based transcript without sentence punctuation still extracts', () => {
    const out = extractActionItems('standup notes\nwe decided to delay launch\nrandom chatter here')
    expect(out).toContain('decided to delay launch')
  })
})

describe('savedRecordingStats — CRIT-024 (saved-only stats)', () => {
  test('no recordings → all zeros', () => {
    expect(savedRecordingStats([])).toEqual({ count: 0, words: 0, minutes: 0 })
  })

  test('words and minutes derive from the given (saved) transcripts only', () => {
    const long = Array.from({ length: 260 }, (_, i) => `w${i}`).join(' ')
    expect(savedRecordingStats(['one two three', long])).toEqual({ count: 2, words: 263, minutes: 2 })
  })

  test('empty transcripts count as recordings with zero words', () => {
    expect(savedRecordingStats(['', '  '])).toEqual({ count: 2, words: 0, minutes: 0 })
  })
})

describe('recordingMarkdown — CRIT-044 (recordings export)', () => {
  test('includes title, date, summary, action items, and transcript', () => {
    const md = recordingMarkdown({
      title: 'Team standup', transcript: 'hello world transcript', summary: 'short summary',
      actionItems: '- ship it', createdAt: '2026-12-18T10:00:00.000Z',
    })
    expect(md).toContain('# Team standup')
    expect(md).toContain('2026-12-18')
    expect(md).toContain('## Summary')
    expect(md).toContain('short summary')
    expect(md).toContain('## Action items')
    expect(md).toContain('- ship it')
    expect(md).toContain('## Transcript')
    expect(md).toContain('hello world transcript')
  })

  test('omits empty summary/action sections and falls back on title', () => {
    const md = recordingMarkdown({ title: '', transcript: 'only this', summary: '', actionItems: '', createdAt: '2026-12-18T00:00:00.000Z' })
    expect(md).toContain('# Untitled recording')
    expect(md).not.toContain('## Summary')
    expect(md).not.toContain('## Action items')
    expect(md).toContain('only this')
  })
})

describe('segmentTranscript — FEAT-029', () => {
  test('short transcript is one segment titled by its first sentence', () => {
    const text = 'Budget review opens the meeting. We spent an hour.'
    const segs = segmentTranscript(text)
    expect(segs).toHaveLength(1)
    expect(segs[0]!.heading).toBe('Budget review opens the meeting.')
    expect(segs[0]!.start).toBe(0)
    expect(segs[0]!.end).toBe(text.length)
  })

  test('long transcript splits on sentence boundaries with distinct accurate headings', () => {
    const part = (n: number) => `Topic ${n} gets a full discussion here. Supporting detail follows for topic ${n} with several more words to bulk the segment out.`
    const text = [1, 2, 3, 4, 5, 6].map(part).join(' ')
    const segs = segmentTranscript(text, 220)
    expect(segs.length).toBeGreaterThanOrEqual(3)
    const headings = segs.map((s) => s.heading)
    expect(new Set(headings).size).toBe(headings.length)
    expect(headings[0]).toContain('Topic 1')
    for (const s of segs) {
      expect(text.slice(s.start, s.end)).toBe(s.text)
      expect(s.heading.length).toBeLessThanOrEqual(64)
      expect(s.text.trim().length).toBeGreaterThan(0)
    }
    for (let i = 1; i < segs.length; i++) {
      expect(text.slice(segs[i - 1]!.end, segs[i]!.start).trim()).toBe('')
    }
  })

  test('text without sentence boundaries still chunks at word boundaries', () => {
    const text = Array.from({ length: 300 }, () => 'word').join(' ')
    const segs = segmentTranscript(text, 200)
    expect(segs.length).toBeGreaterThanOrEqual(3)
    for (const s of segs) expect(text.slice(s.start, s.end)).toBe(s.text)
  })

  test('empty and whitespace-only text yield no segments', () => {
    expect(segmentTranscript('')).toEqual([])
    expect(segmentTranscript('   \n  ')).toEqual([])
  })
})

describe('draftPreview — FEAT-030', () => {
  test('first non-empty line, whitespace collapsed', () => {
    expect(draftPreview('\n\n  budget   review notes  \nsecond line')).toBe('budget review notes')
  })

  test('long first line caps at 80 chars with ellipsis', () => {
    const long = 'word '.repeat(30).trim()
    const preview = draftPreview(long)
    expect(preview.length).toBeLessThanOrEqual(80)
    expect(preview.endsWith('…')).toBe(true)
    expect(long.startsWith(preview.slice(0, -1))).toBe(true)
  })

  test('empty and whitespace-only text preview empty', () => {
    expect(draftPreview('')).toBe('')
    expect(draftPreview('  \n  \n')).toBe('')
  })
})

describe('recordingTranscriptText — FEAT-031', () => {
  test('returns the full transcript verbatim, no slicing', () => {
    const long = 'budget sentence. '.repeat(300) // >5000 chars: past the old 2000-char share slice
    expect(long.length).toBeGreaterThan(2000)
    expect(recordingTranscriptText(long)).toBe(long)
  })

  test('short and empty transcripts pass through unchanged', () => {
    expect(recordingTranscriptText('short listen')).toBe('short listen')
    expect(recordingTranscriptText('')).toBe('')
  })
})

describe('applySpeakerLabels — FEAT-032', () => {
  test('alternates custom names per line turn', () => {
    const out = applySpeakerLabels('Did you ship it?\nYes, yesterday.\nGreat, thanks.', 'Alex', 'Sam')
    expect(out).toBe('Alex: Did you ship it?\nSam: Yes, yesterday.\nAlex: Great, thanks.')
  })

  test('defaults to You/Other', () => {
    expect(applySpeakerLabels('Hello there.\nHi back.')).toBe('You: Hello there.\nOther: Hi back.')
  })

  test('single flowing line splits into turns only after questions', () => {
    const out = applySpeakerLabels('Did you ship it? Yes yesterday. Great, thanks?', 'Alex', 'Sam')
    expect(out).toBe('Alex: Did you ship it?\nSam: Yes yesterday. Great, thanks?')
  })

  test('existing labels are renamed by order of appearance, never doubled', () => {
    const out = applySpeakerLabels('Jordan: hi\nMaria: hey\nJordan: again', 'Alex', 'Sam')
    expect(out).toBe('Alex: hi\nSam: hey\nAlex: again')
  })

  test('unlabeled continuation lines keep the previous speaker', () => {
    const out = applySpeakerLabels('Jordan: first part\nsecond part\nMaria: reply', 'Alex', 'Sam')
    expect(out).toBe('Alex: first part\nsecond part\nSam: reply')
  })

  test('a monologue with no turn breaks is returned unchanged', () => {
    const text = 'I walked through the whole plan. Then I summarized it. Nothing else.'
    expect(applySpeakerLabels(text)).toBe(text)
  })

  test('empty and whitespace text pass through unchanged', () => {
    expect(applySpeakerLabels('')).toBe('')
    expect(applySpeakerLabels('   \n  ')).toBe('   \n  ')
  })

  test('names are sanitized: colons/newlines stripped, blank falls back', () => {
    const out = applySpeakerLabels('Ready?\nGo.', ' Al:ex\n ', '')
    expect(out).toBe('Alex: Ready?\nOther: Go.')
  })
})

describe('wordCountOf — PERF-032', () => {
  test('matches countWords for the same content', () => {
    expect(wordCountOf({ content: 'one two three' })).toBe(countWords('one two three'))
    expect(wordCountOf({ content: '' })).toBe(0)
  })

  test('repeat calls on the same entry object reuse one count', () => {
    const entry = { content: 'alpha beta gamma delta' }
    const first = wordCountOf(entry)
    expect(wordCountOf(entry)).toBe(first)
    expect(wordCountOf(entry)).toBe(4)
  })

  test('an edited copy (new object) is counted from its own content', () => {
    const before = { content: 'one two' }
    const after = { content: 'one two three four' }
    expect(wordCountOf(before)).toBe(2)
    expect(wordCountOf(after)).toBe(4)
    expect(wordCountOf(before)).toBe(2)
  })

  test('distinct objects with equal content count equally', () => {
    expect(wordCountOf({ content: 'same words here' })).toBe(wordCountOf({ content: 'same words here' }))
  })
})

describe('recordingMarkdown title escaping — TEST-036', () => {
  const base = { transcript: 'body', summary: '', actionItems: '', createdAt: '2026-12-19T10:00:00.000Z' }

  test('a title with a newline stays one # heading line', () => {
    const md = recordingMarkdown({ ...base, title: '# Evil\ntitle' })
    expect(md.split('\n')[0]).toBe('# # Evil title')
  })

  test('title whitespace runs collapse to single spaces', () => {
    const md = recordingMarkdown({ ...base, title: '  a\t  b \n c  ' })
    expect(md.split('\n')[0]).toBe('# a b c')
  })

  test('a whitespace-only title still falls back to Untitled recording', () => {
    const md = recordingMarkdown({ ...base, title: ' \n\t ' })
    expect(md.split('\n')[0]).toBe('# Untitled recording')
  })
})
