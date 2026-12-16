import type { IChatQueue, QueuedSend } from '../../domain/ports/IChatQueue'

// FEAT-032 — persisted offline queue (nano-hub:chat:queue:v1).
export class LocalStorageChatQueue implements IChatQueue {
  private key = 'nano-hub:chat:queue:v1'

  loadQueue(): QueuedSend[] {
    try {
      const raw = localStorage.getItem(this.key)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed as QueuedSend[] : []
    } catch {
      return []
    }
  }

  saveQueue(queue: QueuedSend[]): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(queue))
    } catch {
      // quota — ignore, hook keeps in-memory copy
    }
  }

  clearQueue(): void {
    try {
      localStorage.removeItem(this.key)
    } catch {
      // noop
    }
  }
}
