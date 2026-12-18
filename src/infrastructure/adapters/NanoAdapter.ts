import type { INanoService } from '../../domain/ports/INanoService'
import type { IModelPreferences } from '../../domain/ports/IModelPreferences'
import type { IModelProbe } from '../../domain/ports/IModelProbe'
import type { JournalEntry } from '../../domain/entities/JournalEntry'
import type { AskResult, NanoSessionLike, NanoStatus, SummarizeOptions } from '../../domain/entities/NanoTypes'
import type { ModelAvailability, ModelProbeResult } from '../../domain/entities/Models'
import { rankNotesByRelevance } from '../../domain/services/contextRank'

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

export class NanoAdapter implements INanoService, IModelProbe {
  // CRIT-052 — one cached session + summarizer per adapter, keyed by
  // the selected model / summarizer options. Per-call create+destroy
  // paid full session setup on every message; cache is invalidated on
  // model switch or any call failure.
  private cachedSession: NanoSessionLike | null = null
  private cachedSessionModel: string | null = null
  private cachedSummarizer: { key: string; summarizer: { summarize(text: string): Promise<string>; destroy?: () => void } } | null = null

  constructor(private readonly modelPrefs?: IModelPreferences) {}

  private selectedModelKey(): string {
    try {
      return this.modelPrefs?.loadSelected() ?? ''
    } catch {
      return ''
    }
  }

  private async getSession(): Promise<NanoSessionLike> {
    const key = this.selectedModelKey()
    if (this.cachedSession && this.cachedSessionModel === key) return this.cachedSession
    this.destroyCachedSession()
    const session = await this.createSession()
    this.cachedSession = session
    this.cachedSessionModel = key
    return session
  }

  private destroyCachedSession(): void {
    if (this.cachedSession?.destroy) {
      try { this.cachedSession.destroy() } catch { /* noop */ }
    }
    this.cachedSession = null
    this.cachedSessionModel = null
  }

  // When the user picked offline basics in settings, the model paths step
  // aside and callers land on their existing keyword/excerpt fallbacks.
  private forceOffline(): boolean {
    try {
      return this.modelPrefs?.loadSelected() === 'offline-basics'
    } catch {
      return false
    }
  }

  async checkStatus(): Promise<NanoStatus> {
    if (!isBrowser()) return { state: 'unsupported', message: 'SSR', api: 'none' }

    if (window.LanguageModel) {
      try {
        const availability = await window.LanguageModel.availability()
        if (availability === 'available')
          return { state: 'available', message: 'Gemini Nano is available on this device (Chrome)', api: 'LanguageModel' }
        if (availability === 'downloadable')
          return { state: 'downloadable', message: 'Nano is downloadable - create a session to trigger download', api: 'LanguageModel' }
        if (availability === 'downloading')
          return { state: 'downloading', message: 'Nano model is downloading...', api: 'LanguageModel' }
        return { state: 'unavailable', message: 'Nano not available on this Chrome/build', api: 'LanguageModel' }
      } catch (e: unknown) {
        return { state: 'error', message: e instanceof Error ? e.message : String(e), api: 'LanguageModel' }
      }
    }

    if (window.ai?.canCreateTextSession) {
      try {
        const status = await window.ai.canCreateTextSession()
        if (status === 'readily') return { state: 'available', message: 'Nano available via window.ai', api: 'window.ai' }
        if (status === 'after-download') return { state: 'downloadable', message: 'Nano downloadable via window.ai', api: 'window.ai' }
        return { state: 'unavailable', message: `window.ai status: ${status}`, api: 'window.ai' }
      } catch (e: unknown) {
        return { state: 'error', message: e instanceof Error ? e.message : String(e), api: 'window.ai' }
      }
    }

    if (window.Summarizer?.availability) {
      try {
        const s = await window.Summarizer.availability()
        if (s === 'available' || s === 'downloadable') return { state: 'available', message: 'Summarizer API available', api: 'Summarizer' }
      } catch {
        // ignore
      }
    }

    return {
      state: 'unsupported',
      message: 'Chrome Built-in AI not found. Use Chrome 127+ with Gemini Nano enabled: chrome://flags/#optimization-guide-on-device-model',
      api: 'none',
    }
  }

