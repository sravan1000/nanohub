// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { VideoService } from '../VideoService'
import {
  buildFallbackScenes,
  buildFallbackStory,
  canMoveTo,
  dimensionsFor,
  kanbanStageOf,
  normalizeVideoProject,
  parseVideoScenes,
  parseVideoStory,
  podcastSrt,
  scenesFromStory,
  toVideoProject,
  type CreateVideoInput,
  type VideoProject,
} from '../../entities/VideoProject'
import type { IVideoRepository, VideoSaveResult, VideoStorageResult } from '../../ports/IVideoRepository'
import type { INanoService } from '../../ports/INanoService'
import type { IHyperFramesRenderer, HyperFramesSpec } from '../../ports/IHyperFramesRenderer'
import type { JournalEntry } from '../../entities/JournalEntry'
import type { AskResult, NanoSessionLike, NanoStatus } from '../../entities/NanoTypes'

class MemoryVideoRepo implements IVideoRepository {
  videos: Array<ReturnType<typeof toVideoProject>> = []
  loadVideos() { return [...this.videos] }
  saveVideos(videos: Array<ReturnType<typeof toVideoProject>>): VideoStorageResult {
    this.videos = [...videos]
    return { ok: true }
  }
  getVideo(id: string) { return this.videos.find((v) => v.id === id) }
  createVideo(input: CreateVideoInput): VideoSaveResult<ReturnType<typeof toVideoProject>> {
    const video = toVideoProject(input)
    this.videos = [video, ...this.videos]
    return { data: video, videos: [...this.videos], result: { ok: true } }
  }
  updateVideo(id: string, patch: Partial<ReturnType<typeof toVideoProject>>): VideoSaveResult<void> {
    this.videos = this.videos.map((v) => (v.id === id ? { ...v, ...patch, id: v.id } : v))
    return { videos: [...this.videos], result: { ok: true } }
  }
  deleteVideo(id: string): VideoSaveResult<void> {
    this.videos = this.videos.filter((v) => v.id !== id)
    return { videos: [...this.videos], result: { ok: true } }
  }
  clearAll(): VideoStorageResult {
    this.videos = []
    return { ok: true }
  }
}

class FakeNano implements INanoService {
  mode: 'json' | 'throw' | 'garbage' = 'json'
  prompts: string[] = []
  async checkStatus(): Promise<NanoStatus> { return { state: 'available', message: 'ok', api: 'none' } }
  async createSession(): Promise<NanoSessionLike> { return {} }
  async prompt(prompt: string): Promise<string> {
    this.prompts.push(prompt)
    if (this.mode === 'throw') throw new Error('offline basics selected')
    if (this.mode === 'garbage') return 'sure thing, here is your video!'
    if (prompt.includes('story beats') || prompt.includes('Condense these story digests')) {
      // Digest/condense calls hand the chunk text back whole (the
      // synthesis prompt then provably carries every chunk's words).
      return prompt
    }
    if (prompt.includes('short story')) {
      return JSON.stringify({
        title: 'the alpha story',
        logline: 'one launch day, told honestly',
        chapters: [
          { title: 'the beginning', body: 'alpha shipped at dawn.' },
          { title: 'the turn', body: 'users loved the speed.' },
          { title: 'the ending', body: 'beta comes next.' },
        ],
      })
    }
    return JSON.stringify([
      { kind: 'hook', title: 'start here', body: 'the big idea', bullets: [] },
      { kind: 'point', title: 'the middle bit', body: 'detail one', bullets: ['first point'] },
      { kind: 'outro', title: 'the end', body: 'thanks', bullets: [] },
    ])
  }
  async summarize(text: string): Promise<string> { return text.slice(0, 80) }
  async askMemory(): Promise<AskResult> {
    return { answer: '', fallback: true, status: { state: 'unsupported', message: 'stub', api: 'none' } }
  }
}

