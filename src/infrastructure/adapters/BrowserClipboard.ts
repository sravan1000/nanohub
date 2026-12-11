import type { IClipboard } from '../../domain/ports/IClipboard'

// ENG-029 — navigator.clipboard behind a port.
export class BrowserClipboard implements IClipboard {
  async writeText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
}
