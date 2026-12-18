import type { ILinkHealth, LinkHealth } from '../../domain/ports/ILinkHealth'

export interface LinkHealthOptions {
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

// FEAT-031 — fetch lives in the adapter only. A HEAD with a 5s abort:
// redirected → moved, 2xx → ok, everything else (non-2xx, network/CORS
// throw, timeout, non-http(s) input) → unreachable. Never throws, and
// never called on list render — only from the detail check action.
export class BrowserLinkHealth implements ILinkHealth {
  private readonly fetchImpl: typeof fetch
  private readonly timeoutMs: number

  constructor(opts: LinkHealthOptions = {}) {
    this.fetchImpl = opts.fetchImpl ?? ((...args) => fetch(...args))
    this.timeoutMs = opts.timeoutMs ?? 5000
  }

  async check(url: string): Promise<LinkHealth> {
    if (!/^https?:\/\//i.test(url)) return 'unreachable'
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const res = await this.fetchImpl(url, {
        method: 'HEAD',
        redirect: 'follow',
        credentials: 'omit',
        signal: controller.signal,
      })
      if (res.redirected) return 'moved'
      return res.ok ? 'ok' : 'unreachable'
    } catch {
      return 'unreachable'
    } finally {
      clearTimeout(timer)
    }
  }
}
