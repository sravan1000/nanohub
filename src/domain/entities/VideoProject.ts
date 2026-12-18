// One export card in Nano Export (born as Nano Video): the CRUD
// collection behind the kanban board. A card is born in `scripting`
// (the export-notes wizard saves it first, then the background worker
// writes the script — picked notes woven into one story, then scenes /
// slides / episode segments written from that story, never straight
// from note summaries). When the script is drafted the card moves to
// `approval`, where the user reads it, adds thoughts (the worker
// revises), and accepts. Accepting starts `generation`, which renders
// the real artifact for the chosen kind (video file, .pptx deck, or
// podcast episode package), and the card settles in `ready` — or
// `failed` with a plain reason and a retry. Cards move freely backward
// and one honest step forward; every move is persisted on the card.
// Story + scenes + config are the durable record — artifacts derive
// from them, so a reload rebuilds the same export.

export type VideoFormatId = 'landscape' | 'youtube' | 'reel' | 'post'
export type VideoResolution = '720p' | '1080p' | '4k'
export type VideoStyle = 'calm' | 'bold' | 'clean'
export type VideoStatus = 'processing' | 'awaiting-approval' | 'ready' | 'failed'
export type VideoStage = 'story' | 'scenes' | 'render' | 'done' | 'failed'

/** What the export becomes — the tag on the kanban card. */
export type ExportKind = 'video' | 'ppt' | 'podcast'

export interface ExportKindInfo {
  id: ExportKind
  label: string
  desc: string
}

export const EXPORT_KINDS: ExportKindInfo[] = [
  { id: 'video', label: 'video', desc: 'a short film — scenes on screen, played and downloaded as a video file' },
  { id: 'ppt', label: 'ppt', desc: 'a slide deck — one slide per scene, downloaded as a real .pptx you can present' },
  { id: 'podcast', label: 'podcast', desc: 'an audio episode — your device voice reads the script, with a download for the words' },
]

/** The four kanban columns a card travels through, start to end. */
export type KanbanStage = 'scripting' | 'approval' | 'generation' | 'ready'

export const KANBAN_STAGES: Array<{ id: KanbanStage; label: string; desc: string }> = [
  { id: 'scripting', label: 'scripting', desc: 'writing your script from your notes' },
  { id: 'approval', label: 'approval', desc: 'your script is ready — review it' },
  { id: 'generation', label: 'generation', desc: 'making your file' },
  { id: 'ready', label: 'ready', desc: 'done — ready to download' },
]

export function kanbanStageLabel(stage: string): string {
  return KANBAN_STAGES.find((s) => s.id === stage)?.label ?? 'scripting'
}

export function kindLabel(kind: string | undefined): string {
  return EXPORT_KINDS.find((k) => k.id === kind)?.label ?? 'video'
}

/** The unit a script is made of, named by kind (scenes / slides / segments). */
export function unitLabel(kind: string | undefined): string {
  if (kind === 'ppt') return 'slide'
  if (kind === 'podcast') return 'segment'
  return 'scene'
}

/** The narrative the video is made from: picked notes woven into one
 *  story with a beginning, a turn, and an ending. Scenes derive from
 *  these chapters, so the film tells one connected story. */
export interface VideoStoryChapter {
  id: string
  title: string
  body: string
  /** Notebook notes this chapter weaves in (attribution, in pick order). */
  sourceNoteIds: string[]
  sourceTitles: string[]
}

export interface VideoStory {
  title: string
  logline: string
  chapters: VideoStoryChapter[]
}
export type SceneKind = 'hook' | 'point' | 'outro'

export interface VideoScene {
  id: string
  kind: SceneKind
  title: string
  body: string
  bullets: string[]
  durationSec: number
  sourceNoteId?: string
  sourceTitle?: string
}

