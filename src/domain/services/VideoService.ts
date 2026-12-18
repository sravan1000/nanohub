import type { INanoService } from '../ports/INanoService'
import type { IHyperFramesRenderer } from '../ports/IHyperFramesRenderer'
import { specFromProject } from '../ports/IHyperFramesRenderer'
import type { IVideoRepository } from '../ports/IVideoRepository'
import type { JournalEntry } from '../entities/JournalEntry'
import {
  buildFallbackStory,
  downloadFormatOf,
  parseVideoScenes,
  parseVideoStory,
  scenesFromStory,
  totalDurationSec,
  type CreateVideoInput,
  type VideoProject,
  type VideoDownloadFormat,
  type VideoScene,
  type VideoStage,
  type VideoStory,
} from '../entities/VideoProject'
import { userFacingError } from '../entities/fallbackReason'

export interface VideoProgressEvent {
  stage: VideoStage
  progress: number
  project: VideoProject
}

export interface GenerateVideoResult {
  project?: VideoProject
  /** Captured file bytes for this session only — never persisted (the
   *  scenes + config are the durable record; a reload re-renders). */
  blob: Blob | null
  ok: boolean
  error?: string
}

/**
 * Video collection + its background worker. The wizard saves a project in
 * `processing` first; `generateVideo` then walks script (Nano, with the
 * notes themselves as fallback) → scenes → HyperFrames render, persisting
 * stage + progress at every step so the saved list, detail banner, and
 * toasts all narrate the same job — including after a reload, where the
 * hook resumes whatever is still processing.
 */
export class VideoService {
  constructor(
    private readonly repo: IVideoRepository,
    private readonly nano: INanoService,
    private readonly renderer: IHyperFramesRenderer,
  ) {}

  loadVideos(): VideoProject[] {
    return this.repo.loadVideos()
  }

  getVideo(id: string): VideoProject | undefined {
    return this.repo.getVideo(id)
  }

  createVideo(input: CreateVideoInput): { video: VideoProject; videos: VideoProject[]; ok: boolean; error?: string } {
    if (input.noteIds.length === 0) {
      return { video: undefined as unknown as VideoProject, videos: this.repo.loadVideos(), ok: false, error: 'Pick at least one note to make a video from' }
    }
    const { data, videos, result } = this.repo.createVideo(input)
    return { video: data!, videos, ok: result.ok, error: result.error }
  }

  updateVideo(id: string, patch: Partial<VideoProject>): { videos: VideoProject[]; ok: boolean; error?: string } {
    const { videos, result } = this.repo.updateVideo(id, patch)
    return { videos, ok: result.ok, error: result.error }
  }

  deleteVideo(id: string): { videos: VideoProject[]; ok: boolean; error?: string } {
    const { videos, result } = this.repo.deleteVideo(id)
    return { videos, ok: result.ok, error: result.error }
  }

  restoreVideos(snapshot: VideoProject[]): { videos: VideoProject[]; ok: boolean; error?: string } {
    const current = this.repo.loadVideos()
    const currentIds = new Set(current.map((v) => v.id))
    const missing = snapshot.filter((v) => !currentIds.has(v.id))
    if (missing.length === 0) return { videos: current, ok: true }
    const merged = [...missing, ...current]
    const r = this.repo.saveVideos(merged)
    return { videos: merged, ok: r.ok, error: r.error }
  }

  clearAllVideos(): { videos: VideoProject[]; ok: boolean; error?: string } {
    const result = this.repo.clearAll()
    return { videos: result.ok ? [] : this.repo.loadVideos(), ok: result.ok, error: result.error }
  }

  filterVideos(videos: VideoProject[], query: string): VideoProject[] {
    if (!query.trim()) return videos
    const q = query.toLowerCase()
    return videos.filter((v) =>
      `${v.title} ${v.noteTitles.join(' ')} ${v.script}`.toLowerCase().includes(q),
    )
  }

  private patch(
    id: string,
    patch: Partial<VideoProject>,
    onProgress?: (event: VideoProgressEvent) => void,
  ): VideoProject | undefined {
    const { videos } = this.repo.updateVideo(id, patch)
    const project = videos.find((v) => v.id === id)
    if (project && onProgress) {
      onProgress({ stage: project.stage, progress: project.progress, project })
    }
    return project
  }

