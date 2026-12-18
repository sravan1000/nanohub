const ACTION_KEYWORDS = /\b(will|going to|need to|needs to|should|must|decided|decision|next step|action item|todo|to-do|follow[- ]?up|deadline|assign|let'?s)\b/i

/**
 * Offline action-item extraction (no-Nano fallback): sentences carrying a
 * commitment keyword become bullets. Deterministic and testable; when Nano
 * is available the service prefers model extraction and only falls back
 * here.
 */
export function extractActionItems(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (!flat) return 'No decisions or action items found.'
  const sentences = flat.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean)
  const fromSentences = sentences.filter((s) => ACTION_KEYWORDS.test(s))
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 3 && ACTION_KEYWORDS.test(l))
  const hits = fromSentences.length > 0 ? fromSentences : lines
  if (hits.length === 0) return 'No decisions or action items found.'
  return hits.map((h) => `• ${h}`).join('\n')
}

/** Words in a transcript: whitespace-separated non-empty tokens. */
export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).filter(Boolean).length
}

/**
 * PERF-032 — one entry's word count, cached per entry object (WeakMap:
 * edits replace the object, so a stale count can never be served — the
 * same contract as the notebook search index). Saved-list rows, the
 * detail subtitle, and the words-sort key all read through this instead
 * of re-traversing every recording's content on each render/comparison.
 */
const wordCountCache = new WeakMap<object, number>()
export function wordCountOf(entry: { content: string }): number {
  let n = wordCountCache.get(entry)
  if (n === undefined) {
    n = countWords(entry.content)
    wordCountCache.set(entry, n)
  }
  return n
}

const WORDS_PER_MINUTE = 130

/** Estimated talk time in whole minutes (minimum 1 while a transcript exists). */
export function estimateMinutes(words: number): number {
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE))
}

export interface SavedRecordingStats {
  count: number
  words: number
  minutes: number
}

/** CRIT-024 — stats-tab totals derived from SAVED transcripts only (never
 *  the working draft): count, total words, and whole minutes of talk. */
export function savedRecordingStats(transcripts: string[]): SavedRecordingStats {
  const words = transcripts.reduce((sum, t) => sum + countWords(t), 0)
  return {
    count: transcripts.length,
    words,
    minutes: words > 0 ? estimateMinutes(words) : 0,
  }
}

export interface RecordingExportInput {
  title: string
  transcript: string
  summary?: string
  actionItems?: string
  createdAt: string
}

/** FEAT-031 — the transcript .txt payload: the full listen verbatim
 *  (the old Share path sliced at 2000 chars; a download never truncates). */
export function recordingTranscriptText(transcript: string): string {
  return transcript
}

/** CRIT-044 — per-recording Markdown export (chat per-chat MD parity):
 *  title + date, then summary/action-items sections when present, then
 *  the full transcript. Empty sections are omitted, never stubbed. */
export function recordingMarkdown(rec: RecordingExportInput): string {
  // TEST-036 — titles are user-editable/importable: collapse whitespace
  // runs so a newline in the title can't split the `#` heading (mirrors
  // the notebook digest fix in TEST-033).
  const title = rec.title.replace(/\s+/g, ' ').trim() || 'Untitled recording'
  const parts = [`# ${title}`, '', `Recorded: ${rec.createdAt.slice(0, 10)}`, '']
  if (rec.summary?.trim()) parts.push('## Summary', '', rec.summary.trim(), '')
  if (rec.actionItems?.trim()) parts.push('## Action items', '', rec.actionItems.trim(), '')
  parts.push('## Transcript', '', rec.transcript)
  return parts.join('\n')
}

/**
 * Evenly-spaced sample of a batch list (first and last always included),
 * bounding sequential model calls on huge inputs: a 78k-char transcript
 * samples 4 of its 23 batches instead of calling the model 23 times.
 */
