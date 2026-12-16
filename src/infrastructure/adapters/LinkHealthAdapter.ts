import type { ILinkHealth, LinkHealth } from '../../domain/ports/ILinkHealth'

// FEAT-031 — fetch is adapter-owned. `redirect: 'manual'` surfaces a
// redirect as an opaque response (status 0) without following it; a
// 5s abort keeps a dead host from hanging the detail view.
const TIMEOUT_MS = 5000

export class LinkHealthAdapter implements ILinkHealth {
  async check(url: string): Promise<LinkHealth> {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(url, { method: 'GET', redirect: 'manual', signal: ctrl.signal })
      if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) return 'redirected'
      if (res.ok) return 'ok'
      return 'unreachable'
    } catch {
      return 'unreachable'
    } finally {
      clearTimeout(timer)
    }
  }
}