  private pickedNotes(project: VideoProject, notes: JournalEntry[]): JournalEntry[] {
    return project.noteIds
      .map((id) => notes.find((n) => n.id === id))
      .filter((n): n is JournalEntry => Boolean(n))
  }

  /**
   * Step one — the story. Nano weaves the picked notes (their own words,
   * never their summaries) into one short narrative; anything unusable
   * (offline basics, no model here, tangled reply) falls back to the
   * notes' opening sentences as chapters — the worker never stalls on
   * a model miss, and the film always comes from a story.
   */
  async writeVideoStory(project: VideoProject, notes: JournalEntry[]): Promise<VideoStory> {
    const picked = this.pickedNotes(project, notes)
    const context = picked
      .map((n) => `- ${n.title} (${n.date}): ${(n.content.trim() || n.summary || '').slice(0, 700)}`)
      .join('\n')
      .slice(0, 6000)
    if (context) {
      try {
        const reply = await this.nano.prompt(
          `Turn these notes into a short story for a video. Weave the notes together into one little narrative with a beginning, a turn, and an ending \u2014 do not just summarize each note, and do not list them one by one. Reply with ONLY a JSON object, no other text: {"title":"short story title","logline":"one sentence that promises the story","chapters":[{"title":"short chapter title","body":"2 to 3 sentences of story"}]}. Use 3 to 5 chapters. Base every chapter only on the notes below and keep their names and facts.\n\nNOTES:\n${context}`,
        )
        const parsed = parseVideoStory(reply)
        if (parsed && parsed.chapters.length > 0) {
          // Nano chapters carry no source link — attribute each chapter
          // to the note it most likely weaves (pick order).
          const attributed = parsed.chapters.map((chapter, idx) => {
            const source = picked[Math.min(idx, picked.length - 1)]
            return source ? { ...chapter, sourceNoteIds: [source.id], sourceTitles: [source.title] } : chapter
          })
          return { ...parsed, chapters: attributed }
        }
      } catch {
        // fall through to the notes-as-story fallback below
      }
    }
    return buildFallbackStory(picked)
  }

  /**
   * Step two — the scenes, written from the story (never from the notes
   * directly), in story order. Same Nano-or-fallback contract as the
   * story step: a model miss degrades to scenes built from the chapters.
   */
  async writeScenesFromStory(
    _project: VideoProject,
    story: VideoStory,
  ): Promise<{ scenes: VideoScene[]; script: string; fromNano: boolean }> {
    const storyText = [
      `Story title: ${story.title}`,
      story.logline ? `Logline: ${story.logline}` : '',
      '',
      ...story.chapters.map((chapter, idx) => `${idx + 1}. ${chapter.title} \u2014 ${chapter.body}`),
    ].filter(Boolean).join('\n')
    if (storyText.trim()) {
      try {
        const reply = await this.nano.prompt(
          `Turn this story into very short video scenes. Reply with ONLY a JSON array of 3 to 6 scene objects, no other text. Each object: {"kind":"hook"|"point"|"outro","title":"short on-screen title","body":"one short spoken line","bullets":["tiny on-screen line"]}. First scene kind hook (open on the story's promise), last outro, middle scenes point \u2014 one per story chapter, in story order. Base every scene only on the story below. Keep titles under 8 words.\n\nSTORY:\n${storyText}`,
        )
        const parsed = parseVideoScenes(reply)
        if (parsed && parsed.length > 0) {
          const attributed = parsed.map((scene, idx) => {
            const chapter = scene.kind === 'hook' ? story.chapters[0] : story.chapters[Math.min(Math.max(0, idx - 1), Math.max(0, story.chapters.length - 1))]
            const sourceId = chapter?.sourceNoteIds[0]
            const sourceTitle = chapter?.sourceTitles[0]
            return sourceId ? { ...scene, sourceNoteId: sourceId, sourceTitle } : scene
          })
          return { scenes: attributed, script: attributed.map((x) => x.title).join('\n'), fromNano: true }
        }
      } catch {
        // fall through to scenes-from-story below
      }
    }
    const scenes = scenesFromStory(story)
    return { scenes, script: scenes.map((x) => x.title).join('\n'), fromNano: false }
  }

