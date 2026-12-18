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

  // CRIT-027 — report quota failures; the hook keeps the in-memory copy
  // and must tell the user it wasn't saved.
  saveQueue(queue: QueuedSend[]): { ok: boolean; error?: string } {
    try {
      localStorage.setItem(this.key, JSON.stringify(queue))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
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
