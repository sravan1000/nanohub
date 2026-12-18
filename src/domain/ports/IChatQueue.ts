// FEAT-032 — offline send queue behind a port so the hook never touches
// localStorage directly.
export interface QueuedSend {
  id: string
  text: string
  sessionId?: string
  createdAt: string
}

export interface IChatQueue {
  loadQueue(): QueuedSend[]
  /** CRIT-027 — writes report failure (§7); callers must not announce
   *  "queued" for a save that didn't land. */
  saveQueue(queue: QueuedSend[]): { ok: boolean; error?: string }
  clearQueue(): void
}
