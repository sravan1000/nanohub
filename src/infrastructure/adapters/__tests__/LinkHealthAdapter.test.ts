// FEAT-031 — link-health mapping tests (stubbed fetch, no network).
// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { LinkHealthAdapter } from '../LinkHealthAdapter'

function stubFetch(res: { type: string; ok: boolean; status: number } | 'throw') {
  ;(globalThis as any).fetch = async () => {
    if (res === 'throw') throw new Error('net down')
    return res
  }
}

describe('LinkHealthAdapter — FEAT-031', () => {
  test('ok response maps to ok', async () => {
    stubFetch({ type: 'basic', ok: true, status: 200 })
    await expect(new LinkHealthAdapter().check('https://example.com')).resolves.toBe('ok')
  })

  test('opaque redirect maps to redirected', async () => {
    stubFetch({ type: 'opaqueredirect', ok: false, status: 0 })
    await expect(new LinkHealthAdapter().check('https://example.com/old')).resolves.toBe('redirected')
  })

  test('4xx maps to unreachable; fetch throw maps to unreachable', async () => {
    stubFetch({ type: 'basic', ok: false, status: 404 })
    await expect(new LinkHealthAdapter().check('https://example.com/missing')).resolves.toBe('unreachable')
    stubFetch('throw')
    await expect(new LinkHealthAdapter().check('https://dead.example')).resolves.toBe('unreachable')
  })
})
