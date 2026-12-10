// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { SUMMARY_FALLBACK_CHARS, SummaryService } from '../SummaryService'
import type { INanoService } from '../../ports/INanoService'
import type { AskResult, NanoSessionLike } from '../../entities/NanoTypes'

const stubNano = (result: string | Error): INanoService => ({
  async checkStatus() {
    return { state: 'unavailable' as const, message: 'test', api: 'none' as const }
  },
  async createSession(): Promise<NanoSessionLike> {
    throw new Error('no session in test')
  },
  async prompt() {
    return ''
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

  test('a Nano outage degrades to the head excerpt, never an error', async () => {
    const long = 'x'.repeat(1000)
    const r = await new SummaryService(stubNano(new Error('outage'))).resolve(long)
    expect(r.fallback).toBe(true)
    expect(r.summary).toBe(long.slice(0, SUMMARY_FALLBACK_CHARS))
    expect(r.summary.length).toBe(SUMMARY_FALLBACK_CHARS)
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
