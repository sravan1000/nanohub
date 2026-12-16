// ENG-029 — clipboard behind a port; false means unavailable.
// ENG-034 — reads return null when blocked/unavailable (never throw).
export interface IClipboard {
  writeText(text: string): Promise<boolean>
  readText(): Promise<string | null>
}