  /**
   * The background job: story → scenes → render. Every stage persists
   * before it announces, so a closed tab still reads honestly on return.
   * Never throws — failure lands the project in `failed` with a plain
   * reason the UI can show next to a Retry.
   */
  async generateVideo(
    id: string,
    notes: JournalEntry[],
    opts?: { onProgress?: (event: VideoProgressEvent) => void },
  ): Promise<GenerateVideoResult> {
    const onProgress = opts?.onProgress
    const start = this.repo.getVideo(id)
    if (!start) return { blob: null, ok: false, error: 'Video not found' }
    try {
      this.patch(id, { status: 'processing', stage: 'story', progress: 12, error: undefined }, onProgress)
      const current = this.repo.getVideo(id) ?? start
      const story = await this.writeVideoStory(current, notes)
      if (story.chapters.length === 0) {
        const failed = this.patch(id, { status: 'failed', stage: 'failed', progress: 0, error: 'Pick a note with some words in it, then try again.' }, onProgress)
        return { project: failed, blob: null, ok: false, error: 'No words to make a video from' }
      }
      this.patch(id, { story, stage: 'scenes', progress: 36 }, onProgress)
      const { scenes, script } = await this.writeScenesFromStory(current, story)
      if (scenes.length === 0) {
        const failed = this.patch(id, { status: 'failed', stage: 'failed', progress: 0, error: 'Pick a note with some words in it, then try again.' }, onProgress)
        return { project: failed, blob: null, ok: false, error: 'No scenes came from your story' }
      }
      const withScenes = this.patch(id, { scenes, script, stage: 'render', progress: 55 }, onProgress) ?? current
      // Compose (builds the HyperFrames document) before rendering its
      // file, so a composition problem fails at the scenes step plainly.
      const spec = specFromProject(withScenes)
      this.renderer.buildComposition(spec)
      let lastSent = 55
      const rendered = await this.renderer.render(spec, {
        onProgress: (percent) => {
          const progress = Math.max(55, Math.min(96, Math.round(percent)))
          if (progress === lastSent) return
          lastSent = progress
          // Persist without announcing every tick — the hook's stage
          // toasts key off stage changes; the bar reads the row state.
          this.repo.updateVideo(id, { stage: 'render', progress })
        },
      })
      const done = this.patch(id, { status: 'ready', stage: 'done', progress: 100, error: undefined }, onProgress)
      return { project: done, blob: rendered.blob, ok: true }
    } catch (e: unknown) {
      const message = userFacingError(e instanceof Error ? e.message : 'Something went wrong while making your video')
      const failed = this.patch(id, { status: 'failed', stage: 'failed', error: message }, onProgress)
      return { project: failed, blob: null, ok: false, error: message }
    }
  }

  /** Re-render just the downloadable file for a ready video in the
   *  chosen container (after a reload the blob is gone; scenes +
   *  config rebuild it identically). */
  async renderVideoFile(id: string, format: VideoDownloadFormat = 'webm'): Promise<{ blob: Blob | null; fileName: string; mimeType: string }> {
    const project = this.repo.getVideo(id)
    if (!project || project.scenes.length === 0) {
      const info = downloadFormatOf(format)
      return { blob: null, fileName: `video.${info.ext}`, mimeType: info.mime }
    }
    const rendered = await this.renderer.render(specFromProject(project), { format })
    return { blob: rendered.blob, fileName: rendered.fileName, mimeType: rendered.mimeType }
  }

  /** Containers this browser can really encode for this video's size —
   *  the download menu disables the rest. */
  async supportedDownloadFormatsFor(id: string): Promise<VideoDownloadFormat[]> {
    const project = this.repo.getVideo(id)
    if (!project) return []
    try {
      return await this.renderer.supportedFormats({ width: project.width, height: project.height })
    } catch {
      return []
    }
  }

  totalSeconds(project: VideoProject): number {
    return Math.round(totalDurationSec(project.scenes))
  }
}
