// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { buildHyperFramesComposition, BrowserHyperFramesRenderer } from '../BrowserHyperFramesRenderer'
import type { HyperFramesSpec } from '../../../domain/ports/IHyperFramesRenderer'
import { VIDEO_DOWNLOAD_FORMATS } from '../../../domain/entities/VideoProject'

function spec(overrides: Partial<HyperFramesSpec> = {}): HyperFramesSpec {
  return {
    id: 'abc123',
    title: 'my <film>',
    width: 1080,
    height: 1920,
    style: 'calm',
    captions: true,
    scenes: [
      { id: 's1', kind: 'hook', title: 'opening <script>alert(1)</script>', body: 'intro words', bullets: [], durationSec: 3 },
      { id: 's2', kind: 'point', title: 'the point', body: '', bullets: ['one', 'two'], durationSec: 3.2 },
      { id: 's3', kind: 'outro', title: 'the end', body: 'bye', bullets: [], durationSec: 2.6 },
    ],
    ...overrides,
  }
}

describe('buildHyperFramesComposition — the contract', () => {
  test('root carries composition id and authored size; scenes are timed clips in order', () => {
    const html = buildHyperFramesComposition(spec())
    expect(html).toContain('data-composition-id="nano-video-abc123"')
    expect(html).toContain('data-width="1080"')
    expect(html).toContain('data-height="1920"')
    expect(html).toContain('data-start="0.00"')
    expect(html).toContain('data-start="3.00"')
    expect(html).toContain('data-start="6.20"')
    expect(html).toContain('data-track-index="0"')
    expect(html).toContain('window.__timelines["nano-video-abc123"] = { duration: 8.80 }')
  })

  test('user words are escaped — note text can never become markup', () => {
    const html = buildHyperFramesComposition(spec())
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;')
    expect(html).toContain('my &lt;film&gt;')
  })

  test('captions strip exists only when captions are on', () => {
    expect(buildHyperFramesComposition(spec())).toContain('class="caption"')
    expect(buildHyperFramesComposition(spec({ captions: false }))).not.toContain('class="caption"')
  })

  test('clean style paints on white, bold on ink in the composition css', () => {
    expect(buildHyperFramesComposition(spec({ style: 'clean' }))).toContain('background: #ffffff')
    expect(buildHyperFramesComposition(spec({ style: 'bold' }))).toContain('background: #1c1b17')
  })
})

describe('download formats catalog', () => {
  test('offers the top five containers with honest mime types', () => {
    expect(VIDEO_DOWNLOAD_FORMATS.map((f) => f.id)).toEqual(['mp4', 'webm', 'mov', 'mkv', 'avi'])
    expect(VIDEO_DOWNLOAD_FORMATS.map((f) => f.ext)).toEqual(['mp4', 'webm', 'mov', 'mkv', 'avi'])
    expect(VIDEO_DOWNLOAD_FORMATS.find((f) => f.id === 'mov')?.mime).toBe('video/quicktime')
  })

  test('supportedFormats never claims a format the browser cannot encode', async () => {
    const renderer = new BrowserHyperFramesRenderer()
    const formats = await renderer.supportedFormats({ width: 720, height: 1280 })
    for (const f of formats) expect(VIDEO_DOWNLOAD_FORMATS.some((info) => info.id === f)).toBe(true)
  })

  test('explicit mp4 render in a recorder-less env still returns the composition, blob null', async () => {
    const renderer = new BrowserHyperFramesRenderer()
    const result = await renderer.render(spec(), { format: 'mp4' })
    expect(result.fileName.endsWith('.mp4')).toBe(true)
    expect(result.blob === null || result.blob instanceof Blob).toBe(true)
  })
})

describe('BrowserHyperFramesRenderer', () => {
  test('without a recording browser it still returns the composition (blob null)', async () => {
    const renderer = new BrowserHyperFramesRenderer()
    const result = await renderer.render(spec())
    expect(result.compositionHtml).toContain('data-composition-id="nano-video-abc123"')
    expect(result.durationSec).toBeCloseTo(8.8)
    expect(result.fileName.endsWith('.webm') || result.fileName.endsWith('.mp4')).toBe(true)
    // bun test has no canvas captureStream/MediaRecorder: honest null file.
    expect(result.blob === null || result.blob instanceof Blob).toBe(true)
  })
})
