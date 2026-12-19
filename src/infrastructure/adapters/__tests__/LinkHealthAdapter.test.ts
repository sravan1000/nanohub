// FEAT-031 — link health classification pins. The adapter owns fetch +
// timeout; these tests drive it with fake fetch implementations only
// (never the real network).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { BrowserLinkHealth } from '../LinkHealthAdapter'

const resp = (ok: boolean, redirected = false, status = ok ? 200 : 404) =>
  ({ ok, redirected, status }) as Response

describe('BrowserLinkHealth.check — FEAT-031', () => {
  test('2xx response is ok; sends HEAD with an abort signal', async () => {
    let seenInit: RequestInit | undefined
    const health = new BrowserLinkHealth({
      fetchImpl: async (_url, init) => {
        seenInit = init
        return resp(true)
      },
    })
    expect(await health.check('https://example.com/page')).toBe('ok')
    expect(seenInit?.method).toBe('HEAD')
    expect(seenInit?.signal).toBeInstanceOf(AbortSignal)
  })

  test('redirected response is moved', async () => {
    const health = new BrowserLinkHealth({ fetchImpl: async () => resp(true, true) })
    expect(await health.check('https://example.com/old')).toBe('moved')
  })

  test('non-2xx response is unreachable', async () => {
    const health = new BrowserLinkHealth({ fetchImpl: async () => resp(false, false, 404) })
    expect(await health.check('https://example.com/gone')).toBe('unreachable')
  })

  test('network throw is unreachable, never throws', async () => {
    const health = new BrowserLinkHealth({
      fetchImpl: async () => {
        throw new TypeError('Failed to fetch')
      },
    })
    expect(await health.check('https://invalid.example/')).toBe('unreachable')
  })

  test('hanging fetch aborts at the timeout as unreachable', async () => {
    const health = new BrowserLinkHealth({
      timeoutMs: 20,
      fetchImpl: (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('aborted', 'AbortError')),
          )
        }),
    })
    expect(await health.check('https://slow.example/')).toBe('unreachable')
  })

  test('non-http(s) input fails closed without fetching', async () => {
    let calls = 0
    const health = new BrowserLinkHealth({
      fetchImpl: async () => {
        calls += 1
        return resp(true)
      },
    })
    expect(await health.check('javascript:alert(1)')).toBe('unreachable')
    expect(await health.check('')).toBe('unreachable')
    expect(calls).toBe(0)
  })
})