  async createSession(): Promise<NanoSessionLike> {
    if (window.LanguageModel) {
      return window.LanguageModel.create({
        systemPrompt:
          'You are Nano, a helpful on-device assistant for a personal daily journal and automation hub. Be concise, friendly, memory-aware. Use context provided by user. Keep answers under 120 words unless asked longer.',
        expectedInputs: [{ type: 'text', languages: ['en'] }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
      })
    }
    if (window.ai?.createTextSession) {
      return window.ai.createTextSession({
        systemPrompt: 'You are Nano, a helpful on-device assistant for a journal.',
      })
    }
    throw new Error('No Nano session API found. Nano may not be enabled.')
  }

  async prompt(prompt: string, _opts?: { systemPrompt?: string; timeoutMs?: number }): Promise<string> {
    if (this.forceOffline()) throw new Error('offline basics selected — answers come from simple matching over your notes')
    const timeoutMs = _opts?.timeoutMs ?? 15000
    const session = await this.getSession()
    try {
      let result = ''
      const doPrompt = async () => {
        if (session.promptStreaming) {
          const stream = session.promptStreaming(prompt)
          for await (const chunk of stream) {
            result += chunk
          }
        } else if (session.prompt) {
          result = String((await session.prompt(prompt)) || '')
        } else {
          throw new Error('Unknown session API shape')
        }
        return result.trim()
      }
      // PERF-033 — hung prompt times out to fallback (caller handles via fallbackAnswer).
      let timer: ReturnType<typeof setTimeout> | null = null
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('prompt timeout')), timeoutMs)
      })
      try {
        return await Promise.race([doPrompt(), timeout])
      } catch (e) {
        // A failed/timed-out call poisons the cached session — drop it
        // so the next call recreates from a clean slate (CRIT-052).
        this.destroyCachedSession()
        throw e
      } finally {
        if (timer) clearTimeout(timer)
      }
    } catch (e) {
      this.destroyCachedSession()
      throw e
    }
  }

  async summarize(text: string, opts: SummarizeOptions = {}): Promise<string> {
    if (this.forceOffline()) throw new Error('offline basics selected — summaries come from the built-in excerpt')
    if (window.Summarizer?.create) {
      try {
        const key = `${opts.type || 'key-points'}|${opts.format || 'plain-text'}|${opts.length || 'short'}`
        if (this.cachedSummarizer?.key !== key) {
          if (this.cachedSummarizer?.summarizer.destroy) {
            try { this.cachedSummarizer.summarizer.destroy() } catch { /* noop */ }
          }
          const created = await window.Summarizer.create({
            type: opts.type || 'key-points',
            format: opts.format || 'plain-text',
            length: opts.length || 'short',
          })
          this.cachedSummarizer = { key, summarizer: created }
        }
        return await this.cachedSummarizer.summarizer.summarize(text)
      } catch (e) {
        // Poisoned cache entry must not be retried — drop it (CRIT-052).
        if (this.cachedSummarizer?.summarizer.destroy) {
          try { this.cachedSummarizer.summarizer.destroy() } catch { /* noop */ }
        }
        this.cachedSummarizer = null
        console.warn('Summarizer failed, fallback to LanguageModel', e)
      }
    }
    return this.prompt(`Summarize this note in 2-3 short bullet points, keeping key facts:\n\n${text}`)
  }

  // PROD-032 — relevance-ranked context so older notes stay answerable.
  // CRIT-034 — delegates to the shared domain policy chat also uses.
  seedContextRank(question: string, memories: JournalEntry[], limit = 10): JournalEntry[] {
    return rankNotesByRelevance(question, memories, limit)
  }

  async askMemory(question: string, memories: JournalEntry[]): Promise<AskResult> {
    const ranked = this.seedContextRank(question, memories, 10)
    const contextScope = memories.length > ranked.length ? `CONTEXT SCOPE: showing ${ranked.length} of ${memories.length} notes (most relevant to the question, older matches included)` : `CONTEXT SCOPE: showing all ${memories.length} notes`
    const context = ranked
      .map((m) => `- ${m.title}${m.links.length ? ` [links: ${m.links.join(', ')}]` : ''} (${m.date}): ${m.summary || m.content.slice(0, 300)}`)
      .join('\n')

    if (this.forceOffline()) {
      const fallback = this.keywordSearch(question, memories)
      return { ...fallback, status: { state: 'unsupported', message: 'offline basics selected', api: 'none' }, contextScope: memories.length > ranked.length ? contextScope : undefined }
    }

    // CRIT-052 — no availability pre-check round-trip: prompt() itself
    // surfaces unsupported/unavailable as a throw, and only the failure
    // path pays for checkStatus() to name the state honestly.
    try {
      const prompt = `User asks: "${question}"\n\nAnswer ONLY using these notes/links below (do not invent). If not found, say "Not in your notebook" and give closest.\n\nNOTEBOOK:\n${context}\n\n${contextScope}\n\nAnswer concisely, friendly, and cite the note title or link when relevant. If the context scope was truncated, answer only from the shown notes and note that older notes exist beyond this context.`
      const answer = await this.prompt(prompt)
      // Grounded in the notebook whenever context was supplied.
      const status: NanoStatus = { state: 'available', message: 'answered on this device', api: isBrowser() && (window as any).LanguageModel ? 'LanguageModel' : 'window.ai' }
      return { answer, fallback: false, usedNotebook: ranked.length > 0, status, contextScope: memories.length > ranked.length ? contextScope : undefined }
    } catch (e: unknown) {
      const fallback = this.keywordSearch(question, memories)
      const status = await this.checkStatus()
      return { ...fallback, status, error: e instanceof Error ? e.message : String(e) }
    }
  }

  private keywordSearch(question: string, memories: JournalEntry[]): { answer: string; fallback: boolean; usedNotebook: boolean } {
    const qLower = question.toLowerCase()
    const scored = memories
      .map((m) => {
        const combined = `${m.title} ${m.content} ${m.summary} ${m.links.join(' ')}`.toLowerCase()
        const score = qLower
          .split(/\s+/)
          .filter((w) => w.length > 2 && combined.includes(w)).length
        return { m, score }
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)

    if (scored.length === 0) {
      const last = memories[memories.length - 1]
      return {
        answer: `No strong match in your notebook for "${question}". Closest note:\n\n${last?.title || 'No notes yet'} - ${(last?.summary || last?.content || '').slice(0, 200)}`,
        fallback: true,
        // ENG-035 — a no-score closest-note is not grounded.
        usedNotebook: false,
      }
    }
    const best = scored[0]!.m
    const linkLine = best.links.length ? `\nLinks: ${best.links.join(', ')}` : ''
    return {
      answer: `Based on "${best.title}" (${best.date})${linkLine}:\n${best.summary || best.content.slice(0, 400)}`,
      fallback: true,
      usedNotebook: true,
    }
  }

  async modelAvailability(id: string): Promise<ModelAvailability> {
    if (id === 'offline-basics') return 'available'
    if (id !== 'gemini-nano') return 'not-here'
    const state = (await this.checkStatus()).state
    if (state === 'available') return 'available'
    if (state === 'downloadable' || state === 'downloading') return 'downloadable'
    return 'not-here'
  }

  async probeModel(id: string): Promise<ModelProbeResult> {
    if (id === 'offline-basics') {
      const sample: JournalEntry[] = [
        { id: 'probe-1', title: 'banana bread', content: 'flour sugar banana oven', links: [], summary: '', date: '2026-01-01', createdAt: '2026-01-01T00:00:00.000Z' },
        { id: 'probe-2', title: 'standup notes', content: 'shipped the settings page', links: [], summary: '', date: '2026-01-02', createdAt: '2026-01-02T00:00:00.000Z' },
      ]
      const result = this.keywordSearch('banana bread flour', sample)
      const ok = result.usedNotebook && result.answer.includes('banana bread')
      return ok
        ? { ok: true, detail: 'works — simple matching over your notes (built-in self-check, no model call).' }
        : { ok: false, detail: 'built-in matching did not answer as expected. try again.' }
    }
    if (id !== 'gemini-nano') return { ok: false, detail: 'that model is not here.' }
    if (!isBrowser() || !window.LanguageModel) {
      return { ok: false, detail: 'gemini nano is not available in this browser. try chrome, or pick offline basics.' }
    }
    try {
      const availability = await window.LanguageModel.availability()
      if (availability === 'downloadable' || availability === 'downloading') {
        return { ok: false, detail: 'gemini nano is still downloading on this device — try again in a bit, or pick offline basics.' }
      }
      if (availability !== 'available') {
        return { ok: false, detail: 'gemini nano is not available on this device yet. try chrome, or pick offline basics.' }
      }
      // CRIT-049 — probe through the real session path (createSession:
      // systemPrompt + expected inputs/outputs, streaming prompt), the
      // same shape chat/ask actually use. A bare create({}) passing
      // proved nothing about the real calls.
      const session = await this.createSession()
      try {
        let reply = ''
        if (session.promptStreaming) {
          for await (const chunk of session.promptStreaming('Reply with the word: ok')) reply += chunk
        } else {
          reply = String((await session.prompt?.('Reply with the word: ok')) ?? '')
        }
        const ok = reply.trim().length > 0
        return ok
          ? { ok: true, detail: 'works — gemini nano answered on this device.' }
          : { ok: false, detail: 'gemini nano did not answer. try again.' }
      } finally {
        try { session.destroy?.() } catch { /* noop */ }
      }
    } catch {
      return { ok: false, detail: 'gemini nano could not start here. try again, or pick offline basics.' }
    }
  }
}
