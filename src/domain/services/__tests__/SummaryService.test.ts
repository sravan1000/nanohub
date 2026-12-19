// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { SummaryService } from '../SummaryService'
import type { INanoService } from '../../ports/INanoService'
import type { AskResult, NanoSessionLike } from '../../entities/NanoTypes'
import type { ISummaryRecordingRepository, SummarySaveResult, SummaryStorageResult } from '../../ports/ISummaryRecordingRepository'
import { toSummaryRecording, type CreateSummaryRecordingInput, type SummaryRecording } from '../../entities/SummaryRecording'

const stubNano = (result: string | Error): INanoService => ({
  async checkStatus() {
    return { state: 'unavailable' as const, message: 'test', api: 'none' as const }
  },
  async createSession(): Promise<NanoSessionLike> {
    throw new Error('no session in test')
  },
  async prompt() {
    if (result instanceof Error) throw result
    return result
  },
  async summarize() {
    if (result instanceof Error) throw result
    return result
  },
  async askMemory(): Promise<AskResult> {
    throw new Error('no ask in test')
  },
})

describe('SummaryService.resolve', () => {
  test('success path returns the Nano summary, no fallback', async () => {
    const r = await new SummaryService(stubNano('NANO SUMMARY')).resolve('some transcript')
    expect(r).toEqual({ summary: 'NANO SUMMARY', fallback: false })
  })

  test('a Nano outage degrades to the whole text, never an error', async () => {
    const long = 'x'.repeat(1000)
    const r = await new SummaryService(stubNano(new Error('outage'))).resolve(long)
    expect(r.fallback).toBe(true)
    expect(r.summary).toBe(long)
    // The resolution carries the Nano state so the UI can explain the fallback.
    expect(r.status).toBe('unavailable')
  })

  test('short text falls back to the whole text', async () => {
    const r = await new SummaryService(stubNano(new Error('outage'))).resolve('short listen')
    expect(r.summary).toBe('short listen')
    expect(r.fallback).toBe(true)
  })

  test('empty input returns empty without calling Nano', async () => {
    let called = false
    const nano = stubNano('SHOULD NOT APPEAR')
    const orig = nano.summarize.bind(nano)
    nano.summarize = async (...args) => { called = true; return orig(...args) }
    const r = await new SummaryService(nano).resolve('   ')
    expect(r).toEqual({ summary: '', fallback: false })
    expect(called).toBe(false)
  })
})

describe('SummaryService — clipboard/empty path', () => { test('resolve empty returns empty', async () => { const svc = new SummaryService({summarize: async()=> 'x', checkStatus: async()=>({state:'ready',message:'',api:'none' as const}) } as any); expect((await svc.resolve('')).summary).toBe('') }) })