export interface VideoProject {
  id: string
  title: string
  /** What this export becomes — video / ppt / podcast (the card tag).
   *  Absent on saves from before kinds existed; those are videos. */
  kind?: ExportKind
  /** The kanban column this card sits in. Absent on old saves; derived
   *  from status/stage on load (see deriveKanbanStage). */
  kanbanStage?: KanbanStage
  /** The user's review thoughts, in the order they were given. Each
   *  revision round appends one and the scripting worker rewrites the
   *  script around all of them. */
  thoughts?: string[]
  /** ppt only: carry each slide's source note as a speaker note. */
  speakerNotes?: boolean
  /** podcast only: playback speed for the device voice (0.85 calm › 1.15 brisk). */
  podcastRate?: number
  /** Notebook notes this video is made from, in pick order. */
  noteIds: string[]
  /** Title snapshot at create time (notes may be renamed later). */
  noteTitles: string[]
  formatId: VideoFormatId
  resolution: VideoResolution
  width: number
  height: number
  style: VideoStyle
  captions: boolean
  status: VideoStatus
  stage: VideoStage
  /** 0–100, persisted per stage so a reload shows live progress. */
  progress: number
  /** The story written from the picked notes (absent until the story
   *  step lands, and on videos saved before stories existed). */
  story?: VideoStory
  scenes: VideoScene[]
  /** Plain-text script (all scenes joined) for export/reading. */
  script: string
  error?: string
  createdAt: string // ISO
  updatedAt: string // ISO
}

export interface CreateVideoInput {
  title?: string
  /** video / ppt / podcast — defaults to video (pre-export saves). */
  kind?: ExportKind
  /** ppt only: speaker notes from each slide's source note. */
  speakerNotes?: boolean
  /** podcast only: device-voice playback speed. */
  podcastRate?: number
  noteIds: string[]
  noteTitles: string[]
  formatId: VideoFormatId
  resolution: VideoResolution
  style: VideoStyle
  captions: boolean
}

/** Export-facing name for the same collection (the card on the board). */
export type ExportProject = VideoProject
export type CreateExportInput = CreateVideoInput

export function kindOf(project: Pick<VideoProject, 'kind'>): ExportKind {
  return project.kind === 'ppt' || project.kind === 'podcast' ? project.kind : 'video'
}

/** Where an old (pre-kanban) save belongs: ready → ready; failed during
 *  scripting (no scenes yet) → scripting, failed later → generation;
 *  still rendering → generation; still writing → scripting. */
export function deriveKanbanStage(project: Pick<VideoProject, 'status' | 'stage' | 'scenes'>): KanbanStage {
  if (project.status === 'ready') return 'ready'
  if (project.status === 'awaiting-approval') return 'approval'
  if (project.status === 'failed') return project.scenes.length > 0 ? 'generation' : 'scripting'
  return project.stage === 'render' ? 'generation' : 'scripting'
}

export function kanbanStageOf(project: VideoProject): KanbanStage {
  const stage = project.kanbanStage
  if (stage === 'scripting' || stage === 'approval' || stage === 'generation' || stage === 'ready') return stage
  return deriveKanbanStage(project)
}

/**
 * Fill the export fields on a save from any era, in memory only (the
 * stored blob is rewritten on the next save). Old video saves become
 * video cards in the column their status implies — nothing is lost.
 */
export function normalizeVideoProject(project: VideoProject): VideoProject {
  return {
    ...project,
    kind: kindOf(project),
    kanbanStage: kanbanStageOf(project),
    thoughts: Array.isArray(project.thoughts) ? project.thoughts : [],
    speakerNotes: project.speakerNotes ?? false,
    podcastRate: typeof project.podcastRate === 'number' && project.podcastRate > 0 ? project.podcastRate : 1,
    scenes: Array.isArray(project.scenes) ? project.scenes : [],
    noteIds: Array.isArray(project.noteIds) ? project.noteIds : [],
    noteTitles: Array.isArray(project.noteTitles) ? project.noteTitles : [],
  }
}