class FakeRenderer implements IHyperFramesRenderer {
  builtSpecs: HyperFramesSpec[] = []
  buildComposition(spec: HyperFramesSpec): string {
    this.builtSpecs.push(spec)
    return `<div data-composition-id="nano-video-${spec.id}"></div>`
  }
  async supportedFormats() { return ['webm'] as Array<'webm'> }
  async render(spec: HyperFramesSpec, opts?: { onProgress?: (percent: number) => void }) {
    opts?.onProgress?.(75)
    return {
      compositionHtml: this.buildComposition(spec),
      blob: null,
      mimeType: 'video/webm',
      fileName: 'video.webm',
      durationSec: 9,
    }
  }
}

function note(id: string, title: string, content = 'some words worth filming'): JournalEntry {
  return {
    id,
    title,
    content,
    links: [],
    summary: `${title} summary`,
    date: '2026-12-18',
    createdAt: '2026-12-18T10:00:00.000Z',
  }
}

function makeService(nano = new FakeNano()) {
  const repo = new MemoryVideoRepo()
  const renderer = new FakeRenderer()
  const service = new VideoService(repo, nano, renderer)
  return { repo, renderer, nano, service }
}

function input(overrides: Partial<CreateVideoInput> = {}): CreateVideoInput {
  return {
    noteIds: ['n1'],
    noteTitles: ['first note'],
    formatId: 'reel',
    resolution: '1080p',
    style: 'calm',
    captions: true,
    ...overrides,
  }
}

describe('Video formats — dimensions', () => {
  test('each format resolves its canvas per tier', () => {
    expect(dimensionsFor('landscape', '1080p')).toEqual({ width: 1920, height: 1080 })
    expect(dimensionsFor('youtube', '4k')).toEqual({ width: 3840, height: 2160 })
    expect(dimensionsFor('reel', '1080p')).toEqual({ width: 1080, height: 1920 })
    expect(dimensionsFor('reel', '720p')).toEqual({ width: 720, height: 1280 })
    expect(dimensionsFor('post', '720p')).toEqual({ width: 720, height: 720 })
    expect(dimensionsFor('post', '4k')).toEqual({ width: 2160, height: 2160 })
  })

  test('new projects are born processing in the scripting column as videos', () => {
    const project = toVideoProject(input({ formatId: 'post', resolution: '720p' }))
    expect(project.status).toBe('processing')
    expect(project.stage).toBe('story')
    expect(project.width).toBe(720)
    expect(project.title).toBe('first note')
    expect(project.kind).toBe('video')
    expect(kanbanStageOf(project)).toBe('scripting')
    expect(project.thoughts).toEqual([])
  })

  test('pre-export saves normalize into video cards in the column their status implies', () => {
    const base = {
      id: 'old1', title: 'old film', noteIds: ['n1'], noteTitles: ['first note'],
      formatId: 'reel', resolution: '1080p', width: 1080, height: 1920,
      style: 'calm', captions: true, progress: 100, scenes: [], script: '',
      createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
    } as unknown as VideoProject
    const ready = normalizeVideoProject({ ...base, status: 'ready', stage: 'done' })
    expect(ready.kind).toBe('video')
    expect(kanbanStageOf(ready)).toBe('ready')
    expect(ready.thoughts).toEqual([])
    expect(kanbanStageOf(normalizeVideoProject({ ...base, status: 'failed', stage: 'failed' }))).toBe('scripting')
    expect(kanbanStageOf(normalizeVideoProject({ ...base, status: 'processing', stage: 'render' }))).toBe('generation')
    expect(kanbanStageOf(normalizeVideoProject({ ...base, status: 'processing', stage: 'story' }))).toBe('scripting')
  })
})