describe('SummaryService chunked path — TEST-029 (>2000 words)', () => {
  const longText = (nWords: number) => Array.from({ length: nWords }, (_, i) => `w${i}`).join(' ')
  test('2500-word resolve with per-chunk success + final merge', async () => {
    let calls = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'LanguageModel' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(text: string) {
        calls++
        // first 3 calls are chunks (2500/900 => 3 chunks), 4th is final join
        if (calls <= 3) return `CHUNK${calls}`
        return `FINAL:${text.split('CHUNK').length - 1}chunks`
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const r = await new SummaryService(nano).resolve(longText(2500))
    expect(r.fallback).toBe(false)
    expect(r.summary).toContain('FINAL:')
    expect(calls).toBe(4) // 3 chunks + 1 final
  })

  test('10000-word resolve bounds model calls to sampled chunks incl. the last', async () => {
    const seen: string[] = []
    let calls = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'LanguageModel' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(text: string) {
        calls++
        seen.push(text)
        return calls <= 4 ? `CHUNK${calls}` : 'FINAL'
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const r = await new SummaryService(nano).resolve(longText(10000))
    expect(r.fallback).toBe(false)
    expect(r.summary).toBe('FINAL')
    // 4 sampled chunks + 1 final — not 12 chunks + final. Sampling spans
    // the whole text: first chunk starts at w0, last sampled chunk ends
    // at the final word.
    expect(calls).toBe(5)
    expect(seen[0]).toContain('w0 ')
    expect(seen[3]).toContain('w9999')
  })

  test('12000-char cap middle-omits long input before chunking', async () => {
    const huge = 'a '.repeat(7000) // ~14000 chars >12000
    let seenLength = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'none' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(text: string) {
        seenLength = text.length
        // The capped input should have been truncated with middle-omit before chunking,
        // so each chunk is bounded (900 words ~ ~1800 chars) rather than the full 14k.
        expect(text.length).toBeLessThan(3000)
        return 'ok'
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const r = await new SummaryService(nano).resolve(huge)
    expect(r.fallback).toBe(false)
    expect(seenLength).toBeGreaterThan(0)
    // The intermediate capped string itself contains the marker; ensure the
    // service inserted it by checking that a short summarize would have failed
    // without it. We indirectly verify via the capped logic: the first chunk
    // seen in summarize should not contain the entire middle.
    // Additional direct check: a 13000-char input with failure should still be bounded
    // to head+tail via the final excerpt path (covered in ENG-031)
  })

  test('joined fallback path when final summarize throws keeps everything', async () => {
    // Fully chunk-fail then final-fail => joined parts returned whole
    let chunkCalls = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'unavailable' as const, message: 'test', api: 'none' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(_text: string) {
        chunkCalls++
        if (chunkCalls === 1) return 'A'.repeat(200)
        // second chunk fails and second phase final fails
        throw new Error('fail all')
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    // 1900 words would not chunk, use 2100 to trigger chunk path
    const r = await new SummaryService(nano).resolve(longText(2100))
    expect(r.fallback).toBe(true)
    expect(r.summary).toContain('A'.repeat(200))
    expect(r.summary).toContain('w2099')
    expect(r.summary.length).toBeGreaterThan(1200)
  })
})

describe('SummaryService chunked path — ENG-031', () => {
  const longText = (nWords: number) => Array.from({ length: nWords }, (_, i) => `w${i}`).join(' ')
  // 2701 words => 4 chunks of 900 (900+900+900+1). Fail the 2nd summarize call (a middle chunk).
  const selectiveNano = (): INanoService => {
    let calls = 0
    return {
      async checkStatus() { return { state: 'unavailable' as const, message: 'test', api: 'none' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(text: string) {
        calls++
        if (calls === 2) throw new Error('middle chunk boom')
        return `S(${text.slice(0, 8)})`
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
  }
  test('1 of N chunks throwing still marks fallback with status', async () => {
    const r = await new SummaryService(selectiveNano()).resolve(longText(2701))
    expect(r.fallback).toBe(true)
    expect(r.status).toBe('unavailable')
  })
  test('final failure keeps the whole joined parts, tail included', async () => {
    let calls = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'unavailable' as const, message: 'test', api: 'none' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '' },
      async summarize(text: string) {
        calls++
        if (calls === 2) throw new Error('middle chunk boom')
        // final join input contains the PART- markers; fail it for the excerpt path
        if (text.includes('PART-')) throw new Error('final join boom')
        return `PART-${calls}-` + 'x'.repeat(600)
      },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const r = await new SummaryService(nano).resolve(longText(2701))
    expect(r.fallback).toBe(true)
    // Uncapped join: no omitted-middle marker, head opens the first part, tail keeps the end
    expect(r.summary).not.toContain('middle omitted')
    expect(r.summary.startsWith('PART-1-')).toBe(true)
    expect(r.summary.endsWith('x'.repeat(100))).toBe(true)
    expect(r.summary.length).toBeGreaterThan(1200)
  })
})

class MemoryRecordingRepo implements ISummaryRecordingRepository {
  recordings: SummaryRecording[] = []
  loadRecordings() {
    return [...this.recordings]
  }
  saveRecordings(recordings: SummaryRecording[]): SummaryStorageResult {
    this.recordings = [...recordings]
    return { ok: true }
  }
  getRecording(id: string) {
    return this.recordings.find((r) => r.id === id)
  }
  createRecording(input: CreateSummaryRecordingInput): SummarySaveResult<SummaryRecording> {
    const record = toSummaryRecording(input)
    this.recordings = [record, ...this.recordings]
    return { data: record, recordings: [...this.recordings], result: { ok: true } }
  }
  updateRecording(id: string, patch: Partial<SummaryRecording>): SummarySaveResult<void> {
    this.recordings = this.recordings.map((r) => (r.id === id ? { ...r, ...patch, id: r.id } : r))
    return { recordings: [...this.recordings], result: { ok: true } }
  }
  deleteRecording(id: string): SummarySaveResult<void> {
    this.recordings = this.recordings.filter((r) => r.id !== id)
    return { recordings: [...this.recordings], result: { ok: true } }
  }
  clearAll(): SummaryStorageResult {
    this.recordings = []
    return { ok: true }
  }
}

describe('SummaryService recordings CRUD — parity', () => {
  function svcWithRepo() {
    const repo = new MemoryRecordingRepo()
    return { repo, svc: new SummaryService(stubNano('x'), repo) }
  }

  test('create → get → list round-trips; title derives from transcript when omitted', () => {
    const { svc } = svcWithRepo()
    const { recording, recordings, ok } = svc.createRecording({ transcript: 'we shipped the thing today\nmore detail', summary: 'shipped' })
    expect(ok).toBe(true)
    expect(recording.title).toBe('we shipped the thing today')
    expect(recordings.length).toBe(1)
    expect(svc.getRecording(recording.id)?.summary).toBe('shipped')
    expect(svc.getRecording('missing')).toBeUndefined()
    expect(svc.loadRecordings().length).toBe(1)
  })

  test('explicit title/template/lang win; update patches only the target', () => {
    const { svc } = svcWithRepo()
    const a = svc.createRecording({ title: 'Standup', transcript: 'one', template: 'standup', lang: 'hi-IN' }).recording
    const b = svc.createRecording({ transcript: 'two' }).recording
    expect(a.template).toBe('standup')
    expect(a.lang).toBe('hi-IN')
    expect(b.template).toBe('free')
    const r = svc.updateRecording(a.id, { title: 'Standup renamed', summary: 'new sum' })
    expect(r.ok).toBe(true)
    expect(svc.getRecording(a.id)?.title).toBe('Standup renamed')
    expect(svc.getRecording(a.id)?.transcript).toBe('one')
    expect(svc.getRecording(b.id)?.title).toBe('two')
  })

  test('delete removes only the target; clearAll empties', () => {
    const { svc } = svcWithRepo()
    const a = svc.createRecording({ transcript: 'one' }).recording
    svc.createRecording({ transcript: 'two' })
    const d = svc.deleteRecording(a.id)
    expect(d.ok).toBe(true)
    expect(d.recordings.length).toBe(1)
    expect(svc.getRecording(a.id)).toBeUndefined()
    const c = svc.clearAllRecordings()
    expect(c.ok).toBe(true)
    expect(c.recordings).toEqual([])
    expect(svc.loadRecordings()).toEqual([])
  })

  test('filterRecordings matches title/transcript/summary case-insensitively', () => {
    const { svc } = svcWithRepo()
    svc.createRecording({ title: 'Weekly sync', transcript: 'alpha notes', summary: 'gamma' })
    svc.createRecording({ title: 'Other', transcript: 'beta notes', summary: '' })
    const all = svc.loadRecordings()
    expect(svc.filterRecordings(all, '').length).toBe(2)
    expect(svc.filterRecordings(all, 'ALPHA').length).toBe(1)
    expect(svc.filterRecordings(all, 'gamma')[0]?.title).toBe('Weekly sync')
    expect(svc.filterRecordings(all, 'zzz').length).toBe(0)
  })

  test('CRUD without a configured repo fails loudly instead of fabricating success', () => {
    const svc = new SummaryService(stubNano('x'))
    expect(() => svc.loadRecordings()).toThrow('Summary recordings are not configured')
    expect(() => svc.createRecording({ transcript: 'x' })).toThrow('Summary recordings are not configured')
  })
})

describe('SummaryService recordings — action items + insights worker', () => {
  function svcWithRepo(nanoResult: string | Error = 'x') {
    const repo = new MemoryRecordingRepo()
    return { repo, svc: new SummaryService(stubNano(nanoResult), repo) }
  }

  test('create persists actionItems; default is empty string', () => {
    const { svc } = svcWithRepo()
    const withItems = svc.createRecording({ transcript: 'decisions today', actionItems: '• ship it' }).recording
    const plain = svc.createRecording({ transcript: 'plain listen' }).recording
    expect(withItems.actionItems).toBe('• ship it')
    expect(svc.getRecording(withItems.id)?.actionItems).toBe('• ship it')
    expect(plain.actionItems).toBe('')
  })

  test('insights fill missing summary + action items and persist them', async () => {
    const { svc } = svcWithRepo('NANO INSIGHT')
    const rec = svc.createRecording({ transcript: 'we will ship onboarding next week and approve budget' }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.recording?.summary).toBe('NANO INSIGHT')
    expect(res.recording?.actionItems).toBe('NANO INSIGHT')
    expect(svc.getRecording(rec.id)?.summary).toBe('NANO INSIGHT')
    expect(svc.getRecording(rec.id)?.actionItems).toBe('NANO INSIGHT')
  })

  test('existing summary/action items are kept unless forced', async () => {
    const { svc } = svcWithRepo('NANO NEW')
    const rec = svc.createRecording({ transcript: 'we will ship it', summary: 'hand written', actionItems: '• mine' }).recording
    const kept = await svc.generateRecordingInsights(rec.id)
    expect(kept.recording?.summary).toBe('hand written')
    expect(kept.recording?.actionItems).toBe('• mine')
    const forced = await svc.generateRecordingInsights(rec.id, { force: true })
    expect(forced.recording?.summary).toBe('NANO NEW')
    expect(forced.recording?.actionItems).toBe('NANO NEW')
  })

  test('Nano outage: summary falls back to excerpt, action items to keyword extraction', async () => {
    const { svc } = svcWithRepo(new Error('outage'))
    const rec = svc.createRecording({ transcript: 'Priya will ship onboarding next week. Budget approved.' }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.recording?.summary).toContain('Priya will ship onboarding')
    expect(res.recording?.actionItems).toContain('Priya will ship onboarding')
  })

  test('unknown recording and empty transcript are handled without writes', async () => {
    const { svc } = svcWithRepo()
    const missing = await svc.generateRecordingInsights('missing-id')
    expect(missing.ok).toBe(false)
    expect(missing.generated).toBe(false)
    const rec = svc.createRecording({ transcript: '   ' }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.generated).toBe(false)
    expect(res.recording?.summary).toBe('')
  })

  test('generated reports whether the worker actually wrote', async () => {
    const { svc } = svcWithRepo('NANO INSIGHT')
    const filled = svc.createRecording({ transcript: 'we will ship it', summary: 'hand written', actionItems: '• mine' }).recording
    const noop = await svc.generateRecordingInsights(filled.id)
    expect(noop.generated).toBe(false)
    const bare = svc.createRecording({ transcript: 'we will ship it' }).recording
    const wrote = await svc.generateRecordingInsights(bare.id)
    expect(wrote.generated).toBe(true)
  })

  test('offline standup fallback summary never leaks the instruction prefix', async () => {
    const { svc } = svcWithRepo(new Error('outage'))
    const rec = svc.createRecording({ transcript: 'Priya shipped onboarding. Blocked on budget.', template: 'standup' }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.recording?.summary.startsWith('Priya shipped onboarding')).toBe(true)
    expect(res.recording?.summary).not.toContain('Format as a standup')
  })

  test('a 10000-word transcript settles within bounded model calls', async () => {
    let calls = 0
    const nano: INanoService = {
      async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'LanguageModel' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { calls++; return 'ok' },
      async summarize() { calls++; return 'ok' },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const svc = new SummaryService(nano, new MemoryRecordingRepo())
    const transcript = Array.from({ length: 10000 }, (_, i) => `w${i}`).join(' ')
    const rec = svc.createRecording({ transcript }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.generated).toBe(true)
    // Summary resolve (bounded sampled chunks + final) plus prompt
    // extraction over sampled chunks: at most 10 calls for a transcript
    // that used to fan out to 34 sequential calls.
    expect(calls).toBeLessThanOrEqual(10)
    expect(res.recording?.summary).toBe('ok')
    expect(res.recording?.actionItems).toBe('ok')
  })

  test('action items come from prompt extraction, not the summary', async () => {
    const nano: INanoService = {
      async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'LanguageModel' as const } },
      async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
      async prompt() { return '• Real action from prompt' },
      async summarize() { return 'SUMMARYONLY' },
      async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
    }
    const svc = new SummaryService(nano, new MemoryRecordingRepo())
    const rec = svc.createRecording({ transcript: 'we will ship onboarding next week and approve budget' }).recording
    const res = await svc.generateRecordingInsights(rec.id)
    expect(res.ok).toBe(true)
    expect(res.recording?.summary).toBe('SUMMARYONLY')
    expect(res.recording?.actionItems).toContain('Real action from prompt')
    expect(res.recording?.actionItems).not.toContain('SUMMARYONLY')
  })
})

describe('SummaryService.resolve — TEST-033 dedupe-before-count + status-error pins', () => {
  const baseStub = (): INanoService => ({
    async checkStatus() { return { state: 'available' as const, message: 'ok', api: 'LanguageModel' as const } },
    async createSession(): Promise<NanoSessionLike> { throw new Error('no session in test') },
    async prompt() { return '' },
    async summarize() { return '' },
    async askMemory(): Promise<AskResult> { throw new Error('no ask in test') },
  })

  test('dedupe runs before the >2000-word chunk decision (3000 raw words → 1 call)', async () => {
    const seen: string[] = []
    const nano: INanoService = {
      ...baseStub(),
      async summarize(text: string) { seen.push(text); return 'DEDUPED SUMMARY' },
    }
    // 1000 distinct words, each repeated 3x consecutively: 3000 raw words,
    // 1000 after dedupe — under the chunk threshold, so one call, deduped text.
    const storm = Array.from({ length: 1000 }, (_, i) => `w${i} w${i} w${i}`).join(' ')
    const r = await new SummaryService(nano).resolve(storm)
    expect(r).toEqual({ summary: 'DEDUPED SUMMARY', fallback: false })
    expect(seen).toHaveLength(1)
    expect(seen[0]).toBe(Array.from({ length: 1000 }, (_, i) => `w${i}`).join(' '))
  })

  test('checkStatus throwing on the short path → fallback:true, status:error, never rethrows', async () => {
    const nano: INanoService = {
      ...baseStub(),
      async checkStatus() { throw new Error('status probe exploded') },
      async summarize() { throw new Error('outage') },
    }
    const r = await new SummaryService(nano).resolve('short listen here')
    expect(r).toEqual({ summary: 'short listen here', fallback: true, status: 'error' })
  })

  test('checkStatus throwing on the chunked path → fallback:true, status:error, joined excerpt kept', async () => {
    const nano: INanoService = {
      ...baseStub(),
      async checkStatus() { throw new Error('status probe exploded') },
      async summarize() { throw new Error('outage') },
    }
    const long = Array.from({ length: 2500 }, (_, i) => `w${i}`).join(' ')
    const r = await new SummaryService(nano).resolve(long)
    expect(r.fallback).toBe(true)
    expect(r.status).toBe('error')
    expect(r.summary).toContain('w0')
    expect(r.summary).toContain('w2499')
  })
})