export interface MoveExportResult {
  ok: boolean
  reason?: string
}

/**
 * Card movement rules — the kanban contract in one pure function.
 * Backward is always allowed (start from the end, end from the start).
 * Forward is one honest step at a time: scripting → approval needs a
 * drafted script, approval → generation needs an accepted script, and
 * generation → ready happens only when the artifact really exists.
 */
export function canMoveTo(project: VideoProject, target: KanbanStage): MoveExportResult {
  const current = kanbanStageOf(project)
  if (target === current) return { ok: true }
  if (project.status === 'processing') {
    return { ok: false, reason: 'still working — give it a moment, then move it' }
  }
  const order: KanbanStage[] = ['scripting', 'approval', 'generation', 'ready']
  const from = order.indexOf(current)
  const to = order.indexOf(target)
  if (to < from) return { ok: true }
  if (to > from + 1) {
    return { ok: false, reason: `move one step at a time — next stop is ${kanbanStageLabel(order[from + 1]!)}` }
  }
  if (target === 'approval') {
    return project.scenes.length > 0
      ? { ok: true }
      : { ok: false, reason: 'the script is still being written — it lands in approval when ready' }
  }
  if (target === 'generation') {
    return project.scenes.length > 0
      ? { ok: true }
      : { ok: false, reason: 'there is no script to generate from yet' }
  }
  // target === 'ready'
  return project.status === 'ready'
    ? { ok: true }
    : { ok: false, reason: 'still generating — the card lands in ready when the file is made' }
}

export interface VideoFormat {
  id: VideoFormatId
  label: string
  desc: string
  /** Aspect label shown on the format card, e.g. `16 : 9`. */
  aspectLabel: string
  aspectW: number
  aspectH: number
}

export const VIDEO_FORMATS: VideoFormat[] = [
  { id: 'landscape', label: 'landscape', desc: 'wide 16 : 9 — slides, screens, anywhere wide fits', aspectLabel: '16 : 9', aspectW: 16, aspectH: 9 },
  { id: 'youtube', label: 'youtube', desc: 'wide 16 : 9 with room for titles and end cards', aspectLabel: '16 : 9', aspectW: 16, aspectH: 9 },
  { id: 'reel', label: 'reel', desc: 'tall 9 : 16 — instagram reels, shorts, stories', aspectLabel: '9 : 16', aspectW: 9, aspectH: 16 },
  { id: 'post', label: 'post', desc: 'square 1 : 1 — a post that sits still in the feed', aspectLabel: '1 : 1', aspectW: 1, aspectH: 1 },
]

export const VIDEO_RESOLUTIONS: Array<{ id: VideoResolution; label: string; desc: string }> = [
  { id: '720p', label: '720p', desc: 'lighter, faster to make' },
  { id: '1080p', label: '1080p', desc: 'crisp everywhere — the everyday pick' },
  { id: '4k', label: '4k', desc: 'the largest canvas, for big screens' },
]

/** The five containers the detail download menu offers — the formats
 *  people actually pass video around in. Each is really encoded in the
 *  browser (WebCodecs + muxers, JPEG frames for AVI); a format the
 *  browser can't encode is disabled in the menu, never faked. */
export type VideoDownloadFormat = 'mp4' | 'webm' | 'mov' | 'mkv' | 'avi'

export interface VideoDownloadFormatInfo {
  id: VideoDownloadFormat
  label: string
  desc: string
  ext: string
  mime: string
}

export const VIDEO_DOWNLOAD_FORMATS: VideoDownloadFormatInfo[] = [
  { id: 'mp4', label: 'MP4', desc: 'plays everywhere — the safe pick', ext: 'mp4', mime: 'video/mp4' },
  { id: 'webm', label: 'WebM', desc: 'small and web-ready', ext: 'webm', mime: 'video/webm' },
  { id: 'mov', label: 'MOV', desc: 'for apple devices and quicktime', ext: 'mov', mime: 'video/quicktime' },
  { id: 'mkv', label: 'MKV', desc: 'high quality, best in vlc', ext: 'mkv', mime: 'video/x-matroska' },
  { id: 'avi', label: 'AVI', desc: 'the classic — a larger file', ext: 'avi', mime: 'video/x-msvideo' },
]