export function sampleBatches<T>(items: T[], maxItems: number): T[] {
  if (items.length <= maxItems) return [...items]
  if (maxItems <= 0) return []
  if (maxItems === 1) return [items[0]!]
  const picked: T[] = []
  let lastIndex = -1
  for (let i = 0; i < maxItems; i++) {
    const index = Math.round((i * (items.length - 1)) / (maxItems - 1))
    if (index !== lastIndex) {
      picked.push(items[index]!)
      lastIndex = index
    }
  }
  return picked
}

/**
 * Head+tail window for one-shot prompts (e.g. auto-title): keeps both ends
 * of a long text within a character budget and marks the omission plainly
 * instead of silently slicing.
 */
export function headTailWindow(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text
  const marker = '\n\n[... middle omitted ...]\n\n'
  if (maxChars <= marker.length) return text.slice(0, Math.max(0, maxChars))
  const budget = maxChars - marker.length
  const headChars = Math.round(budget * 0.6)
  const tailChars = budget - headChars
  return `${text.slice(0, headChars)}${marker}${text.slice(text.length - tailChars)}`
}

/** Typed mic error codes — never derive recovery copy from error strings. */
export type MicErrorCode = 'blocked' | 'unsupported' | 'speech'

export interface TranscriptSegment {
  /** First sentence of the segment, capped at 64 chars. */
  heading: string
  /** Offset of the segment's first character in the source text. */
  start: number
  /** Offset one past the segment's last character (source slice == text). */
  end: number
  text: string
}

const SEGMENT_HEADING_MAX = 64

