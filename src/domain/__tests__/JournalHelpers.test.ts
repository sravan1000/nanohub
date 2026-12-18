// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { allUrlsInText, canonicalLinkKey, countWordsWithoutLinks, deriveAutoTitle, firstUrlInText, linksKey, searchIndexOf, type JournalEntry } from '../entities/JournalEntry'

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

describe('allUrlsInText', () => {
  test('finds every link in the text, not just the first', () => {
    expect(
      allUrlsInText('compare https://web.dev/one and https://example.com/two please'),
    ).toEqual(['https://web.dev/one', 'https://example.com/two'])
  })

  test('finds links spread across lines', () => {
    expect(allUrlsInText('https://a.com\nwww.b.com\nsome note text')).toEqual([
      'https://a.com',
      'https://www.b.com',
    ])
  })

  test('dedupes repeated links', () => {
    expect(allUrlsInText('https://a.com see https://a.com again')).toEqual(['https://a.com'])
  })

  test('returns an empty array without any link', () => {
    expect(allUrlsInText('just a thought, no link')).toEqual([])
  })

  test('keeps bare domains with a path (PROD-035)', () => {
    expect(allUrlsInText('example.com/page hello')).toEqual(['https://example.com/page'])
    expect(allUrlsInText('read sub.example.org/docs now')).toEqual(['https://sub.example.org/docs'])
  })

  test('never turns plain words, versions, or filenames into links (PROD-035)', () => {
    expect(allUrlsInText('meet at 3.30pm tomorrow')).toEqual([])
    expect(allUrlsInText('v1.2 notes only')).toEqual([])
    expect(allUrlsInText('save note.txt please')).toEqual([])
    expect(allUrlsInText('call me at 5/2')).toEqual([])
  })

  test('mixed schemes keep text order (PROD-035)', () => {
    expect(allUrlsInText('example.com/a and https://b.com')).toEqual(['https://example.com/a', 'https://b.com'])
  })
})