export function downloadFormatOf(id: string | undefined): VideoDownloadFormatInfo {
  return VIDEO_DOWNLOAD_FORMATS.find((f) => f.id === id) ?? VIDEO_DOWNLOAD_FORMATS[1]!
}

export const VIDEO_STYLES: Array<{ id: VideoStyle; label: string; desc: string }> = [
  { id: 'calm', label: 'calm', desc: 'warm paper ground, quiet serif titles' },
  { id: 'bold', label: 'bold', desc: 'ink ground, big light titles' },
  { id: 'clean', label: 'clean', desc: 'white ground, plain and tidy' },
]

/** User-facing stage words (lowercase, no jargon) for the saved rows,
 *  detail banner, and step toasts. */
export const VIDEO_STAGE_LABELS: Record<VideoStage, string> = {
  story: 'writing your story from your notes',
  scenes: 'turning the story into scenes',
  render: 'rendering your video',
  done: 'ready to watch',
  failed: 'needs attention',
}

/** Stage words with a plain fallback — a project saved by an older build
 *  may carry a stage name this build no longer writes. */
export function stageLabel(stage: string): string {
  return (VIDEO_STAGE_LABELS as Record<string, string>)[stage] ?? 'making your video'
}

/** Long edge per resolution tier, per format family. */
const LONG_EDGE: Record<VideoResolution, number> = { '720p': 1280, '1080p': 1920, '4k': 3840 }
const REEL_EDGE: Record<VideoResolution, number> = { '720p': 720, '1080p': 1080, '4k': 2160 }

export function dimensionsFor(formatId: VideoFormatId, resolution: VideoResolution): { width: number; height: number } {
  if (formatId === 'reel') {
    const w = REEL_EDGE[resolution]
    return { width: w, height: Math.round((w * 16) / 9) }
  }
  if (formatId === 'post') {
    const s = REEL_EDGE[resolution]
    return { width: s, height: s }
  }
  const w = LONG_EDGE[resolution]
  return { width: w, height: Math.round((w * 9) / 16) }
}

export function formatOf(id: VideoFormatId): VideoFormat {
  return VIDEO_FORMATS.find((f) => f.id === id) ?? VIDEO_FORMATS[0]!
}

export function createVideoProjectId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function toVideoProject(input: CreateVideoInput): VideoProject {
  const { width, height } = dimensionsFor(input.formatId, input.resolution)
  const now = new Date().toISOString()
  return {
    id: createVideoProjectId(),
    title: input.title?.trim() || deriveVideoTitle(input.noteTitles),
    kind: input.kind === 'ppt' || input.kind === 'podcast' ? input.kind : 'video',
    kanbanStage: 'scripting',
    thoughts: [],
    speakerNotes: input.speakerNotes ?? false,
    podcastRate: typeof input.podcastRate === 'number' && input.podcastRate > 0 ? input.podcastRate : 1,
    noteIds: [...input.noteIds],
    noteTitles: [...input.noteTitles],
    formatId: input.formatId,
    resolution: input.resolution,
    width,
    height,
    style: input.style,
    captions: input.captions,
    status: 'processing',
    stage: 'story',
    progress: 4,
    scenes: [],
    script: '',
    createdAt: now,
    updatedAt: now,
  }
}

/** Title made in the wizard review step: the first picked note, short. */
export function deriveVideoTitle(noteTitles: string[]): string {
  const first = noteTitles[0]?.trim()
  return first || 'Untitled video'
}

const SCENE_DURATIONS: Record<SceneKind, number> = { hook: 3, point: 3.2, outro: 2.6 }

