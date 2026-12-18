// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { VideoService } from '../VideoService'
import {
  buildFallbackScenes,
  buildFallbackStory,
  dimensionsFor,
  parseVideoScenes,
  parseVideoStory,
  scenesFromStory,
  toVideoProject,
  type CreateVideoInput,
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
  async checkStatus(): Promise<NanoStatus> { return { state: 'available', message: 'ok', api: 'none' } }
  async createSession(): Promise<NanoSessionLike> { return {} }
  async prompt(prompt: string): Promise<string> {
    if (this.mode === 'throw') throw new Error('offline basics selected')
    if (this.mode === 'garbage') return 'sure thing, here is your video!'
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

  test('new projects are born processing at the story stage', () => {
    const project = toVideoProject(input({ formatId: 'post', resolution: '720p' }))
    expect(project.status).toBe('processing')
    expect(project.stage).toBe('story')
    expect(project.width).toBe(720)
    expect(project.title).toBe('first note')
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

describe('VideoService — background generation', () => {
  test('nano story then scenes walk story → scenes → render → done and persist ready', async () => {
    const { service, renderer } = makeService()
    const created = service.createVideo(input({ noteIds: ['n1', 'n2'], noteTitles: ['first note', 'second note'] })).video
    const stages: string[] = []
    const result = await service.generateVideo(created.id, [note('n1', 'first note'), note('n2', 'second note')], {
      onProgress: (e) => stages.push(e.stage),
    })
    expect(result.ok).toBe(true)
    expect(result.blob).toBeNull()
    expect(stages).toEqual(['story', 'scenes', 'render', 'done'])
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('ready')
    expect(saved.story?.title).toBe('the alpha story')
    expect(saved.story?.chapters).toHaveLength(3)
    expect(saved.story?.chapters[0]?.sourceNoteIds).toEqual(['n1'])
    expect(saved.progress).toBe(100)
    expect(saved.scenes).toHaveLength(3)
    expect(saved.scenes[0]?.kind).toBe('hook')
    expect(saved.scenes[0]?.sourceNoteId).toBe('n1')
    expect(renderer.builtSpecs.length).toBeGreaterThan(0)
    expect(renderer.builtSpecs[0]?.width).toBe(1080)
    expect(renderer.builtSpecs[0]?.height).toBe(1920)
  })

  test('when nano is unavailable the notes become a story, then scenes from it', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input({ noteIds: ['n1'], noteTitles: ['first note'] })).video
    const result = await service.generateVideo(created.id, [note('n1', 'first note')])
    expect(result.ok).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('ready')
    expect(saved.story?.chapters.length).toBeGreaterThan(0)
    expect(saved.story?.chapters[0]?.body).toContain('some words worth filming')
    expect(saved.scenes[0]?.kind).toBe('hook')
    expect(saved.scenes[0]?.body).toBe(saved.story?.logline)
    expect(saved.scenes[saved.scenes.length - 1]?.kind).toBe('outro')
    expect(saved.scenes.some((s) => s.sourceNoteId === 'n1')).toBe(true)
  })

  test('the fallback story is woven from the notes own words, never their summaries', async () => {
    const nano = new FakeNano()
    nano.mode = 'throw'
    const { service } = makeService(nano)
    const created = service.createVideo(input({ noteIds: ['n1'], noteTitles: ['harbour'] })).video
    const harbour = note('n1', 'harbour', 'lanterns lit the harbour at dusk. boats came home.')
    harbour.summary = 'SUMMARYONLY harbour report'
    const result = await service.generateVideo(created.id, [harbour])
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
    const result = await service.generateVideo(created.id, [note('n1', 'first note')])
    expect(result.ok).toBe(true)
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('ready')
    expect(saved.story?.chapters.length).toBeGreaterThan(0)
  })

  test('no words to film lands failed with a plain reason, never a throw', async () => {
    const { service } = makeService()
    const created = service.createVideo(input()).video
    const result = await service.generateVideo(created.id, [])
    expect(result.ok).toBe(false)
    const saved = service.getVideo(created.id)!
    expect(saved.status).toBe('failed')
    expect(saved.stage).toBe('failed')
    expect(saved.error).toBeTruthy()
  })

  test('unknown id fails honestly', async () => {
    const { service } = makeService()
    const result = await service.generateVideo('missing', [note('n1', 'first note')])
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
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
