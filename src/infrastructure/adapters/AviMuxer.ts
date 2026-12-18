/**
 * Minimal AVI (RIFF) muxer for JPEG frames — the fifth download format.
 * No browser muxer writes AVI, so the renderer captures each frame as a
 * JPEG (Motion JPEG, the classic AVI codec every player still opens)
 * and this writer packages them into a plain RIFF/AVI stream:
 * hdrl (avih + strl strh/strf) + movi chunks + idx1 index. Pure byte
 * assembly over finished frame bytes, so the structure is unit-testable
 * without a browser. Chunk offsets in idx1 count from the start of the
 * `movi` list (first chunk header sits at offset 4, after `movi`).
 */

function u32le(value: number): Uint8Array {
  const b = new Uint8Array(4)
  new DataView(b.buffer).setUint32(0, value >>> 0, true)
  return b
}

function u16le(value: number): Uint8Array {
  const b = new Uint8Array(2)
  new DataView(b.buffer).setUint16(0, value & 0xffff, true)
  return b
}

function i16le(value: number): Uint8Array {
  const b = new Uint8Array(2)
  new DataView(b.buffer).setInt16(0, value, true)
  return b
}

function ascii(text: string): Uint8Array {
  const b = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i++) b[i] = text.charCodeAt(i) & 0xff
  return b
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0)
  const out = new Uint8Array(total)
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

/** FourCC + size + payload, padded to even length (RIFF rule). */
function chunk(id: string, data: Uint8Array): Uint8Array {
  const pad = data.length % 2 === 1 ? new Uint8Array(1) : new Uint8Array(0)
  return concat([ascii(id), u32le(data.length), data, pad])
}

function list(type: string, body: Uint8Array): Uint8Array {
  return concat([ascii('LIST'), u32le(body.length + 4), ascii(type), body])
}

export function muxAvi(frames: Uint8Array[], width: number, height: number, fps: number): Blob {
  const frameCount = frames.length
  const maxFrame = frames.reduce((max, f) => Math.max(max, f.length), 0)

  const avih = concat([
    u32le(Math.round(1_000_000 / Math.max(1, fps))), // dwMicroSecPerFrame
    u32le(maxFrame * Math.max(1, fps)), // dwMaxBytesPerSec (approx)
    u32le(0), // dwPaddingGranularity
    u32le(0x10 | 0x100), // dwFlags: HASINDEX | ISINTERLEAVED
    u32le(frameCount), // dwTotalFrames
    u32le(0), // dwInitialFrames
    u32le(1), // dwStreams
    u32le(maxFrame), // dwSuggestedBufferSize
    u32le(width), // dwWidth
    u32le(height), // dwHeight
    u32le(0), u32le(0), u32le(0), u32le(0), // reserved
  ])

  const strh = concat([
    ascii('vids'), // fccType
    ascii('MJPG'), // fccHandler
    u32le(0), // dwFlags
    u16le(0), u16le(0), // wPriority, wLanguage
    u32le(0), // dwInitialFrames
    u32le(1), // dwScale
    u32le(Math.max(1, Math.round(fps))), // dwRate
    u32le(0), // dwStart
    u32le(frameCount), // dwLength
    u32le(maxFrame), // dwSuggestedBufferSize
    u32le(0xffffffff), // dwQuality (-1 = default)
    u32le(0), // dwSampleSize
    i16le(0), i16le(0), i16le(width), i16le(height), // rcFrame
  ])

  const strf = concat([
    u32le(40), // biSize
    u32le(width), // biWidth
    u32le(height), // biHeight (compressed data: players take the frame as-is)
    u16le(1), // biPlanes
    u16le(24), // biBitCount
    ascii('MJPG'), // biCompression
    u32le(maxFrame), // biSizeImage
    u32le(0), u32le(0), // biXPelsPerMeter, biYPelsPerMeter
    u32le(0), u32le(0), // biClrUsed, biClrImportant
  ])

  const strl = list('strl', concat([chunk('strh', strh), chunk('strf', strf)]))
  const hdrl = list('hdrl', concat([chunk('avih', avih), strl]))

  const movieChunks: Uint8Array[] = []
  const indexEntries: Uint8Array[] = []
  let moviOffset = 4 // first chunk header sits right after the `movi` fourcc
  for (const frame of frames) {
    const wrapped = chunk('00dc', frame)
    movieChunks.push(wrapped)
    indexEntries.push(concat([ascii('00dc'), u32le(0x10), u32le(moviOffset), u32le(frame.length)]))
    moviOffset += wrapped.length
  }
  const movi = list('movi', concat(movieChunks))
  const idx1 = chunk('idx1', concat(indexEntries))

  const riffBody = concat([ascii('AVI '), hdrl, movi, idx1])
  const riff = concat([ascii('RIFF'), u32le(riffBody.length), riffBody])
  return new Blob([riff.buffer as ArrayBuffer], { type: 'video/x-msvideo' })
}