export const MAX_VIDEO_SCENES = 7

function sceneId(): string {
  return Math.random().toString(36).slice(2, 8)
}

/** Whitespace-normalize only — user content is never char-capped,
 *  so script/story text is stored whole. The second argument is gone
 *  with the old length caps; call sites no longer pass one. */
function clip(text: string): string {
  return text.trim().replace(/\s+/g, ' ')
}

export const MAX_STORY_CHAPTERS = 6

/** Sentences of a note's own words (links stripped) — the story is
 *  woven from what the user actually wrote, never from its summary. */
export function storySentences(content: string): string[] {
  const cleaned = content.replace(/https?:\/\/\S+/g, ' ').replace(/www\.\S+/gi, ' ')
  const sentences = cleaned.match(/[^.!?\n]+[.!?]+/g)?.map((x) => x.trim()).filter(Boolean) ?? []
  if (sentences.length > 0) return sentences
  return cleaned.split('\n').map((x) => x.trim()).filter(Boolean)
}

/** Words per transcript chunk for long-note scripting: each chunk is
 *  processed on its own (digest offline, Nano prompt online), then the
 *  pieces are woven together — a 30k-word meeting becomes ~25 chunk
 *  jobs instead of one prompt past the model's context window. */
export const STORY_CHUNK_WORDS = 1200

export function wordChunks(text: string, wordsPerChunk: number = STORY_CHUNK_WORDS): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  for (let i = 0; i < words.length; i += wordsPerChunk) {
    chunks.push(words.slice(i, i + wordsPerChunk).join(' '))
  }
  return chunks
}

/** Head+tail sentences of a chunk — the offline digest of that chunk:
 *  how it opens and how it lands, in the note's own words. */
export function representativeSentences(text: string, head = 3, tail = 2): string {
  const sentences = storySentences(text)
  if (sentences.length <= head + tail) return sentences.join(' ')
  return [...sentences.slice(0, head), ...sentences.slice(-tail)].join(' ')
}

/**
 * Offline story, chunked like the Nano path: each note is cut into
 * word chunks, every chunk contributes its opening+closing sentences
 * as a chapter candidate, and candidates merge in order into the
 * chapter cap — so a long transcript's beginning, middle, and end all
 * reach the story instead of only its opening. Pure so the fallback
 * is pin-able.
 */
export function buildFallbackStory(
  notes: Array<{ id: string; title: string; content: string; summary?: string }>,
): VideoStory {
  if (notes.length === 0) return { title: '', logline: '', chapters: [] }
  const first = notes[0]!
  const candidates: Array<{ title: string; body: string; sourceNoteIds: string[]; sourceTitles: string[] }> = []
  for (const note of notes) {
    const source = note.content.trim() ? note.content : note.summary ?? ''
    for (const chunk of wordChunks(source)) {
      const body = representativeSentences(chunk)
      if (!body) continue
      candidates.push({ title: clip(note.title || 'a note'), body, sourceNoteIds: [note.id], sourceTitles: [note.title] })
    }
  }
  const logline = clip(storySentences(first.content.trim() ? first.content : first.summary ?? '')[0] ?? '') || clip(first.title)
  const title = clip(first.title || 'from your notebook')
  if (candidates.length === 0) return { title, logline, chapters: [] }
  const groupSize = Math.ceil(candidates.length / MAX_STORY_CHAPTERS)
  const chapters: VideoStoryChapter[] = []
  for (let i = 0; i < candidates.length; i += groupSize) {
    const group = candidates.slice(i, i + groupSize)
    chapters.push({
      id: sceneId(),
      title: group[0]!.title,
      body: group.map((c) => c.body).join(' '),
      sourceNoteIds: [...new Set(group.flatMap((c) => c.sourceNoteIds))],
      sourceTitles: [...new Set(group.flatMap((c) => c.sourceTitles))],
    })
  }
  if (notes.length > 1 && chapters.length < MAX_STORY_CHAPTERS) {
    const titles = notes.map((n) => n.title || 'a note')
    chapters.push({
      id: sceneId(),
      title: 'what it all adds up to',
      body: `It started with \u201c${titles[0]}\u201d. Then came ${titles.slice(1).join(', ')}. One story, told from your own notes.`,
      sourceNoteIds: notes.map((n) => n.id),
      sourceTitles: titles,
    })
  }
  return { title, logline, chapters }
}

