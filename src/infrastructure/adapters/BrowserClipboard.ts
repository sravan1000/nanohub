import type { IClipboard } from '../../domain/ports/IClipboard'

// ENG-029 — navigator.clipboard behind a port.
// ENG-034 — reads too (Summary paste); null means blocked/unavailable.
export class BrowserClipboard implements IClipboard {
  async writeText(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      return false
    }
  }
  async readText(): Promise<string | null> {
    try {
      return await navigator.clipboard.readText()
    } catch {
      return null
    }
  }
}