describe('VideoService — CRUD', () => {
  test('create refuses an empty pick and saves a picked project', () => {
    const { service } = makeService()
    const refused = service.createVideo(input({ noteIds: [], noteTitles: [] }))
    expect(refused.ok).toBe(false)
    expect(service.loadVideos()).toHaveLength(0)

    const created = service.createVideo(input())
    expect(created.ok).toBe(true)
    expect(created.video.status).toBe('processing')
    expect(service.loadVideos()).toHaveLength(1)
  })

  test('rename, delete + restore, and clear-all + restore round-trip', () => {
    const { service } = makeService()
    const a = service.createVideo(input()).video
    const b = service.createVideo(input({ title: 'second', noteIds: ['n2'], noteTitles: ['second note'] })).video

    const renamed = service.updateVideo(a.id, { title: 'renamed' })
    expect(renamed.ok).toBe(true)
    expect(service.getVideo(a.id)?.title).toBe('renamed')

    const snapshot = service.getVideo(b.id)!
    expect(service.deleteVideo(b.id).ok).toBe(true)
    expect(service.loadVideos()).toHaveLength(1)
    expect(service.restoreVideos([snapshot]).ok).toBe(true)
    expect(service.loadVideos()).toHaveLength(2)

    const all = service.loadVideos()
    expect(service.clearAllVideos().ok).toBe(true)
    expect(service.loadVideos()).toHaveLength(0)
    expect(service.restoreVideos(all).ok).toBe(true)
    expect(service.loadVideos()).toHaveLength(2)
  })

  test('filter matches title, source notes, and script words', () => {
    const { service } = makeService()
    service.createVideo(input({ title: 'banana film' }))
    service.createVideo(input({ title: 'other', noteTitles: ['apple note'] }))
    expect(service.filterVideos(service.loadVideos(), 'banana')).toHaveLength(1)
    expect(service.filterVideos(service.loadVideos(), 'apple')).toHaveLength(1)
    expect(service.filterVideos(service.loadVideos(), 'zzz')).toHaveLength(0)
  })
})

