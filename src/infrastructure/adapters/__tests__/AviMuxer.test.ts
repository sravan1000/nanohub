// @ts-ignore — bun:test types not in registry, runtime provides it
import { describe, expect, test } from 'bun:test'
import { muxAvi } from '../AviMuxer'

function u32(bytes: Uint8Array, at: number): number {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(at, true)
}

function text4(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + 4))
}

describe('muxAvi — RIFF structure', () => {
  test('writes a valid RIFF/AVI skeleton with indexed JPEG frames', async () => {
    const frames = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5, 6, 7, 8])]
    const blob = muxAvi(frames, 720, 1280, 15)
    expect(blob.type).toBe('video/x-msvideo')
    const bytes = new Uint8Array(await blob.arrayBuffer())

    expect(text4(bytes, 0)).toBe('RIFF')
    expect(u32(bytes, 4)).toBe(bytes.length - 8)
    expect(text4(bytes, 8)).toBe('AVI ')

    const joined = new TextDecoder().decode(bytes)
    expect(joined).toContain('hdrl')
    expect(joined).toContain('avih')
    expect(joined).toContain('strh')
    expect(joined).toContain('strf')
    expect(joined).toContain('MJPG')
    expect(joined).toContain('movi')
    expect(joined).toContain('idx1')

    // avih dwTotalFrames sits 16 bytes into the avih payload.
    const avihAt = joined.indexOf('avih')
    expect(u32(bytes, avihAt + 8 + 16)).toBe(2)

    // Two movie chunks, then the index points back at them movi-relative.
    const firstChunk = joined.indexOf('00dc')
    expect(firstChunk).toBeGreaterThan(joined.indexOf('movi'))
    expect(u32(bytes, firstChunk + 4)).toBe(3)
    const idxAt = joined.indexOf('idx1')
    expect(text4(bytes, idxAt + 8)).toBe('00dc')
    expect(u32(bytes, idxAt + 12)).toBe(0x10) // keyframe flag
    expect(u32(bytes, idxAt + 8 + 16 + 8)).toBe(4 + 8 + 3 + 1) // entry 2 offset field: first chunk (hdr+3+pad) after the 4-byte movi tag
  })

  test('odd-sized frames are padded to even RIFF boundaries', async () => {
    const blob = muxAvi([new Uint8Array([9]), new Uint8Array([8, 8])], 16, 16, 15)
    const bytes = new Uint8Array(await blob.arrayBuffer())
    const joined = new TextDecoder().decode(bytes)
    expect(u32(bytes, 4)).toBe(bytes.length - 8)
    expect((joined.match(/00dc/g) || []).length).toBe(4) // 2 chunks + 2 index entries
  })
})
