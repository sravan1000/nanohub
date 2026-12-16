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
  saveQueue(queue: QueuedSend[]): void
  clearQueue(): void
}
