import type { ChatDensity, IChatPrefs } from '../../domain/ports/IChatPrefs'
import { STORAGE_KEYS } from '../persistence/keys'

// ENG-029 — localStorage density + handoff for chat (owns CHAT_DENSITY and
// HANDOFF keys). Presentation only sees the port.
export class LocalStorageChatPrefs implements IChatPrefs {
  loadDensity(): ChatDensity {
    try {
      return localStorage.getItem(STORAGE_KEYS.CHAT_DENSITY) === 'compact' ? 'compact' : 'full'
    } catch {
      return 'full'
    }
  }

  saveDensity(d: ChatDensity): void {
    try {
      localStorage.setItem(STORAGE_KEYS.CHAT_DENSITY, d)
    } catch {
      /* noop */
    }
  }

  loadWithNotebook(): boolean {
    try {
      return localStorage.getItem(STORAGE_KEYS.CHAT_WITH_NOTEBOOK) !== '0'
    } catch {
      return true
    }
  }

  saveWithNotebook(on: boolean): void {
    try {
      localStorage.setItem(STORAGE_KEYS.CHAT_WITH_NOTEBOOK, on ? '1' : '0')
    } catch {
      /* noop */
    }
  }

  consumeHandoff(): string | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.HANDOFF)
      if (!raw) return null
      localStorage.removeItem(STORAGE_KEYS.HANDOFF)
      const parsed = JSON.parse(raw) as { text?: string }
      return parsed.text || null
    } catch {
      return null
    }
  }

  onHandoff(cb: (text: string) => void): () => void {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.HANDOFF) {
        const text = this.consumeHandoff()
        if (text) cb(text)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }
}
