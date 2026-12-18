export type NanoState = 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'unsupported' | 'error' | 'checking'

export interface NanoStatus {
  state: NanoState
  message: string
  api?: 'LanguageModel' | 'window.ai' | 'Summarizer' | 'transformers' | 'none'
}

export interface SummarizeOptions {
  type?: 'key-points' | 'tl-dr' | 'teaser'
  format?: 'plain-text' | 'bulleted'
  length?: 'short' | 'medium' | 'long'
}

export interface AskResult {
  answer: string
  fallback: boolean
  // ENG-035 — structured grounding signal (never string-sniffed).
  usedNotebook?: boolean
  status?: NanoStatus
  error?: string
  contextScope?: string
}

export interface NanoSessionLike {
  prompt?: (prompt: string) => Promise<unknown>
  promptStreaming?: (prompt: string) => AsyncIterable<string> | ReadableStream<string>
  destroy?: () => void
}

// Ambient type declarations for Chrome Built-in AI
declare global {
  interface Window {
    LanguageModel?: {
      availability: () => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
      create: (options: Record<string, unknown>) => Promise<NanoSessionLike>
    }
    Summarizer?: {
      availability?: () => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
      create: (options: Record<string, unknown>) => Promise<{
        summarize: (text: string) => Promise<string>
        destroy?: () => void
      }>
    }
    ai?: {
      canCreateTextSession?: () => Promise<'readily' | 'after-download' | 'no'>
      createTextSession?: (options: Record<string, unknown>) => Promise<NanoSessionLike>
      LanguageModel?: unknown
    }
  }
}