describe('VideoService — background scripting then generation', () => {
  test('nano scripting lands in approval, then generation renders to ready', async () => {
    const { service, renderer } = makeService()
    const created = service.createVideo(input({ noteIds: ['n1', 'n2'], noteTitles: ['first note', 'second note'] })).video
    const trail: string[] = []
    const scripted = await service.runScripting(created.id, [note('n1', 'first note'), note('n2', 'second note')], {
      onProgress: (e) => trail.push(`${e.kanbanStage}:${e.stage}`),
    })
    expect(scripted.ok).toBe(true)
    expect(trail).toEqual(['scripting:story', 'scripting:scenes', 'approval:scenes'])
    const drafted = service.getVideo(created.id)!
    expect(drafted.status).toBe('awaiting-approval')
    expect(kanbanStageOf(drafted)).toBe('approval')
    expect(drafted.story?.title).toBe('the alpha story')
    expect(drafted.story?.chapters).toHaveLength(3)
    expect(drafted.story?.chapters[0]?.sourceNoteIds).toEqual(['n1'])
    expect(drafted.progress).toBe(100)
    expect(drafted.scenes).toHaveLength(3)
    expect(drafted.scenes[0]?.kind).toBe('hook')
    expect(drafted.scenes[0]?.sourceNoteId).toBe('n1')
    expect(drafted.script).toContain('one launch day, told honestly')

    const result = await service.generateExport(created.id, [], {
      onProgress: (e) => trail.push(`${e.kanbanStage}:${e.stage}`),
    })
    expect(result.ok).toBe(true)
    expect(result.blob).toBeNull()
    expect(trail.slice(3)).toEqual(['generation:render', 'ready:done'])
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('ready')
    expect(kanbanStageOf(saved)).toBe('ready')
    expect(renderer.builtSpecs.length).toBeGreaterThan(0)
    expect(renderer.builtSpecs[0]?.width).toBe(1080)
    expect(renderer.builtSpecs[0]?.height).toBe(1920)
  })

  test('legacy generateVideo still runs the full pipeline to ready', async () => {
    const { service } = makeService()
    const created = service.createVideo(input()).video
    const result = await service.generateVideo(created.id, [note('n1', 'first note')])
    expect(result.ok).toBe(true)
    expect(service.getVideo(created.id)?.status).toBe('ready')
  })

  test('when nano is unavailable the notes become a story, then scenes from it', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input({ noteIds: ['n1'], noteTitles: ['first note'] })).video
    const scripted = await service.runScripting(created.id, [note('n1', 'first note')])
    expect(scripted.ok).toBe(true)
    const drafted = service.getVideo(created.id)!
    expect(drafted.status).toBe('awaiting-approval')
    expect(drafted.story?.chapters.length).toBeGreaterThan(0)
    expect(drafted.story?.chapters[0]?.body).toContain('some words worth filming')
    expect(drafted.scenes[0]?.kind).toBe('hook')
    expect(drafted.scenes[0]?.body).toBe(drafted.story?.logline)
    expect(drafted.scenes[drafted.scenes.length - 1]?.kind).toBe('outro')
    expect(drafted.scenes.some((s) => s.sourceNoteId === 'n1')).toBe(true)
    const generated = await service.generateExport(created.id, [])
    expect(generated.ok).toBe(true)
    expect(service.getVideo(created.id)?.status).toBe('ready')
  })

  test('the fallback story is woven from the notes own words, never their summaries', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input({ noteIds: ['n1'], noteTitles: ['harbour'] })).video
    const harbour = note('n1', 'harbour', 'lanterns lit the harbour at dusk. boats came home.')
    harbour.summary = 'SUMMARYONLY harbour report'
    const result = await service.runScripting(created.id, [harbour])
    expect(result.ok).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.story?.logline).toContain('lanterns lit the harbour')
    expect(saved.story?.chapters[0]?.body).toContain('lanterns lit the harbour')
    expect(saved.story?.chapters[0]?.body).not.toContain('SUMMARYONLY')
    expect(saved.scenes[0]?.body).not.toContain('SUMMARYONLY')
  })

  test('a tangled nano reply also falls back instead of stalling', async () => {
    const nano = new FakeNano()
    nano.mode = 'garbage'
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    const result = await service.runScripting(created.id, [note('n1', 'first note')])
    expect(result.ok).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('awaiting-approval')
    expect(saved.story?.chapters.length).toBeGreaterThan(0)
  })

  test('no words to film lands failed in scripting with a plain reason, never a throw', async () => {
    const { service } = makeService()
    const created = service.createVideo(input()).video
    const result = await service.runScripting(created.id, [])
    expect(result.ok).toBe(false)
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('failed')
    expect(saved.stage).toBe('failed')
    expect(kanbanStageOf(saved)).toBe('scripting')
    expect(saved.error).toBeTruthy()
  })

  test('unknown id fails honestly in both jobs', async () => {
    const { service } = makeService()
    const scripted = await service.runScripting('missing', [note('n1', 'first note')])
    expect(scripted.ok).toBe(false)
    expect(scripted.error).toBeTruthy()
    const generated = await service.generateExport('missing', [])
    expect(generated.ok).toBe(false)
    expect(generated.error).toBeTruthy()
  })

  test('a review thought rides into the rewrite prompt and lands back in approval', async () => {
    const nano = new FakeNano()
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    await service.runScripting(created.id, [note('n1', 'first note')])
    nano.prompts.length = 0
    const revised = await service.runScripting(created.id, [note('n1', 'first note')], { thought: 'make the opening punchier' })
    expect(revised.ok).toBe(true)
    expect(nano.prompts.some((p) => p.includes('make the opening punchier'))).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.thoughts).toEqual(['make the opening punchier'])
    expect(saved.status).toBe('awaiting-approval')
    expect(kanbanStageOf(saved)).toBe('approval')
  })

  test('offline, a review thought is woven into the fallback story itself', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    await service.runScripting(created.id, [note('n1', 'first note')], { thought: 'end at the harbour' })
    const saved = service.getVideo(created.id)!
    expect(saved.story?.chapters.some((c) => c.body.includes('end at the harbour'))).toBe(true)
    expect(saved.script).toContain('end at the harbour')
  })

  test('scripting reads the whole note uncapped: transcript tail, summary, and action items', async () => {
    const nano = new FakeNano()
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    const longNote = note('n1', 'long meeting', `${'filler sentence here. '.repeat(400)}THE TAIL MARKER ending.`)
    longNote.summary = 'the short summary text'
    longNote.actionItems = 'send the harbour report by friday'
    const scripted = await service.runScripting(created.id, [longNote])
    expect(scripted.ok).toBe(true)
    const storyPrompt = nano.prompts.find((p) => p.includes('short story'))!
    expect(storyPrompt).toContain('THE TAIL MARKER ending.')
    expect(storyPrompt).toContain('Summary: the short summary text')
    expect(storyPrompt).toContain('Action items: send the harbour report by friday')
  })

  test('offline fallback story carries the full content, not just opening sentences', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    const longNote = note('n1', 'long meeting', `${'filler sentence here. '.repeat(100)}THE TAIL MARKER ending.`)
    await service.runScripting(created.id, [longNote])
    const saved = service.getVideo(created.id)!
    expect(saved.story?.chapters[0]?.body).toContain('THE TAIL MARKER ending.')
  })

  test('a 20k-word transcript is digested chunk by chunk, then synthesized from every chunk', async () => {
    const nano = new FakeNano()
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    const sentences = Array.from({ length: 4000 }, (_, i) => `Sentence ${i} about the harbour and the boats.`)
    sentences[0] = 'HEADMARKER the harbour opens.'
    sentences[3999] = 'TAILMARKER the boats come home.'
    const longNote = note('n1', 'long meeting', sentences.join(' '))
    const scripted = await service.runScripting(created.id, [longNote])
    expect(scripted.ok).toBe(true)
    const digestPrompts = nano.prompts.filter((p) => p.includes('story beats'))
    expect(digestPrompts.length).toBeGreaterThanOrEqual(10)
    const storyPrompt = nano.prompts.find((p) => p.includes('short story'))!
    expect(storyPrompt).toContain('HEADMARKER the harbour opens.')
    expect(storyPrompt).toContain('Sentence 2000 about the harbour and the boats.')
    expect(storyPrompt).toContain('TAILMARKER the boats come home.')
    expect(service.getVideo(created.id)?.status).toBe('awaiting-approval')
  })

  test('offline fallback chunks a long transcript across chapters, head to tail', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input()).video
    const sentences = Array.from({ length: 4000 }, (_, i) => `Sentence ${i} about the harbour and the boats.`)
    sentences[0] = 'HEADMARKER the harbour opens.'
    sentences[3999] = 'TAILMARKER the boats come home.'
    const scripted = await service.runScripting(created.id, [note('n1', 'long meeting', sentences.join(' '))])
    expect(scripted.ok).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.story?.chapters.length).toBeLessThanOrEqual(6)
    const joinedBodies = saved.story!.chapters.map((c) => c.body).join(' ')
    expect(joinedBodies).toContain('HEADMARKER the harbour opens.')
    expect(joinedBodies).toContain('TAILMARKER the boats come home.')
    expect(saved.story?.logline).toContain('HEADMARKER')
  })

  test('generation refuses without an accepted script', async () => {
    const { service } = makeService()
    const created = service.createVideo(input({ kind: 'ppt' })).video
    const result = await service.generateExport(created.id, [])
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
    expect(service.getVideo(created.id)?.status).not.toBe('ready')
  })

  test('a ppt card generates a real pptx blob and lands ready', async () => {
    const { service } = makeService()
    const created = service.createVideo(input({ kind: 'ppt', speakerNotes: true })).video
    expect(created.kind).toBe('ppt')
    await service.runScripting(created.id, [note('n1', 'first note')])
    const result = await service.generateExport(created.id, [])
    expect(result.ok).toBe(true)
    expect(result.fileName?.endsWith('.pptx')).toBe(true)
    expect(result.blob?.type).toContain('presentationml')
    const bytes = new Uint8Array(await result.blob!.arrayBuffer())
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe('PK')
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('ppt/slides/slide1.xml')
    expect(text).toContain('ppt/notesSlides/notesSlide1.xml')
    expect(service.getVideo(created.id)?.status).toBe('ready')
    expect(kanbanStageOf(service.getVideo(created.id)!)).toBe('ready')
    // After a reload the same file rebuilds from the accepted scenes.
    const rebuilt = await service.renderExportFile(created.id, 'pptx')
    expect(rebuilt.blob?.type).toContain('presentationml')
  })

  test('a podcast card generates its episode package and timed subtitles', async () => {
    const { service } = makeService()
    const created = service.createVideo(input({ kind: 'podcast', podcastRate: 0.85 })).video
    await service.runScripting(created.id, [note('n1', 'first note')])
    const result = await service.generateExport(created.id, [])
    expect(result.ok).toBe(true)
    expect(result.fileName?.endsWith('-episode.md')).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.script).toContain('## the episode')
    expect(podcastSrt(saved)).toContain('-->')
    expect(result.blob).not.toBeNull()
  })
})