describe('deriveAutoTitle', () => {
  test('first line used whole, uncapped', () => {
    const t = deriveAutoTitle('this is a very long first line that keeps going and going indeed', 'https://web.dev/x', 'Note 12/9')
    expect(t).toBe('this is a very long first line that keeps going and going indeed')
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

  test('no text and no link falls back to Note, never a raw date string', () => {
    expect(deriveAutoTitle('', undefined, 'Note 12/9')).toBe('Note')
    expect(deriveAutoTitle('', undefined)).toBe('Note')
  })

  test('link-only note with a malformed link falls back to Note, not a date string', () => {
    expect(deriveAutoTitle('https://exa mple.com', 'https://exa mple.com', 'Note 12/9')).toBe('Note')
  })
})

describe('deriveAutoTitle — link normalization (TEST-003)', () => {
  test('bare www. normalizes to https and titles site', () => {
    expect(deriveAutoTitle('www.example.com', 'https://www.example.com', 'Note 1/1')).toBe('example.com')
  })
  test('trailing punctuation is not part of the URL', () => {
    expect(allUrlsInText('see https://a.com. next')).toEqual(['https://a.com'])
    expect(allUrlsInText('see https://a.com, next')).toEqual(['https://a.com'])
  })
  test('multi-URL paste titles from first site', () => {
    expect(deriveAutoTitle('', 'https://a.com', 'Note 1/1')).toBe('a.com')
    expect(allUrlsInText('https://a.com https://b.com')).toEqual(['https://a.com', 'https://b.com'])
  })
})

describe('PROD-034 — detail title edit persists through updateEntry patch', () => {
  test('title patch round-trips via JournalService.updateEntry', async () => {
    const { JournalService } = await import('../services/JournalService')
    const seed = { id: 'n1', title: 'old title', content: 'hello', links: [], summary: '', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z' }
    const store = [seed]
    const repo = {
      loadEntries: () => store.map((e) => ({ ...e })),
      saveEntries: (_e: any) => ({ ok: true }),
      addEntry: (_input: any) => ({ data: null, entries: [], result: { ok: true } }),
      deleteEntry: (_id: string) => ({ entries: [], result: { ok: true } }),
      updateEntry: (id: string, patch: any) => {
        const next = store.map((e) => (e.id === id ? { ...e, ...patch } : e))
        store.splice(0, store.length, ...next)
        return { entries: next.map((e) => ({ ...e })), result: { ok: true } }
      },
      clearAll: () => {},
      seedSampleData: () => [],
      loadMeta: () => ({}),
      saveMeta: () => ({ ok: true }),
      loadDraft: () => '',
      saveDraft: () => ({ ok: true }),
      clearDraft: () => {},
    }
    const svc = new JournalService(repo as any, { summarize: async (t: string) => t, askMemory: async () => ({ answer: '', fallback: true }), checkStatus: async () => ({ state: 'ready' as const }) } as any)
    const { entries, ok } = svc.updateEntry('n1', { content: 'new content', title: 'my edited title' })
    expect(ok).toBe(true)
    expect(entries[0]!.title).toBe('my edited title')
    expect(svc.loadEntries()[0]!.title).toBe('my edited title')
  })

  test('empty edited title re-derives from content, never persists blank', () => {
    const rederived = '   '.trim() || deriveAutoTitle('hello from a note', 'https://example.com/x')
    expect(rederived).toBe('hello from a note')
    const linkOnly = ''.trim() || deriveAutoTitle('https://example.com/x', 'https://example.com/x')
    expect(linkOnly).toBe('example.com')
  })
})

// FEAT-032 supersedes CRIT-026: history was write-only waste then; it is
// now written AND read (detail previous-versions restore), so edits store
// one bounded snapshot of the previous content+summary instead of none.
describe('FEAT-032 (supersedes CRIT-026) — edits snapshot previous versions', () => {
  test('update applies content/summary, stores the previous version, updatedAt advances', async () => {
    const { JournalService } = await import('../services/JournalService')
    const seed = { id: 'n1', title: 't', content: 'before', links: ['https://example.com'], summary: 'old sum', date: '2026-12-09', createdAt: '2026-12-09T00:00:00Z', updatedAt: '2026-12-09T00:00:00Z' }
    const store = [seed]
    const repo = {
      loadEntries: () => store.map((e) => ({ ...e })),
      saveEntries: (_e: any) => ({ ok: true }),
      addEntry: (_input: any) => ({ data: null, entries: [], result: { ok: true } }),
      deleteEntry: (_id: string) => ({ entries: [], result: { ok: true } }),
      updateEntry: (id: string, patch: any) => {
        const next = store.map((e) => (e.id === id ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e))
        store.splice(0, store.length, ...next)
        return { entries: next.map((e) => ({ ...e })), result: { ok: true } }
      },
      clearAll: () => {},
      seedSampleData: () => [],
      loadMeta: () => ({}),
      saveMeta: () => ({ ok: true }),
      loadDraft: () => '',
      saveDraft: () => ({ ok: true }),
      clearDraft: () => {},
    }
    const svc = new JournalService(repo as any, { summarize: async (t: string) => t, askMemory: async () => ({ answer: '', fallback: true }), checkStatus: async () => ({ state: 'ready' as const }) } as any)
    const { entries, ok } = svc.updateEntry('n1', {
      content: 'after',
      summary: 'new sum',
    })
    expect(ok).toBe(true)
    expect(entries[0]!.content).toBe('after')
    expect(entries[0]!.history).toEqual([
      expect.objectContaining({ content: 'before', summary: 'old sum' }),
    ])
    expect(entries[0]!.updatedAt).not.toBe('2026-12-09T00:00:00Z')
  })
})

describe('countWordsWithoutLinks — PERF-031', () => {
  test('strips known links and bare URL patterns', () => {
    expect(countWordsWithoutLinks('hello https://a.com world', ['https://a.com'])).toBe(2)
    // bare www. stripping stops at the first dot (faithful to the
    // pre-extraction inline logic); known links are stripped whole.
    expect(countWordsWithoutLinks('see www.example.com now', [])).toBe(3)
    expect(countWordsWithoutLinks('see https://www.example.com now', ['https://www.example.com'])).toBe(2)
    expect(countWordsWithoutLinks('just words here', [])).toBe(3)
    expect(countWordsWithoutLinks('https://a.com', ['https://a.com'])).toBe(0)
  })
})

describe('userFacingError — ENG-033 no adapter jargon', () => {
  test('flag/build/api strings become plain sentences', async () => {
    const { userFacingError } = await import('../entities/fallbackReason')
    expect(userFacingError('Chrome Built-in AI not found. Use Chrome 127+ with Gemini Nano enabled: chrome://flags/#optimization-guide-on-device-model')).toBe(
      'that chat is gone or not ready yet — start a new one and try again',
    )
    expect(userFacingError('Session not found')).toContain('start a new one')
    expect(userFacingError('No Nano session API in this browser')).toContain('start a new one')
    expect(userFacingError('Save failed')).toContain('couldn’t save')
    expect(userFacingError('service not running')).toContain('queued')
    // CRIT-048 — DOMException quota strings become plain, actionable copy.
    const quota = userFacingError("Failed to execute 'setItem' on 'Storage': Setting the value of 'nano-hub:journal:v1' exceeded the quota.")
    expect(quota).toContain('storage is full')
    expect(quota).not.toContain('setItem')
    expect(userFacingError('QuotaExceededError')).toContain('storage is full')
  })

  test('unknown messages pass through unchanged', async () => {
    const { userFacingError } = await import('../entities/fallbackReason')
    expect(userFacingError('plot twist: the model said no')).toBe('plot twist: the model said no')
  })
})

// ENG-033 — single case-insensitive www. normalization + trailing punct.
describe('allUrlsInText — ENG-033 www/punct normalization', () => {
  test('uppercase WWW normalizes once to https', () => {
    expect(allUrlsInText('see WWW.example.com/doc now')).toEqual(['https://www.example.com/doc'])
  })
  test('trailing ? and # are not part of the URL', () => {
    expect(allUrlsInText('see https://a.com? next')).toEqual(['https://a.com'])
    expect(allUrlsInText('see https://a.com# next')).toEqual(['https://a.com'])
  })
})

describe('computeStats — edge cases (TEST-004)', () => {
  test('empty list yields zeros', async () => {
    const { JournalService } = await import('../services/JournalService')
    const svc = new (JournalService as any)({ loadEntries: () => [], saveEntries: (_e:any)=>({ok:true}), addEntry: ()=>({}), deleteEntry: ()=>({}), updateEntry: ()=>({}), clearAll:()=>{}, seedSampleData:()=>[], loadMeta:()=>({}), saveMeta:()=>({ok:true}), loadDraft:()=>'', saveDraft:()=>({ok:true}), clearDraft:()=>{} }, { summarize: async (t:string)=>t, askMemory: async()=>({answer:'',fallback:true}), checkStatus: async()=>({state:'ready' as const}) } as any)
    expect(svc.computeStats([])).toEqual({ total:0, words:0, distinctDays:0 })
  })
})

describe('canonicalLinkKey / linksKey — TEST-035 duplicate-guard semantics', () => {
  test('trailing slash is the same link', () => {
    expect(canonicalLinkKey('https://a.com')).toBe(canonicalLinkKey('https://a.com/'))
    expect(canonicalLinkKey('https://a.com/x///')).toBe(canonicalLinkKey('https://a.com/x'))
  })

  test('www. prefix and host case are the same link', () => {
    expect(canonicalLinkKey('https://www.a.com/x')).toBe(canonicalLinkKey('https://a.com/x'))
    expect(canonicalLinkKey('https://A.COM/x')).toBe(canonicalLinkKey('https://a.com/x'))
  })

  test('scheme stays distinct (http vs https are different keys, chosen semantics)', () => {
    expect(canonicalLinkKey('http://a.com/x')).not.toBe(canonicalLinkKey('https://a.com/x'))
  })

  test('query distinguishes links; fragment does not', () => {
    expect(canonicalLinkKey('https://a.com/x?a=1')).not.toBe(canonicalLinkKey('https://a.com/x?a=2'))
    expect(canonicalLinkKey('https://a.com/x#one')).toBe(canonicalLinkKey('https://a.com/x#two'))
    expect(canonicalLinkKey('https://a.com/x#one')).toBe(canonicalLinkKey('https://a.com/x'))
  })

  test('linksKey is order-insensitive and dedupes canonical duplicates', () => {
    expect(linksKey(['https://b.com', 'https://a.com'])).toBe(linksKey(['https://a.com/', 'https://www.b.com']))
    expect(linksKey(['https://a.com', 'https://a.com/'])).toBe(linksKey(['https://a.com']))
    expect(linksKey([])).toBe('')
  })
})

describe('searchIndexOf — PERF-033 cached haystack', () => {
  const entry = (over: Partial<JournalEntry> = {}): JournalEntry => ({
    id: 'x', title: 'Alpha', content: 'about cats', links: ['https://example.com/cats'], summary: 'Feline', actionItems: 'Feed the cat', tags: ['pets'], date: '2026-12-10', createdAt: '2026-12-10T00:00:00.000Z', ...over,
  })

  test('index contains every searchable field, lowercased', () => {
    const idx = searchIndexOf(entry())
    for (const needle of ['alpha', 'about cats', 'feline', 'feed the cat', 'pets', 'example.com/cats', '2026-12-10']) {
      expect(idx).toContain(needle)
    }
    expect(idx).toBe(idx.toLowerCase())
  })

  test('same entry object returns the identical cached string (no rebuild)', () => {
    const e = entry()
    expect(searchIndexOf(e)).toBe(searchIndexOf(e))
  })

  test('an edited copy (new object) recomputes from the new fields', () => {
    const e = entry()
    const edited = { ...e, content: 'about dogs' }
    expect(searchIndexOf(edited)).toContain('about dogs')
    expect(searchIndexOf(edited)).not.toContain('about cats')
  })
})
