import type { IChatShare } from '../../domain/ports/IChatShare'

// ENG-029 — print + blob download behind a port.
export class BrowserChatShare implements IChatShare {
  print(): void {
    window.print()
  }

  downloadText(filename: string, text: string, mime: string): void {
    const blob = new Blob([text], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
