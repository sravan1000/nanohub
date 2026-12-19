// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { buildPptxBytes, pptxSlidesFromScenes } from '../Pptx'

/** Minimal stored-zip reader: walks local file headers (our writer
 *  stores entries uncompressed) and returns name → text. */
function readZip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder()
  const out = new Map<string, string>()
  let offset = 0
  while (offset + 30 <= bytes.length && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true)
    expect(method).toBe(0)
    const size = view.getUint32(offset + 18, true)
    const nameLen = view.getUint16(offset + 26, true)
    const extraLen = view.getUint16(offset + 28, true)
    const name = decoder.decode(bytes.slice(offset + 30, offset + 30 + nameLen))
    const dataStart = offset + 30 + nameLen + extraLen
    out.set(name, decoder.decode(bytes.slice(dataStart, dataStart + size)))
    offset = dataStart + size
  }
  return out
}

const SLIDES = [
  { title: 'hello <world> & friends', body: 'opening line', bullets: ['one point', 'two'], sourceTitle: 'first note' },
  { title: 'the middle', body: '', bullets: ['only a bullet'] },
]

describe('pptx builder — a real package, not a renamed zip', () => {
  test('starts with PK and ends with an end-of-central-directory record', () => {
    const bytes = buildPptxBytes(SLIDES, { title: 'deck', style: 'calm' })
    expect(String.fromCharCode(bytes[0]!, bytes[1]!)).toBe('PK')
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50)
  })

  test('carries every part a presentation needs, one slide file per slide', () => {
    const parts = readZip(buildPptxBytes(SLIDES, { title: 'deck' }))
    for (const name of [
      '[Content_Types].xml',
      '_rels/.rels',
      'docProps/core.xml',
      'docProps/app.xml',
      'ppt/presentation.xml',
      'ppt/_rels/presentation.xml.rels',
      'ppt/theme/theme1.xml',
      'ppt/slideMasters/slideMaster1.xml',
      'ppt/slideLayouts/slideLayout1.xml',
      'ppt/slides/slide1.xml',
      'ppt/slides/slide2.xml',
    ]) {
      expect(parts.has(name), name).toBe(true)
    }
    expect(parts.get('[Content_Types].xml')).toContain('/ppt/slides/slide2.xml')
    expect(parts.get('ppt/presentation.xml')).toContain('12192000')
  })

  test('slide text is XML-escaped and themes change the ground', () => {
    const calm = readZip(buildPptxBytes(SLIDES, { style: 'calm' }))
    expect(calm.get('ppt/slides/slide1.xml')).toContain('hello &lt;world&gt; &amp; friends')
    expect(calm.get('ppt/slides/slide1.xml')).toContain('F7F3EC')
    const bold = readZip(buildPptxBytes(SLIDES, { style: 'bold' }))
    expect(bold.get('ppt/slides/slide1.xml')).toContain('1C1B17')
  })

  test('control characters XML 1.0 forbids are stripped, not emitted raw', () => {
    const parts = readZip(buildPptxBytes([{ title: 'a\u0007b\u0000c', body: 'x\ty', bullets: [] }], {}))
    const xml = parts.get('ppt/slides/slide1.xml') ?? ''
    expect(xml).toContain('abc')
    expect(xml).not.toContain('\u0007')
    expect(xml).not.toContain('\u0000')
  })

  test('speaker notes rides only when asked, quoting the source note', () => {
    const without = readZip(buildPptxBytes(SLIDES, {}))
    expect([...without.keys()].some((k) => k.includes('notesSlides'))).toBe(false)
    const withNotes = readZip(buildPptxBytes(SLIDES, { speakerNotes: true }))
    expect(withNotes.has('ppt/notesSlides/notesSlide1.xml')).toBe(true)
    expect(withNotes.get('ppt/notesSlides/notesSlide1.xml')).toContain('first note')
  })

  test('the same script builds byte-identical files', () => {
    const a = buildPptxBytes(SLIDES, { title: 'deck', style: 'clean', speakerNotes: true })
    const b = buildPptxBytes(SLIDES, { title: 'deck', style: 'clean', speakerNotes: true })
    expect(a.length).toBe(b.length)
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true)
  })

  test('scenes map to slides in order, and an empty script still builds one slide', () => {
    const slides = pptxSlidesFromScenes([
      { title: 'a', body: 'b', bullets: ['x'], sourceTitle: 'note a' },
      { title: 'c', body: '', bullets: [] },
    ])
    expect(slides[0]).toEqual({ title: 'a', body: 'b', bullets: ['x'], sourceTitle: 'note a' })
    const parts = readZip(buildPptxBytes([], { title: 'fallback' }))
    expect(parts.has('ppt/slides/slide1.xml')).toBe(true)
    expect(parts.get('ppt/slides/slide1.xml')).toContain('fallback')
  })
})