describe('VideoService — kanban moves', () => {
  test('forward is one honest step: no skipping, no ready without a file', async () => {
    const { service } = makeService()
    const created = service.createVideo(input()).video
    // Still writing: cannot move at all.
    expect(service.moveExport(created.id, 'approval').ok).toBe(false)
    expect(service.moveExport(created.id, 'generation').error).toContain('still working')
    await service.runScripting(created.id, [note('n1', 'first note')])
    const drafted = service.getVideo(created.id)!
    expect(canMoveTo(drafted, 'ready').ok).toBe(false)
    expect(service.moveExport(created.id, 'ready').ok).toBe(false)
    const accepted = service.moveExport(created.id, 'generation')
    expect(accepted.ok).toBe(true)
    expect(kanbanStageOf(service.getVideo(created.id)!)).toBe('generation')
    // Still generating: ready is refused until the artifact exists.
    expect(service.moveExport(created.id, 'ready').ok).toBe(false)
    service.updateVideo(created.id, { status: 'ready', stage: 'done' })
    expect(service.moveExport(created.id, 'ready').ok).toBe(true)
    expect(kanbanStageOf(service.getVideo(created.id)!)).toBe('ready')
  })

  test('backward is always allowed, end back to start included', async () => {
    const { service } = makeService()
    const created = service.createVideo(input()).video
    await service.runScripting(created.id, [note('n1', 'first note')])
    await service.generateExport(created.id, [])
    expect(kanbanStageOf(service.getVideo(created.id)!)).toBe('ready')
    expect(service.moveExport(created.id, 'scripting').ok).toBe(true)
    const parked = service.getVideo(created.id)!
    expect(kanbanStageOf(parked)).toBe('scripting')
    expect(parked.status).toBe('awaiting-approval')
    expect(service.moveExport(created.id, 'approval').ok).toBe(true)
  })

  test('moving an unknown card fails honestly', () => {
    const { service } = makeService()
    const res = service.moveExport('missing', 'approval')
    expect(res.ok).toBe(false)
    expect(res.error).toBeTruthy()
  })
})