/**
 * Tolerant reader for the Nano story reply: find the JSON object inside
 * whatever came back, keep chapters with a real title and body, cap the
 * count. Returns null when nothing usable arrived (caller falls back).
 */
export function parseVideoStory(text: string): VideoStory | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1)) as unknown
  } catch {
    return null
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const rec = raw as Record<string, unknown>
  const rawChapters = Array.isArray(rec.chapters) ? rec.chapters : []
  const chapters: VideoStoryChapter[] = []
  for (const item of rawChapters) {
    if (chapters.length >= MAX_STORY_CHAPTERS) break
    if (!item || typeof item !== 'object') continue
    const ch = item as Record<string, unknown>
    const title = typeof ch.title === 'string' ? ch.title.trim() : ''
    const body = typeof ch.body === 'string' ? ch.body.trim() : ''
    if (!title || !body) continue
    chapters.push({ id: sceneId(), title: clip(title), body: clip(body), sourceNoteIds: [], sourceTitles: [] })
  }
  if (chapters.length === 0) return null
  const title = typeof rec.title === 'string' && rec.title.trim() ? clip(rec.title.trim()) : chapters[0]!.title
  const logline = typeof rec.logline === 'string' ? clip(rec.logline.trim()) : ''
  return { title, logline, chapters }
}

/**
 * Scenes made from a story (the offline path between story and film):
 * a hook from the logline, one point per chapter in story order, a
 * quiet outro. This is also the shape Nano's scenes map onto.
 */
export function scenesFromStory(story: VideoStory): VideoScene[] {
  if (story.chapters.length === 0) return []
  const first = story.chapters[0]!
  const scenes: VideoScene[] = [
    {
      id: sceneId(),
      kind: 'hook',
      title: clip(story.title || first.title || 'from your notebook'),
      body: clip(story.logline || first.body),
      bullets: [],
      durationSec: SCENE_DURATIONS.hook,
      sourceNoteId: first.sourceNoteIds[0],
      sourceTitle: first.sourceTitles[0] ?? first.title,
    },
  ]
  for (const chapter of story.chapters) {
    if (scenes.length >= MAX_VIDEO_SCENES - 1) break
    scenes.push({
      id: sceneId(),
      kind: 'point',
      title: clip(chapter.title || 'a chapter'),
      body: clip(chapter.body),
      bullets: storySentences(chapter.body).slice(1, 3).map((x) => clip(x)),
      durationSec: SCENE_DURATIONS.point,
      sourceNoteId: chapter.sourceNoteIds[0],
      sourceTitle: chapter.sourceTitles[0] ?? chapter.title,
    })
  }
  scenes.push({
    id: sceneId(),
    kind: 'outro',
    title: 'made from your notebook',
    body: 'every word came from notes you saved, right here on this device.',
    bullets: [],
    durationSec: SCENE_DURATIONS.outro,
  })
  return scenes
}

/**
 * Offline script: story first (notes woven together), then scenes from
 * that story — the same two steps Nano takes when it can.
 */
export function buildFallbackScenes(
  notes: Array<{ id: string; title: string; content: string; summary?: string }>,
): VideoScene[] {
  return scenesFromStory(buildFallbackStory(notes))
}

/**
 * Tolerant reader for the Nano script reply: find the JSON array inside
 * whatever came back, keep items with a real title, cap the count.
 * Returns null when nothing usable arrived (caller falls back).
 */
