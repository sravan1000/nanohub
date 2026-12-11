// ENG-029 — print + file download behind a port.
export interface IChatShare {
  print(): void
  downloadText(filename: string, text: string, mime: string): void
}
