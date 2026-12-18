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

// Qwen (open model, Transformers.js) — selected only after its probe passes;
// the probe is what downloads the weights (cached by the browser afterwards).
export const QWEN_MODEL_ID = 'qwen2.5-1.5b'
const QWEN_HF_ID = 'onnx-community/Qwen2.5-1.5B-Instruct'
const QWEN_SYSTEM_PROMPT =
  'You are a helpful assistant for a personal daily journal and automation hub. Be concise, friendly, memory-aware. Use context provided by user. Keep answers under 120 words unless asked longer.'
// Generation (not the first-time download) must always settle: callers keep
// excerpt/keyword fallbacks, so a slow device degrades instead of hanging
// the UI on "being prepared…" forever.
const QWEN_DEFAULT_GENERATE_TIMEOUT_MS = 120000

// PERF-033 — keywordSearch's per-entry lowercase haystack, cached per entry
// object (WeakMap: edited entries are new objects, so no stale hits; the
// adapter is the only place this narrower title/content/summary/links
// combination is needed, distinct from the filter haystack in the entity).
const keywordIndexCache = new WeakMap<object, string>()
function keywordIndexOf(m: { title: string; content: string; summary: string; links: string[] }): string {
  let idx = keywordIndexCache.get(m)
  if (idx === undefined) {
    idx = `${m.title} ${m.content} ${m.summary} ${m.links.join(' ')}`.toLowerCase()
    keywordIndexCache.set(m, idx)
  }
  return idx
}

export interface QwenMessage {
  role: string
  content: string
}

/** One Transformers.js text-generation call, reduced to the shape we use. */
export type QwenPipelineFn = (
  messages: QwenMessage[],
  opts: { max_new_tokens: number },
) => Promise<unknown>

/** Loads the Qwen pipeline (first call downloads the model). Injectable for tests. */
export type QwenPipelineLoader = (onProgress?: (percent: number) => void) => Promise<QwenPipelineFn>

export interface NanoAdapterDeps {
  loadQwenPipeline?: QwenPipelineLoader
  // PERF-032 — checkStatus cache lifetime; injectable for tests.
  statusTtlMs?: number
}

/** Transformers.js chat output → plain assistant text. Tolerates string output too. */
export function extractQwenText(output: unknown): string {
  if (!Array.isArray(output) || output.length === 0) return ''
  const first = output[0] as { generated_text?: unknown } | undefined
  const generated = first?.generated_text
  if (typeof generated === 'string') return generated.trim()
  if (Array.isArray(generated)) {
    for (let i = generated.length - 1; i >= 0; i--) {
      const msg = generated[i] as { role?: string; content?: unknown } | undefined
      if (msg?.role !== 'assistant') continue
      if (typeof msg.content === 'string') return msg.content.trim()
      if (Array.isArray(msg.content)) {
        const text = msg.content
          .map((part) => (part as { text?: unknown } | undefined)?.text)
          .filter((t): t is string => typeof t === 'string')
          .join('')
        return text.trim()
      }
      return ''
    }
  }
  return ''
}

export class NanoAdapter implements INanoService, IModelProbe {
  // CRIT-052 — one cached session + summarizer per adapter, keyed by
  // the selected model / summarizer options. Per-call create+destroy
  // paid full session setup on every message; cache is invalidated on
  // model switch or any call failure.
  private cachedSession: NanoSessionLike | null = null
  private cachedSessionModel: string | null = null
  // PERF-032 — availability results are cached per selected model for a
  // short TTL so one send (gate + fallback naming + summary chunks)
  // probes the platform APIs once; session failure and settings probes
  // invalidate immediately.
  private statusCache: { key: string; value: NanoStatus; expiresAt: number } | null = null
  private cachedSummarizer: { key: string; summarizer: { summarize(text: string): Promise<string>; destroy?: () => void } } | null = null
  // Qwen pipeline is a process-wide singleton created on demand (probe or
  // first prompt after selection); concurrent loads share one promise.
  private qwenPipeline: QwenPipelineFn | null = null
  private qwenLoading: Promise<QwenPipelineFn> | null = null