export function parseVideoScenes(text: string): VideoScene[] | null {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end <= start) return null
  let raw: unknown
  try {
    raw = JSON.parse(text.slice(start, end + 1)) as unknown
  } catch {
    return null
  }
  if (!Array.isArray(raw)) return null
  const scenes: VideoScene[] = []
  for (const [index, item] of raw.entries()) {
    if (scenes.length >= MAX_VIDEO_SCENES) break
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const title = typeof rec.title === 'string' ? rec.title.trim() : ''
    if (!title) continue
    const kind: SceneKind =
      rec.kind === 'hook' || rec.kind === 'outro' || rec.kind === 'point'
        ? rec.kind
        : index === 0
          ? 'hook'
          : 'point'
    const bullets = Array.isArray(rec.bullets)
      ? rec.bullets.filter((b): b is string => typeof b === 'string').map((b) => clip(b)).slice(0, 3)
      : []
    scenes.push({
      id: sceneId(),
      kind,
      title: clip(title),
      body: typeof rec.body === 'string' ? clip(rec.body) : '',
      bullets,
      durationSec: SCENE_DURATIONS[kind],
    })
  }
  return scenes.length > 0 ? scenes : null
}

export function totalDurationSec(scenes: VideoScene[]): number {
  return scenes.reduce((sum, s) => sum + s.durationSec, 0)
}

/**
 * Offline revision: weave the user's thoughts into the fallback story
 * as their own chapter (or onto the last chapter when the cap is hit),
 * so a no-model revision is still visible in the script — never lost.
 */
export function applyThoughtsOffline(story: VideoStory, thoughts: string[]): VideoStory {
  const cleaned = thoughts.map((t) => t.trim()).filter(Boolean)
  if (cleaned.length === 0 || story.chapters.length === 0) return story
  const body = clip(cleaned.map((t) => (t.endsWith('.') ? t : `${t}.`)).join(' '))
  const chapters = [...story.chapters]
  if (chapters.length < MAX_STORY_CHAPTERS) {
    chapters.push({ id: sceneId(), title: 'your thoughts, woven in', body, sourceNoteIds: [], sourceTitles: [] })
  } else {
    const last = chapters[chapters.length - 1]!
    chapters[chapters.length - 1] = { ...last, body: clip(`${last.body} ${body}`) }
  }
  return { ...story, chapters }
}

/** Podcast episode script: the story, then each segment as spoken —
 *  what the device voice reads aloud, with timings for the show notes. */
export function podcastScriptMarkdown(project: Pick<VideoProject, 'title' | 'scenes' | 'noteTitles' | 'story'>): string {
  const lines = [`# ${project.title}`, '']
  lines.push(`Made from: ${project.noteTitles.join(', ') || 'your notes'}`)
  lines.push(`Length: about ${Math.round(totalDurationSec(project.scenes))} seconds · ${project.scenes.length} segment${project.scenes.length === 1 ? '' : 's'}`, '')
  if (project.story?.logline) lines.push(`_${project.story.logline}_`, '')
  lines.push('## the episode', '')
  let at = 0
  for (const [index, scene] of project.scenes.entries()) {
    const mm = Math.floor(at / 60)
    const ss = String(Math.round(at % 60)).padStart(2, '0')
    lines.push(`### ${index + 1}. ${scene.title} (${mm}:${ss})`, '')
    if (scene.body) lines.push(scene.body, '')
    for (const bullet of scene.bullets) lines.push(`- ${bullet}`)
    if (scene.bullets.length) lines.push('')
    at += scene.durationSec
  }
  return lines.join('\n')
}

