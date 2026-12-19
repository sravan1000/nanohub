import type { INanoService } from '../ports/INanoService'
import type { IHyperFramesRenderer } from '../ports/IHyperFramesRenderer'
import { specFromProject } from '../ports/IHyperFramesRenderer'
import type { IVideoRepository } from '../ports/IVideoRepository'
import type { JournalEntry } from '../entities/JournalEntry'
import {
  applyThoughtsOffline,
  buildFallbackStory,
  canMoveTo,
  downloadFormatOf,
  exportScriptMarkdown,
  kanbanStageOf,
  kindLabel,
  kindOf,
  parseVideoScenes,
  parseVideoStory,
  podcastScriptMarkdown,
  representativeSentences,
  scenesFromStory,
  STORY_CHUNK_WORDS,
  totalDurationSec,
  wordChunks,
  type CreateVideoInput,
  type KanbanStage,
  type VideoDownloadFormat,
  type VideoProject,
  type VideoScene,
  type VideoStage,
  type VideoStory,
} from '../entities/VideoProject'
import { buildPptxBytes, PPTX_MIME, pptxSlidesFromScenes } from '../entities/Pptx'
import { userFacingError } from '../entities/fallbackReason'

export interface VideoProgressEvent {
  stage: VideoStage
  progress: number
  project: VideoProject
  kanbanStage: KanbanStage
  kind: string
}

export interface GenerateVideoResult {
  project?: VideoProject
  /** Captured file bytes for this session only — never persisted (the
   *  scenes + config are the durable record; a reload re-renders). */
  blob: Blob | null
  fileName?: string
  mimeType?: string
  ok: boolean
  error?: string
}

export interface ScriptingResult {
  project?: VideoProject
  ok: boolean
  error?: string
}

export function exportSlug(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'export'
}

/**
 * Export collection + its background workers. A card is born in
 * `scripting`; `runScripting` writes the script (Nano, with the notes
 * themselves as fallback — thoughts included on revision rounds) and
 * lands the card in `approval`. Accepting moves it to `generation`,
 * where `generateExport` renders the real artifact for its kind. Every
 * step persists before it announces, so a closed tab still reads
 * honestly on return and the hook can resume whatever is processing.
 */
