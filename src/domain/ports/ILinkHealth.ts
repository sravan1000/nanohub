// FEAT-031 — saved-link reachability behind a port; the adapter owns
// fetch + timeout. `check` never throws: any failure is 'unreachable'.
export type LinkHealth = 'ok' | 'moved' | 'unreachable'

export interface ILinkHealth {
  check(url: string): Promise<LinkHealth>
}