/** Slide outline for a ppt export — the readable twin of the .pptx. */
export function pptScriptMarkdown(project: Pick<VideoProject, 'title' | 'scenes' | 'noteTitles' | 'story' | 'speakerNotes'>): string {
  const lines = [`# ${project.title}`, '']
  lines.push(`Made from: ${project.noteTitles.join(', ') || 'your notes'}`, '')
  if (project.story?.logline) lines.push(`_${project.story.logline}_`, '')
  lines.push('## the slides', '')
  for (const [index, scene] of project.scenes.entries()) {
    lines.push(`### slide ${index + 1} — ${scene.title}`, '')
    if (scene.body) lines.push(scene.body, '')
    for (const bullet of scene.bullets) lines.push(`- ${bullet}`)
    if (scene.bullets.length) lines.push('')
    if (project.speakerNotes && scene.sourceTitle) lines.push(`> speaker note — from “${scene.sourceTitle}”`, '')
  }
  return lines.join('\n')
}

/** The full readable script for any kind — what approval reviews and
 *  the downloads hand out. */
export function exportScriptMarkdown(
  project: Pick<VideoProject, 'kind' | 'title' | 'formatId' | 'width' | 'height' | 'scenes' | 'noteTitles' | 'story' | 'speakerNotes'>,
): string {
  const kind = kindOf(project)
  if (kind === 'podcast') return podcastScriptMarkdown(project)
  if (kind === 'ppt') return pptScriptMarkdown(project)
  return videoScriptMarkdown(project)
}

function srtTime(sec: number): string {
  const whole = Math.floor(sec)
  const ms = Math.round((sec - whole) * 1000)
  const hh = String(Math.floor(whole / 3600)).padStart(2, '0')
  const mm = String(Math.floor((whole % 3600) / 60)).padStart(2, '0')
  const ss = String(whole % 60).padStart(2, '0')
  return `${hh}:${mm}:${ss},${String(ms).padStart(3, '0')}`
}

/** Subtitle cues for a podcast episode, timed by the segment lengths. */
export function podcastSrt(project: Pick<VideoProject, 'scenes'>): string {
  const blocks: string[] = []
  let at = 0
  for (const [index, scene] of project.scenes.entries()) {
    const start = at
    at += scene.durationSec
    const text = [scene.title, scene.body, ...scene.bullets].filter(Boolean).join('\n')
    blocks.push(`${index + 1}\n${srtTime(start)} --> ${srtTime(at)}\n${text}`)
  }
  return blocks.join('\n\n')
}

/** Lines the device voice reads for a podcast episode, in order. */
export function podcastNarrationLines(project: Pick<VideoProject, 'title' | 'scenes' | 'story'>): string[] {
  const lines: string[] = []
  if (project.story?.logline) lines.push(project.story.logline)
  for (const scene of project.scenes) {
    if (scene.body) lines.push(scene.body)
    else if (scene.title) lines.push(scene.title)
  }
  return lines.filter((l) => l.trim().length > 0)
}

/** Readable plain-text script for export (Markdown shown to the user):
 *  the story the scenes were made from, then the scenes themselves. */
export function videoScriptMarkdown(project: Pick<VideoProject, 'title' | 'formatId' | 'width' | 'height' | 'scenes' | 'noteTitles' | 'story'>): string {
  const lines = [`# ${project.title}`, '']
  lines.push(`Made from: ${project.noteTitles.join(', ') || 'your notes'}`)
  lines.push(`Size: ${formatOf(project.formatId).label} · ${project.width} × ${project.height}`, '')
  if (project.story && project.story.chapters.length > 0) {
    lines.push('## the story', '')
    if (project.story.logline) lines.push(`_${project.story.logline}_`, '')
    for (const chapter of project.story.chapters) {
      lines.push(`### ${chapter.title}`, '', chapter.body, '')
    }
    lines.push('## the scenes', '')
  }
  for (const scene of project.scenes) {
    lines.push(`## ${scene.title}`, '')
    if (scene.body) lines.push(scene.body, '')
    for (const bullet of scene.bullets) lines.push(`- ${bullet}`)
    if (scene.bullets.length) lines.push('')
  }
  return lines.join('\n')
}
