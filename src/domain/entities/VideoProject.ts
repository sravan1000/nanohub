// One saved video in Nano Video: the CRUD collection behind the `saved`
// tab. A project is born in `processing` (the wizard saves it first, then
// the background worker fills story → scenes → render: the picked notes
// are woven into one story first, and the video scenes are written from
// that story — never straight from note summaries), and settles into
// `ready` (or `failed` with a plain reason). Story + scenes + config are
// the durable record — the playable HyperFrames composition is derived
// from the scenes, so a reload always rebuilds the same video.

export type VideoFormatId = 'landscape' | 'youtube' | 'reel' | 'post'
export type VideoResolution = '720p' | '1080p' | '4k'
export type VideoStyle = 'calm' | 'bold' | 'clean'
export type VideoStatus = 'processing' | 'ready' | 'failed'
export type VideoStage = 'story' | 'scenes' | 'render' | 'done' | 'failed'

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
  noteIds: string[]
  noteTitles: string[]
  formatId: VideoFormatId
  resolution: VideoResolution
  style: VideoStyle
  captions: boolean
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
  if (!first) return 'Untitled video'
  return first.length > 60 ? `${first.slice(0, 60)}…` : first
}

const SCENE_DURATIONS: Record<SceneKind, number> = { hook: 3, point: 3.2, outro: 2.6 }

export const MAX_VIDEO_SCENES = 7

function sceneId(): string {
  return Math.random().toString(36).slice(2, 8)
}

function clip(text: string, max: number): string {
  const t = text.trim().replace(/\s+/g, ' ')
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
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

function storyExcerpt(content: string, maxSentences = 3): string {
  return clip(storySentences(content).slice(0, maxSentences).join(' '), 340)
}

/**
 * Offline story: when Nano can't write the story (offline basics
 * selected, or no model in this browser), the notes' own opening
 * sentences become chapters in pick order, closed by a short chapter
 * that ties the titles together. Pure so the fallback is pin-able.
 */
export function buildFallbackStory(
  notes: Array<{ id: string; title: string; content: string; summary?: string }>,
): VideoStory {
  if (notes.length === 0) return { title: '', logline: '', chapters: [] }
  const first = notes[0]!
  const chapters: VideoStoryChapter[] = []
  for (const note of notes) {
    if (chapters.length >= MAX_STORY_CHAPTERS - 1) break
    chapters.push({
      id: sceneId(),
      title: clip(note.title || 'a note', 90),
      body: storyExcerpt(note.content.trim() ? note.content : note.summary ?? ''),
      sourceNoteIds: [note.id],
      sourceTitles: [note.title],
    })
  }
  if (notes.length > 1) {
    const titles = notes.map((n) => n.title || 'a note')
    chapters.push({
      id: sceneId(),
      title: 'what it all adds up to',
      body: `It started with \u201c${titles[0]}\u201d. Then came ${titles.slice(1).join(', ')}. One story, told from your own notes.`,
      sourceNoteIds: notes.map((n) => n.id),
      sourceTitles: titles,
    })
  }
  const logline = clip(storySentences(first.content.trim() ? first.content : first.summary ?? '')[0] ?? '', 160) || clip(first.title, 90)
  return { title: clip(first.title || 'from your notebook', 90), logline, chapters }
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
    chapters.push({ id: sceneId(), title: clip(title, 90), body: clip(body, 420), sourceNoteIds: [], sourceTitles: [] })
  }
  if (chapters.length === 0) return null
  const title = typeof rec.title === 'string' && rec.title.trim() ? clip(rec.title.trim(), 90) : chapters[0]!.title
  const logline = typeof rec.logline === 'string' ? clip(rec.logline.trim(), 200) : ''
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
      title: clip(story.title || first.title || 'from your notebook', 90),
      body: clip(story.logline || first.body, 180),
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
      title: clip(chapter.title || 'a chapter', 90),
      body: clip(chapter.body, 200),
      bullets: storySentences(chapter.body).slice(1, 3).map((x) => clip(x, 80)),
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
      ? rec.bullets.filter((b): b is string => typeof b === 'string').map((b) => clip(b, 90)).slice(0, 3)
      : []
    scenes.push({
      id: sceneId(),
      kind,
      title: clip(title, 90),
      body: typeof rec.body === 'string' ? clip(rec.body, 220) : '',
      bullets,
      durationSec: SCENE_DURATIONS[kind],
    })
  }
  return scenes.length > 0 ? scenes : null
}

export function totalDurationSec(scenes: VideoScene[]): number {
  return scenes.reduce((sum, s) => sum + s.durationSec, 0)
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