function segmentHeading(firstSentence: string): string {
  const flat = firstSentence.replace(/\s+/g, ' ').trim()
  if (flat.length <= SEGMENT_HEADING_MAX) return flat
  const cut = flat.slice(0, SEGMENT_HEADING_MAX - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * FEAT-029 — real chapter segmentation: pack whole sentences into
 * ~`maxChars` segments on sentence boundaries (oversized sentences split
 * at word boundaries), each titled by its first sentence. Segments tile
 * the source text with whitespace-only gaps and carry source offsets so
 * the UI can jump-select a segment in the transcript. Local-only, no
 * model call. Empty/whitespace text yields no segments.
 */
export function segmentTranscript(text: string, maxChars = 700): TranscriptSegment[] {
  if (!text.trim()) return []
  const limit = Math.max(50, maxChars)
  interface Span { start: number; end: number }
  const sentences: Span[] = []
  const re = /[^.!?]+(?:[.!?]+["')\]]*)?/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const rawStart = m.index
    const rawEnd = m.index + m[0].length
    let start = rawStart
    while (start < rawEnd && /\s/.test(text[start]!)) start++
    let end = rawEnd
    while (end > start && /\s/.test(text[end - 1]!)) end--
    if (end > start) sentences.push({ start, end })
    if (m.index === re.lastIndex) re.lastIndex++
  }
  const spans: Span[] = []
  for (const s of sentences) {
    if (s.end - s.start <= limit) {
      spans.push(s)
      continue
    }
    let cur = s.start
    while (s.end - cur > limit) {
      let cut = text.lastIndexOf(' ', cur + limit)
      if (cut <= cur) cut = text.indexOf(' ', cur + limit)
      if (cut === -1 || cut >= s.end) cut = Math.min(s.end, cur + limit)
      while (cut > cur && /\s/.test(text[cut]!)) cut--
      spans.push({ start: cur, end: cut })
      cur = cut
      while (cur < s.end && /\s/.test(text[cur]!)) cur++
    }
    if (cur < s.end) spans.push({ start: cur, end: s.end })
  }
  const segments: TranscriptSegment[] = []
  let segStart: number | null = null
  let segEnd = 0
  let firstSentence = ''
  const flush = () => {
    if (segStart === null) return
    segments.push({ heading: segmentHeading(firstSentence), start: segStart, end: segEnd, text: text.slice(segStart, segEnd) })
    segStart = null
  }
  for (const span of spans) {
    if (segStart !== null && span.end - segStart > limit) flush()
    if (segStart === null) {
      segStart = span.start
      firstSentence = text.slice(span.start, span.end)
    }
    segEnd = span.end
  }
  flush()
  return segments
}

/**
 * FEAT-030 — one-line preview of a parked draft for the restore list:
 * first non-empty line, whitespace collapsed, capped at 80 chars.
 */
export function draftPreview(text: string): string {
  const line = text.split('\n').find((l) => l.trim()) ?? ''
  const flat = line.replace(/\s+/g, ' ').trim()
  if (flat.length <= 80) return flat
  const cut = flat.slice(0, 79)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

function sanitizeSpeakerName(raw: string, fallback: string): string {
  const name = raw.replace(/[:\n\r]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24)
  return name || fallback
}

const SPEAKER_LABEL_RE = /^([A-Za-z][\w'’-]*(?:\s+[A-Za-z][\w'’-]*){0,3}):\s+(.+)$/

/**
 * FEAT-032 — cheapest honest diarization v1: label turns with speaker names
 * (default You/Other) so a transcript reads as a conversation. Turn breaks
 * come from the text itself, never from a model: lines already carrying a
 * `Name:` label are renamed by order of first appearance (unlabeled
 * continuation lines keep the previous speaker); otherwise each non-empty
 * line is a turn; a single flowing line splits into turns only after
 * questions. Text with no detectable turn breaks is returned unchanged —
 * inventing speakers for a monologue would be worse than none. Pure and
 * local; the labels become part of the editable transcript text.
 */
export function applySpeakerLabels(text: string, firstName = 'You', secondName = 'Other'): string {
  if (!text.trim()) return text
  const first = sanitizeSpeakerName(firstName, 'You')
  const second = sanitizeSpeakerName(secondName, 'Other')
  const names = [first, second]
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return text

  // Already-labeled form: rename by order of first appearance.
  const labeled = lines.map((l) => SPEAKER_LABEL_RE.exec(l))
  if (labeled.some(Boolean)) {
    const order = new Map<string, number>()
    let current = first
    const out = lines.map((line, i) => {
      const m = labeled[i]
      if (!m) return line
      const key = m[1]!.trim()
      if (!order.has(key)) order.set(key, order.size)
      current = names[order.get(key)! % 2]!
      return `${current}: ${m[2]!.trim()}`
    })
    return out.join('\n')
  }

  // Unlabeled multi-line: each line is a turn.
  if (lines.length >= 2) {
    return lines.map((l, i) => `${names[i % 2]}: ${l}`).join('\n')
  }

  // Single flowing line: a new turn only after a question.
  const sentences = (lines[0]!.match(/[^.!?]+(?:[.!?]+["')\]]*)?/g) ?? []).map((s) => s.trim()).filter(Boolean)
  if (sentences.length < 2) return text
  const turns: string[] = []
  let currentTurn = ''
  for (const s of sentences) {
    currentTurn = currentTurn ? `${currentTurn} ${s}` : s
    if (s.endsWith('?')) {
      turns.push(currentTurn)
      currentTurn = ''
    }
  }
  if (currentTurn) turns.push(currentTurn)
  if (turns.length < 2) return text
  return turns.map((t, i) => `${names[i % 2]}: ${t}`).join('\n')
}

/** UX-029 — recovery hint keyed by the typed recorder code. */
export function micRecoveryHint(code: MicErrorCode | null): string {
  switch (code) {
    case 'blocked':
      return '→ Allow mic in site settings (lock icon), then Start again — or paste below and Summarize.'
    case 'unsupported':
    case 'speech':
      return '→ Try Chrome/Edge, or paste a transcript below and use Summarize — no mic needed.'
    default:
      return '→ Paste below or try again — no cloud, stays on device.'
  }
}