export class VideoService {
  // GLOBAL-041 — encoder-support answers depend only on canvas size, so
  // they are probed once per `${width}x${height}` per service instance
  // instead of on every card selection. Failures are not cached.
  private readonly formatsBySize = new Map<string, VideoDownloadFormat[]>()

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
      return { video: undefined as unknown as VideoProject, videos: this.repo.loadVideos(), ok: false, error: 'Pick at least one note to make your export from' }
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
      `${v.title} ${kindLabel(v.kind)} ${v.noteTitles.join(' ')} ${v.script} ${(v.thoughts ?? []).join(' ')}`.toLowerCase().includes(q),
    )
  }

  /**
   * Move a card to another kanban column (drag, buttons, or approval's
   * accept). Guards live in canMoveTo: backward always, forward one
   * honest step. The move itself only re-columns the card and settles
   * its job status for the new column — starting the generation (or
   * scripting) worker is the hook's job, right after a successful move.
   */
  moveExport(id: string, target: KanbanStage): { videos: VideoProject[]; project?: VideoProject; ok: boolean; error?: string } {
    const current = this.repo.getVideo(id)
    if (!current) return { videos: this.repo.loadVideos(), ok: false, error: 'That export is no longer on the board' }
    const verdict = canMoveTo(current, target)
    if (!verdict.ok) return { videos: this.repo.loadVideos(), project: current, ok: false, error: verdict.reason }
    const hasScript = current.scenes.length > 0
    const patch: Partial<VideoProject> =
      target === 'scripting'
        ? { kanbanStage: target, status: hasScript ? 'awaiting-approval' : 'processing', progress: hasScript ? 100 : current.progress, error: undefined }
        : target === 'approval'
          ? { kanbanStage: target, status: 'awaiting-approval', progress: 100, error: undefined }
          : target === 'generation'
            ? { kanbanStage: target, status: 'processing', stage: 'render', progress: 8, error: undefined }
            : { kanbanStage: target }
    const { videos, result } = this.repo.updateVideo(id, patch)
    return {
      videos,
      project: videos.find((v) => v.id === id),
      ok: result.ok,
      error: result.ok ? undefined : result.error ?? 'Couldn’t move that card',
    }
  }

  private patch(
    id: string,
    patch: Partial<VideoProject>,
    onProgress?: (event: VideoProgressEvent) => void,
  ): VideoProject | undefined {
    const { videos } = this.repo.updateVideo(id, patch)
    const project = videos.find((v) => v.id === id)
    if (project && onProgress) {
      onProgress({ stage: project.stage, progress: project.progress, project, kanbanStage: kanbanStageOf(project), kind: kindOf(project) })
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
   * notes' own opening sentences as chapters — the worker never stalls
   * on a model miss. On a revision round the user's thoughts (and the
   * previous draft) ride along so the rewrite answers them; offline,
   * the thoughts are woven into the fallback story as their own chapter.
   */
  /** One chunk's story digest: Nano extracts beats in order; any miss
   *  (offline, tangled reply) degrades to the chunk's own opening and
   *  closing sentences — never a dropped chunk. */
  private async digestChunk(label: string, text: string): Promise<string> {
    try {
      const reply = await this.nano.prompt(
        `Extract the story beats from this part of a longer note. Reply with ONLY concise plain text (under 250 words): the events in order, who did or said what, decisions made, and any exact key phrases. Keep names and facts exact \u2014 invent nothing that is not in this part.\n\nPART: ${label}\n\n${text}`,
      )
      const cleaned = reply.trim()
      if (cleaned) return cleaned
    } catch {
      // fall through to the representative-sentences digest below
    }
    return representativeSentences(text)
  }

  /** Condense a group of digests into one, preserving order and facts.
   *  A failed condense keeps the group whole — nothing is dropped. */
  private async condenseDigests(blocks: string[]): Promise<string[]> {
    const out: string[] = []
    for (let i = 0; i < blocks.length; i += 10) {
      const group = blocks.slice(i, i + 10).join('\n\n')
      try {
        const reply = await this.nano.prompt(
          `Condense these story digests from one longer note into one shorter digest (under 300 words), preserving the order, names, decisions, and key phrases. Reply with ONLY the condensed digest.\n\n${group}`,
        )
        out.push(reply.trim() || group)
      } catch {
        out.push(group)
      }
    }
    return out
  }

  async writeVideoStory(
    project: VideoProject,
    notes: JournalEntry[],
    thoughts: string[] = [],
    onChunkProgress?: (done: number, total: number) => void,
  ): Promise<VideoStory> {
    const picked = this.pickedNotes(project, notes)
    // Full notes, uncapped — but a 30k-word transcript does not fit one
    // Nano prompt (past the model window the reply turns to nonsense).
    // Short picks go in whole; long picks are map-reduced: digest each
    // ~1,200-word chunk in order, condense digests until they fit one
    // synthesis prompt, then weave the story from the digests. Every
    // chunk is processed — the background job just takes longer.
    const sectionOf = (n: JournalEntry): string => {
      const parts = [`- ${n.title} (${n.date}): ${n.content.trim()}`]
      if (n.summary?.trim()) parts.push(`Summary: ${n.summary.trim()}`)
      if (n.actionItems?.trim()) parts.push(`Action items: ${n.actionItems.trim()}`)
      return parts.join('\n')
    }
    let context = picked.map(sectionOf).join('\n')
    const SYNTHESIS_BUDGET_CHARS = 12000
    if (context.length > SYNTHESIS_BUDGET_CHARS) {
      const labels: string[] = []
      const chunks: string[] = []
      for (const n of picked) {
        const source = n.content.trim() ? n.content : n.summary?.trim() ?? ''
        const parts = wordChunks(source, STORY_CHUNK_WORDS)
        parts.forEach((chunk, idx) => {
          labels.push(`${n.title} part ${idx + 1} of ${parts.length}`)
          chunks.push(chunk)
        })
      }
      if (chunks.length > 0) {
        const digests: string[] = []
        for (let i = 0; i < chunks.length; i++) {
          digests.push(await this.digestChunk(labels[i]!, chunks[i]!))
          onChunkProgress?.(i + 1, chunks.length)
        }
        let digestBlocks = digests.map((d, i) => `[${labels[i]!}]\n${d}`)
        let rounds = 0
        while (digestBlocks.join('\n\n').length > SYNTHESIS_BUDGET_CHARS && rounds < 3) {
          digestBlocks = await this.condenseDigests(digestBlocks)
          rounds++
        }
        const extras = picked.flatMap((n) => [
          n.content.trim() && n.summary?.trim() ? `Summary (${n.title}): ${n.summary.trim()}` : '',
          n.actionItems?.trim() ? `Action items (${n.title}): ${n.actionItems.trim()}` : '',
        ]).filter(Boolean)
        context = [`STORY DIGESTS IN ORDER:\n${digestBlocks.join('\n\n')}`, ...extras].filter(Boolean).join('\n\n')
      }
    }
    const cleanThoughts = thoughts.map((t) => t.trim()).filter(Boolean)
    if (context) {
      try {
        const thoughtsBlock = cleanThoughts.length > 0
          ? `\nThe user reviewed the previous draft and left these thoughts — weave every one of them into the new story:\n${cleanThoughts.map((t) => `- ${t}`).join('\n')}`
          : ''
        const previousBlock = project.story && project.story.chapters.length > 0
          ? `\nPREVIOUS DRAFT:\n${project.story.title} — ${project.story.logline}\n${project.story.chapters.map((c) => `- ${c.title}: ${c.body}`).join('\n')}`
          : ''
        const reply = await this.nano.prompt(
          `Turn these notes into a short story. Weave the notes together into one little narrative with a beginning, a turn, and an ending \u2014 do not just summarize each note, and do not list them one by one. Reply with ONLY a JSON object, no other text: {"title":"short story title","logline":"one sentence that promises the story","chapters":[{"title":"short chapter title","body":"2 to 3 sentences of story"}]}. Use 3 to 5 chapters. Base every chapter only on the notes below and keep their names and facts.${thoughtsBlock}${previousBlock}\n\nNOTES:\n${context}`,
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
    const fallback = buildFallbackStory(picked)
    return cleanThoughts.length > 0 ? applyThoughtsOffline(fallback, cleanThoughts) : fallback
  }

  /**
   * Step two — the scenes (slides for ppt, segments for podcast),
   * written from the story (never from the notes directly), in story
   * order. Same Nano-or-fallback contract as the story step.
   */
  async writeScenesFromStory(
    project: VideoProject,
    story: VideoStory,
  ): Promise<{ scenes: VideoScene[]; script: string; fromNano: boolean }> {
    const kind = kindOf(project)
    const unit = kind === 'ppt' ? 'slides' : kind === 'podcast' ? 'episode segments' : 'video scenes'
    const storyText = [
      `Story title: ${story.title}`,
      story.logline ? `Logline: ${story.logline}` : '',
      '',
      ...story.chapters.map((chapter, idx) => `${idx + 1}. ${chapter.title} \u2014 ${chapter.body}`),
    ].filter(Boolean).join('\n')
    if (storyText.trim()) {
      try {
        const reply = await this.nano.prompt(
          `Turn this story into very short ${unit}. Reply with ONLY a JSON array of 3 to 6 scene objects, no other text. Each object: {"kind":"hook"|"point"|"outro","title":"short title","body":"one short spoken line","bullets":["tiny on-screen line"]}. First scene kind hook (open on the story's promise), last outro, middle scenes point \u2014 one per story chapter, in story order. Base every scene only on the story below. Keep titles under 8 words.\n\nSTORY:\n${storyText}`,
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
   * The scripting background job: story → scenes → approval. Persists
   * stage + progress at every step, then lands the card in `approval`
   * as `awaiting-approval` with the full readable script attached.
   * `thought` (one new user note) is appended to the card's thoughts
   * and woven into the rewrite. Never throws — failure lands the card
   * in `failed` inside scripting with a plain reason and a retry.
   */
  async runScripting(
    id: string,
    notes: JournalEntry[],
    opts?: { thought?: string; onProgress?: (event: VideoProgressEvent) => void },
  ): Promise<ScriptingResult> {
    const onProgress = opts?.onProgress
    const start = this.repo.getVideo(id)
    if (!start) return { ok: false, error: 'Export not found' }
    const newThought = opts?.thought?.trim() ?? ''
    const thoughts = [...(start.thoughts ?? []), ...(newThought ? [newThought] : [])]
    try {
      this.patch(id, { status: 'processing', kanbanStage: 'scripting', stage: 'story', progress: 10, error: undefined, thoughts }, onProgress)
      const current = { ...(this.repo.getVideo(id) ?? start), thoughts }
      const story = await this.writeVideoStory(current, notes, thoughts, (done, total) => {
        if (onProgress) this.patch(id, { stage: 'story', kanbanStage: 'scripting', progress: Math.round(12 + 22 * (done / Math.max(1, total))) }, onProgress)
      })
      if (story.chapters.length === 0) {
        const failed = this.patch(id, { status: 'failed', kanbanStage: 'scripting', stage: 'failed', progress: 0, error: 'Pick a note with some words in it, then try again.' }, onProgress)
        return { project: failed, ok: false, error: 'No words to make your export from' }
      }
      this.patch(id, { story, stage: 'scenes', kanbanStage: 'scripting', progress: 36 }, onProgress)
      const { scenes } = await this.writeScenesFromStory(current, story)
      if (scenes.length === 0) {
        const failed = this.patch(id, { status: 'failed', kanbanStage: 'scripting', stage: 'failed', progress: 0, error: 'Pick a note with some words in it, then try again.' }, onProgress)
        return { project: failed, ok: false, error: 'No scenes came from your story' }
      }
      const script = exportScriptMarkdown({ ...current, story, scenes })
      const done = this.patch(id, {
        scenes,
        script,
        status: 'awaiting-approval',
        kanbanStage: 'approval',
        stage: 'scenes',
        progress: 100,
        error: undefined,
      }, onProgress)
      return { project: done, ok: true }
    } catch (e: unknown) {
      const message = userFacingError(e instanceof Error ? e.message : 'Something went wrong while writing your script')
      const failed = this.patch(id, { status: 'failed', kanbanStage: 'scripting', stage: 'failed', error: message }, onProgress)
      return { project: failed, ok: false, error: message }
    }
  }

  /**
   * The generation background job: render the accepted script into the
   * real artifact for the card's kind — HyperFrames video file, .pptx
   * deck, or podcast episode package — then land in `ready`. Never
   * throws; failure stays in generation as `failed` with a retry.
   */
  async generateExport(
    id: string,
    _notes: JournalEntry[],
    opts?: { onProgress?: (event: VideoProgressEvent) => void },
  ): Promise<GenerateVideoResult> {
    const onProgress = opts?.onProgress
    const start = this.repo.getVideo(id)
    if (!start) return { blob: null, ok: false, error: 'Export not found' }
    if (start.scenes.length === 0) {
      return { blob: null, ok: false, error: 'Write the script first — accept it in approval, then generate' }
    }
    try {
      this.patch(id, { status: 'processing', kanbanStage: 'generation', stage: 'render', progress: 55, error: undefined }, onProgress)
      const current = this.repo.getVideo(id) ?? start
      const kind = kindOf(current)
      if (kind === 'ppt') {
        this.patch(id, { stage: 'render', progress: 75 }, onProgress)
        const bytes = buildPptxBytes(pptxSlidesFromScenes(current.scenes), {
          title: current.title,
          style: current.style,
          speakerNotes: current.speakerNotes ?? false,
        })
        this.patch(id, { stage: 'render', progress: 92 }, onProgress)
        const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: PPTX_MIME })
        const done = this.patch(id, { status: 'ready', kanbanStage: 'ready', stage: 'done', progress: 100, error: undefined }, onProgress)
        return { project: done, blob, fileName: `${exportSlug(current.title)}.pptx`, mimeType: PPTX_MIME, ok: true }
      }
      if (kind === 'podcast') {
        this.patch(id, { stage: 'render', progress: 80 }, onProgress)
        const blob = new Blob([podcastScriptMarkdown(current)], { type: 'text/markdown;charset=utf-8' })
        const done = this.patch(id, { status: 'ready', kanbanStage: 'ready', stage: 'done', progress: 100, error: undefined }, onProgress)
        return { project: done, blob, fileName: `${exportSlug(current.title)}-episode.md`, mimeType: 'text/markdown', ok: true }
      }
      // video — compose (builds the HyperFrames document) before
      // rendering its file, so a composition problem fails plainly.
      const spec = specFromProject(current)
      this.renderer.buildComposition(spec)
      let lastSent = 55
      const rendered = await this.renderer.render(spec, {
        onProgress: (percent) => {
          const progress = Math.max(55, Math.min(96, Math.round(percent)))
          if (progress === lastSent) return
          lastSent = progress
          // Persist without announcing every tick — the hook's toasts
          // key off stage changes; the bar reads the row state.
          this.repo.updateVideo(id, { stage: 'render', progress })
        },
      })
      const done = this.patch(id, { status: 'ready', kanbanStage: 'ready', stage: 'done', progress: 100, error: undefined }, onProgress)
      return { project: done, blob: rendered.blob, fileName: rendered.fileName, mimeType: rendered.mimeType, ok: true }
    } catch (e: unknown) {
      const message = userFacingError(e instanceof Error ? e.message : 'Something went wrong while making your export')
      const failed = this.patch(id, { status: 'failed', kanbanStage: 'generation', stage: 'failed', error: message }, onProgress)
      return { project: failed, blob: null, ok: false, error: message }
    }
  }

  /**
   * Legacy full pipeline (scripting straight into generation, no
   * approval stop) kept for existing callers. The board flow is
   * runScripting → approval → generateExport.
   */
  async generateVideo(
    id: string,
    notes: JournalEntry[],
    opts?: { onProgress?: (event: VideoProgressEvent) => void },
  ): Promise<GenerateVideoResult> {
    const scripted = await this.runScripting(id, notes, opts)
    if (!scripted.ok) return { project: scripted.project, blob: null, ok: false, error: scripted.error }
    return this.generateExport(id, notes, opts)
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

  /** The downloadable artifact for any kind after a reload: a video
   *  container, or the .pptx rebuilt from the accepted slides. */
  async renderExportFile(
    id: string,
    format: VideoDownloadFormat | 'pptx',
  ): Promise<{ blob: Blob | null; fileName: string; mimeType: string }> {
    if (format === 'pptx') {
      const project = this.repo.getVideo(id)
      if (!project || project.scenes.length === 0) return { blob: null, fileName: 'slides.pptx', mimeType: PPTX_MIME }
      const bytes = buildPptxBytes(pptxSlidesFromScenes(project.scenes), {
        title: project.title,
        style: project.style,
        speakerNotes: project.speakerNotes ?? false,
      })
      const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: PPTX_MIME })
      return { blob, fileName: `${exportSlug(project.title)}.pptx`, mimeType: PPTX_MIME }
    }
    return this.renderVideoFile(id, format)
  }

  /** Containers this browser can really encode for this video's size —
   *  the download menu disables the rest. */
  async supportedDownloadFormatsFor(id: string): Promise<VideoDownloadFormat[]> {
    const project = this.repo.getVideo(id)
    if (!project) return []
    const key = `${project.width}x${project.height}`
    const cached = this.formatsBySize.get(key)
    if (cached) return cached
    try {
      const formats = await this.renderer.supportedFormats({ width: project.width, height: project.height })
      this.formatsBySize.set(key, formats)
      return formats
    } catch {
      return []
    }
  }

  totalSeconds(project: VideoProject): number {
    return Math.round(totalDurationSec(project.scenes))
  }
}