  constructor(
    private readonly modelPrefs?: IModelPreferences,
    private readonly deps: NanoAdapterDeps = {},
  ) {}

  private usesQwen(): boolean {
    try {
      return this.modelPrefs?.loadSelected() === QWEN_MODEL_ID
    } catch {
      return false
    }
  }

  private async getQwenPipeline(onProgress?: (percent: number) => void): Promise<QwenPipelineFn> {
    if (this.qwenPipeline) return this.qwenPipeline
    if (!this.qwenLoading) {
      const loader = this.deps.loadQwenPipeline ?? ((p?: (percent: number) => void) => this.defaultLoadQwenPipeline(p))
      this.qwenLoading = loader(onProgress)
        .then((fn) => {
          this.qwenPipeline = fn
          return fn
        })
        .finally(() => {
          this.qwenLoading = null
        })
    }
    return this.qwenLoading
  }

  private async qwenGenerateText(
    prompt: string,
    opts: { systemPrompt?: string; maxNewTokens?: number; timeoutMs?: number; onProgress?: (percent: number) => void } = {},
  ): Promise<string> {
    try {
      const generate = await this.getQwenPipeline(opts.onProgress)
      const messages: QwenMessage[] = [
        { role: 'system', content: opts.systemPrompt ?? QWEN_SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ]
      // Bound generation only — the pipeline load above may legitimately
      // download for minutes on first use and stays outside this race.
      const timeoutMs = opts.timeoutMs ?? QWEN_DEFAULT_GENERATE_TIMEOUT_MS
      let timer: ReturnType<typeof setTimeout> | null = null
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('qwen generation timeout')), timeoutMs)
      })
      let output: unknown
      try {
        output = await Promise.race([
          generate(messages, { max_new_tokens: opts.maxNewTokens ?? 512 }),
          timeout,
        ])
      } finally {
        if (timer) clearTimeout(timer)
      }
      const text = extractQwenText(output)
      if (!text) throw new Error('qwen returned no text')
      return text
    } catch (e) {
      // A failed load/generate poisons the singleton — next call retries clean.
      this.qwenPipeline = null
      throw e
    }
  }

  // Lazy by design: the library (and its WASM runtime) stay out of the
  // initial bundle until someone tests or uses Qwen.
  private async defaultLoadQwenPipeline(onProgress?: (percent: number) => void): Promise<QwenPipelineFn> {
    const { pipeline } = await import('@huggingface/transformers')
    const hasGpu = typeof navigator !== 'undefined' && 'gpu' in navigator
    const progress_callback = (info: { status?: string; progress?: number }) => {
      if (info?.status === 'progress' && typeof info.progress === 'number') {
        onProgress?.(Math.round(info.progress))
      }
    }
    const attempts: Array<{ device: 'webgpu' | 'wasm'; dtype: 'q4f16' | 'q4' }> = hasGpu
      ? [
          { device: 'webgpu', dtype: 'q4f16' },
          { device: 'wasm', dtype: 'q4' },
        ]
      : [{ device: 'wasm', dtype: 'q4' }]
    let lastError: unknown = null
    for (const attempt of attempts) {
      try {
        const pipe = await pipeline('text-generation', QWEN_HF_ID, {
          device: attempt.device,
          dtype: attempt.dtype,
          progress_callback,
        })
        return (async (messages: QwenMessage[], opts: { max_new_tokens: number }) =>
          pipe(messages as never, { max_new_tokens: opts.max_new_tokens, do_sample: false })) as QwenPipelineFn
      } catch (e) {
        lastError = e
      }
    }
    throw lastError instanceof Error ? lastError : new Error('qwen could not start here')
  }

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
    // PERF-032 — a failed session also invalidates cached availability so
    // the caller's honest fallback naming re-probes instead of repeating
    // a stale "available".
    this.statusCache = null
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
    const key = this.selectedModelKey()
    const now = Date.now()
    if (this.statusCache && this.statusCache.key === key && this.statusCache.expiresAt > now) {
      return { ...this.statusCache.value }
    }
    const value = await this.checkStatusUncached()
    this.statusCache = { key, value, expiresAt: now + (this.deps.statusTtlMs ?? 30000) }
    return { ...value }
  }

  private async checkStatusUncached(): Promise<NanoStatus> {
    if (this.usesQwen()) {
      if (this.qwenPipeline) return { state: 'available', message: 'qwen is answering on this device', api: 'transformers' }
      if (!isBrowser() && !this.deps.loadQwenPipeline) return { state: 'unsupported', message: 'SSR', api: 'none' }
      return { state: 'downloadable', message: 'qwen downloads once on its first test, then answers here', api: 'transformers' }
    }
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
    if (this.usesQwen()) {
      // The pipeline is a shared singleton — destroy() must not dispose it
      // out from under later prompts, so it is intentionally a no-op.
      return {
        prompt: async (prompt: string) => this.qwenGenerateText(String(prompt ?? '')),
        destroy: () => {},
      }
    }
    if (window.LanguageModel) {
      const systemPrompt =
        'You are Nano, a helpful on-device assistant for a personal daily journal and automation hub. Be concise, friendly, memory-aware. Use context provided by user. Keep answers under 120 words unless asked longer.'
      try {
        return await window.LanguageModel.create({
          systemPrompt,
          expectedInputs: [{ type: 'text', languages: ['en'] }],
          expectedOutputs: [{ type: 'text', languages: ['en'] }],
        })
      } catch {
        // Chrome builds differ on create-option validation; a rejected
        // full-options create must not sink every call when a plainer
        // session works. Ladder: systemPrompt-only, then bare.
        try {
          return await window.LanguageModel.create({ systemPrompt })
        } catch {
          return window.LanguageModel.create({})
        }
      }
    }
    if (window.ai?.createTextSession) {
      return window.ai.createTextSession({
        systemPrompt: 'You are Nano, a helpful on-device assistant for a journal.',
      })
    }
    throw new Error('No Nano session API found. Nano may not be enabled.')
  }

  /**
   * One session reply, tolerant of Chrome shape differences: streaming
   * replies are consumed via getReader() when the stream offers one
   * (Chrome versions without ReadableStream async iteration throw on
   * `for await` before any reply — that failure sank every Nano call,
   * probe included, into fallbacks), else via async iteration; a
   * streaming failure falls back to the plain prompt() on the same
   * session before giving up.
   */
  private async readSessionReply(session: NanoSessionLike, promptText: string): Promise<string> {
    if (session.promptStreaming) {
      try {
        const stream = session.promptStreaming(promptText) as unknown as {
          getReader?: () => {
            read: () => Promise<{ done: boolean; value?: unknown }>
            releaseLock?: () => void
          }
        } | null
        const reader = typeof stream?.getReader === 'function' ? stream.getReader() : null
        if (reader) {
          let out = ''
          try {
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              if (value != null) out += String(value)
            }
            return out
          } finally {
            try { reader.releaseLock?.() } catch { /* noop */ }
          }
        }
        let out = ''
        for await (const chunk of stream as AsyncIterable<string>) out += chunk
        return out
      } catch (e) {
        if (!session.prompt) throw e
        // fall through to plain prompt() below
      }
    }
    if (session.prompt) return String((await session.prompt(promptText)) || '')
    throw new Error('Unknown session API shape')
  }

  async prompt(prompt: string, _opts?: { systemPrompt?: string; timeoutMs?: number; maxNewTokens?: number }): Promise<string> {
    if (this.forceOffline()) throw new Error('offline basics selected — answers come from simple matching over your notes')
    if (this.usesQwen()) {
      // Longer race than Nano's 15s (a small open model on a phone can
      // legitimately take longer) — but a race all the same, so a hung
      // generation settles into the caller's fallback instead of forever.
      return this.qwenGenerateText(prompt, {
        systemPrompt: _opts?.systemPrompt,
        timeoutMs: _opts?.timeoutMs,
        maxNewTokens: _opts?.maxNewTokens,
      })
    }
    const timeoutMs = _opts?.timeoutMs ?? 15000
    const session = await this.getSession()
    try {
      const doPrompt = async () => (await this.readSessionReply(session, prompt)).trim()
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
    // With Qwen selected, summaries come from Qwen (the prompt fallback
    // below) — never silently from Chrome's Summarizer instead.
    if (!this.usesQwen() && window.Summarizer?.create) {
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
    // Bounded reply for Qwen (Nano ignores maxNewTokens): a summary does
    // not need 512 tokens, and every token is seconds on a slow device.
    const maxNewTokens = opts.length === 'long' ? 512 : opts.length === 'medium' ? 384 : 256
    return this.prompt(`Summarize this note in 2-3 short bullet points, keeping key facts:\n\n${text}`, { maxNewTokens })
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
      .map((m) => `- ${m.title}${m.links.length ? ` [links: ${m.links.join(', ')}]` : ''} (${m.date}): ${m.summary || m.content}`)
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
      const status: NanoStatus = {
        state: 'available',
        message: 'answered on this device',
        api: this.usesQwen() ? 'transformers' : isBrowser() && (window as any).LanguageModel ? 'LanguageModel' : 'window.ai',
      }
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
        const combined = keywordIndexOf(m)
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
        answer: `No strong match in your notebook for "${question}". Closest note:\n\n${last?.title || 'No notes yet'} - ${last?.summary || last?.content || ''}`,
        fallback: true,
        // ENG-035 — a no-score closest-note is not grounded.
        usedNotebook: false,
      }
    }
    const best = scored[0]!.m
    const linkLine = best.links.length ? `\nLinks: ${best.links.join(', ')}` : ''
    return {
      answer: `Based on "${best.title}" (${best.date})${linkLine}:\n${best.summary || best.content}`,
      fallback: true,
      usedNotebook: true,
    }
  }

  async modelAvailability(id: string): Promise<ModelAvailability> {
    if (id === 'offline-basics') return 'available'
    if (id === QWEN_MODEL_ID) {
      if (this.qwenPipeline) return 'available'
      if (this.deps.loadQwenPipeline) return 'downloadable'
      if (!isBrowser() || typeof WebAssembly === 'undefined') return 'not-here'
      return 'downloadable'
    }
    if (id !== 'gemini-nano') return 'not-here'
    const state = (await this.checkStatus()).state
    if (state === 'available') return 'available'
    if (state === 'downloadable' || state === 'downloading') return 'downloadable'
    return 'not-here'
  }

  async probeModel(id: string, onProgress?: (detail: string) => void): Promise<ModelProbeResult> {
    // PERF-032 — a settings test re-probes reality (download state may
    // have changed); never serve it a cached availability answer.
    this.statusCache = null
    if (id === QWEN_MODEL_ID) {
      // The probe IS the download: weights fetch + cache on first test,
      // and ModelService only persists the selection when this passes.
      if (!this.deps.loadQwenPipeline && (!isBrowser() || typeof WebAssembly === 'undefined')) {
        return { ok: false, detail: 'qwen needs a browser window — open this page in chrome, safari, or firefox.' }
      }
      onProgress?.('downloading qwen… the first time takes a few minutes on a normal connection.')
      try {
        const reply = await this.qwenGenerateText('Reply with the word: ok', {
          maxNewTokens: 16,
          onProgress: (percent) => onProgress?.(`downloading qwen… ${percent}% — keep this tab open.`),
        })
        return reply.trim().length > 0
          ? { ok: true, detail: 'works — qwen downloaded and answered on this device.' }
          : { ok: false, detail: 'qwen downloaded but did not answer. try again.' }
      } catch {
        return { ok: false, detail: 'qwen could not download or start here. check your connection and try again, or pick offline basics.' }
      }
    }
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
        const reply = (session.promptStreaming || session.prompt)
          ? await this.readSessionReply(session, 'Reply with the word: ok')
          : ''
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