describe('scene helpers', () => {
  test('fallback scenes are capped and always end with the outro', () => {
    const many = Array.from({ length: 10 }, (_, i) => note(`n${i}`, `note ${i}`))
    const scenes = buildFallbackScenes(many)
    expect(scenes.length).toBeLessThanOrEqual(7)
    expect(scenes[scenes.length - 1]?.kind).toBe('outro')
  })

  test('fallback story logline comes from the first note content sentence', () => {
    const story = buildFallbackStory([note('n1', 'harbour', 'lanterns lit the harbour at dusk. boats came home. second line.')])
    expect(story.logline).toBe('lanterns lit the harbour at dusk.')
    expect(story.chapters[0]?.sourceNoteIds).toEqual(['n1'])
    const scenes = scenesFromStory(story)
    expect(scenes[0]?.kind).toBe('hook')
    expect(scenes[0]?.body).toBe(story.logline)
  })

  test('parseVideoStory reads the object out of prose and drops hollow chapters', () => {
    const parsed = parseVideoStory('here: {"title":"t","logline":"l","chapters":[{"title":"one","body":"b1"},{"title":"two"},{"title":"three","body":"b3"}]} done')
    expect(parsed?.title).toBe('t')
    expect(parsed?.logline).toBe('l')
    expect(parsed?.chapters).toHaveLength(2)
    expect(parseVideoStory('no json here')).toBeNull()
    expect(parseVideoStory('{"title":"x","chapters":[]}')).toBeNull()
  })

  test('parseVideoScenes reads JSON out of prose and drops titleless items', () => {
    const parsed = parseVideoScenes('here you go: [{"title":"one"},{"body":"no title"},{"kind":"outro","title":"bye","bullets":["x", 3]}] done')
    expect(parsed).toHaveLength(2)
    expect(parsed?.[0]?.kind).toBe('hook')
    expect(parsed?.[1]?.kind).toBe('outro')
    expect(parsed?.[1]?.bullets).toEqual(['x'])
    expect(parseVideoScenes('no json here')).toBeNull()
  })
})

