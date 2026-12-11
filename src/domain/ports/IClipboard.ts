// ENG-029 — clipboard behind a port; false means unavailable.
export interface IClipboard {
  writeText(text: string): Promise<boolean>
}
