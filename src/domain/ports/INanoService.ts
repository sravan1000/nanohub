import type { AskResult, NanoSessionLike, NanoStatus, SummarizeOptions } from '../entities/NanoTypes'
import type { JournalEntry } from '../entities/JournalEntry'

export interface INanoService {
  checkStatus(): Promise<NanoStatus>
  createSession(): Promise<NanoSessionLike>
  prompt(prompt: string, opts?: { systemPrompt?: string; timeoutMs?: number; maxNewTokens?: number }): Promise<string>
  summarize(text: string, opts?: SummarizeOptions): Promise<string>
  askMemory(question: string, memories: JournalEntry[]): Promise<AskResult>
}