describe('supportedDownloadFormatsFor memoization — GLOBAL-041', () => {
  function countingRenderer() {
    const { service, renderer } = makeService()
    let calls = 0
    let failFirst = false
    ;(renderer as any).supportedFormats = async () => {
      calls += 1
      if (failFirst) { failFirst = false; throw new Error('probe boom') }
      return ['webm'] as Array<'webm'>
    }
    return { service, calls: () => calls, failNextProbe: () => { failFirst = true } }
  }

  test('two same-size projects share one renderer probe', async () => {
    const { service, calls } = countingRenderer()
    const a = service.createVideo(input()).video
    const b = service.createVideo(input({ title: 'second', noteIds: ['n2'], noteTitles: ['second note'] })).video
    expect(a.width).toBe(b.width)
    expect(await service.supportedDownloadFormatsFor(a.id)).toEqual(['webm'])
    expect(await service.supportedDownloadFormatsFor(b.id)).toEqual(['webm'])
    expect(calls()).toBe(1)
  })

  test('a different canvas size probes again', async () => {
    const { service, calls } = countingRenderer()
    const a = service.createVideo(input()).video
    const c = service.createVideo(input({ title: 'square', formatId: 'post', resolution: '720p', noteIds: ['n3'], noteTitles: ['third note'] })).video
    await service.supportedDownloadFormatsFor(a.id)
    await service.supportedDownloadFormatsFor(c.id)
    expect(calls()).toBe(2)
  })

  test('unknown id returns [] without probing', async () => {
    const { service, calls } = countingRenderer()
    expect(await service.supportedDownloadFormatsFor('no-such-id')).toEqual([])
    expect(calls()).toBe(0)
  })

  test('a rejected probe is not cached — the next call retries', async () => {
    const { service, calls, failNextProbe } = countingRenderer()
    const a = service.createVideo(input()).video
    failNextProbe()
    expect(await service.supportedDownloadFormatsFor(a.id)).toEqual([])
    expect(await service.supportedDownloadFormatsFor(a.id)).toEqual(['webm'])
    expect(calls()).toBe(2)
  })
})
