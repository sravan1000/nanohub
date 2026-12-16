// FEAT-031 — saved-link reachability behind a port (never from
// presentation). The adapter owns fetch + timeout; the detail view
// renders the state inline. Explicit user action only — never on list render.
export type LinkHealth = 'ok' | 'redirected' | 'unreachable'

export interface ILinkHealth {
  check(url: string): Promise<LinkHealth>
}
