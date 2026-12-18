import { downloadFormatOf, totalDurationSec, type VideoDownloadFormat, type VideoScene, type VideoStyle } from '../../domain/entities/VideoProject'
import { muxAvi } from './AviMuxer'
import type { HyperFramesRenderResult, HyperFramesSpec, IHyperFramesRenderer } from '../../domain/ports/IHyperFramesRenderer'

/**
 * In-browser HyperFrames renderer. `buildComposition` emits a real
 * HyperFrames document (root `data-composition-id` / `data-width` /
 * `data-height`, one timed clip per scene with `data-start` /
 * `data-duration` / `data-track-index`) with zero external requests —
 * the same file the HyperFrames CLI renders with `hyperframes render`.
 * `render` captures that composition here by painting each scene to a
 * canvas on the composition clock, so a saved video downloads as a
 * file without anything leaving the device. Default (WebM) records via
 * MediaRecorder in real time. The download menu's other containers
 * encode offline-clock via WebCodecs — MP4/MOV (H.264) and MKV/WebM
 * (VP9) muxed by Mediabunny, AVI from per-frame JPEGs (AviMuxer) —
 * and degrade to `blob: null` where the browser has no encoder, so
 * the menu disables them instead of promising a fake file.
 */

const PALETTES: Record<VideoStyle, { bg: string; ink: string; soft: string; accent: string; onAccent: string }> = {
  calm: { bg: '#f4f1e8', ink: '#1c1b17', soft: '#5c594f', accent: '#e4572e', onAccent: '#ffffff' },
  bold: { bg: '#1c1b17', ink: '#f4f1e8', soft: '#b9b4a4', accent: '#e4572e', onAccent: '#ffffff' },
  clean: { bg: '#ffffff', ink: '#1c1b17', soft: '#66645c', accent: '#1c1b17', onAccent: '#ffffff' },
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function slugifyTitle(title: string): string {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  return slug || 'video'
}

export function buildHyperFramesComposition(spec: HyperFramesSpec): string {
  const palette = PALETTES[spec.style]
  const total = totalDurationSec(spec.scenes)
  let start = 0
  const scenesHtml = spec.scenes
    .map((scene) => {
      const at = start
      start += scene.durationSec
      const kicker = scene.sourceTitle || (scene.kind === 'hook' ? 'from your notebook' : scene.kind === 'outro' ? 'the end' : 'from your notebook')
      const bullets = scene.bullets.length
        ? `<ul>${scene.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`
        : ''
      const caption = spec.captions ? `<div class="caption">${escapeHtml(scene.title)}</div>` : ''
      return `<div class="scene scene-${scene.kind}" data-start="${at.toFixed(2)}" data-duration="${scene.durationSec.toFixed(2)}" data-track-index="0"><p class="kicker">${escapeHtml(kicker)}</p><h1>${escapeHtml(scene.title)}</h1>${scene.body ? `<p class="body">${escapeHtml(scene.body)}</p>` : ''}${bullets}${caption}</div>`
    })
    .join('\n')
  const compId = `nano-video-${spec.id}`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(spec.title)}</title>
<style>
  * { box-sizing: border-box; margin: 0; }
  body { background: ${palette.bg}; }
  [data-composition-id] { position: relative; width: ${spec.width}px; height: ${spec.height}px; overflow: hidden; background: ${palette.bg}; color: ${palette.ink}; font-family: system-ui, -apple-system, 'Segoe UI', Arial, sans-serif; }
  .scene { position: absolute; inset: 0; display: flex; flex-direction: column; justify-content: center; padding: 8%; }
  .scene .kicker { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.62em; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.accent}; margin-bottom: 0.9em; }
  .scene h1 { font-family: Georgia, 'Iowan Old Style', Palatino, serif; font-weight: 540; font-size: 2.1em; line-height: 1.12; letter-spacing: -0.015em; }
  .scene .body { margin-top: 0.8em; font-size: 0.95em; line-height: 1.5; color: ${palette.soft}; max-width: 32em; }
  .scene ul { margin-top: 0.9em; list-style: none; }
  .scene li { font-size: 0.85em; line-height: 1.55; color: ${palette.soft}; }
  .scene li::before { content: "• "; color: ${palette.accent}; }
  .scene-outro { align-items: center; text-align: center; }
  .scene-outro .body { margin-left: auto; margin-right: auto; }
  .caption { position: absolute; left: 0; right: 0; bottom: 0; padding: 0.55em 8%; background: #1c1b17; color: #f4f1e8; font-size: 0.72em; text-align: center; }
</style>
</head>
<body>
<div data-composition-id="${compId}" data-width="${spec.width}" data-height="${spec.height}" data-fps="30" style="font-size:${Math.max(10, Math.round(spec.width / 26))}px">
${scenesHtml}
</div>
<script>
  window.__timelines = window.__timelines || {};
  window.__timelines[${JSON.stringify(compId)}] = { duration: ${total.toFixed(2)} };
</script>
</body>
</html>`
}

function sceneAt(scenes: VideoScene[], tSec: number): { scene: VideoScene; localT: number; index: number } | null {
  let start = 0
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i]!
    if (tSec < start + scene.durationSec || i === scenes.length - 1) {
      return { scene, localT: Math.max(0, tSec - start), index: i }
    }
    start += scene.durationSec
  }
  return null
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const trial = current ? `${current} ${word}` : word
    if (ctx.measureText(trial).width <= maxWidth || !current) {
      current = trial
    } else {
      lines.push(current)
      current = word
      if (lines.length >= maxLines) break
    }
  }
  if (current && lines.length < maxLines) lines.push(current)
  if (lines.length === maxLines && current) {
    lines[maxLines - 1] = `${lines[maxLines - 1]!.replace(/…$/, '')}…`
  }
  return lines
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  spec: HyperFramesSpec,
  captureW: number,
  captureH: number,
  tSec: number,
) {
  const palette = PALETTES[spec.style]
  const total = Math.max(0.1, totalDurationSec(spec.scenes))
  const found = sceneAt(spec.scenes, tSec)
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, captureW, captureH)
  if (!found) return
  const { scene, localT } = found
  const fadeIn = Math.min(1, localT / 0.35)
  const remain = scene.durationSec - localT
  const fadeOut = Math.min(1, Math.max(0.25, remain / 0.35))
  ctx.globalAlpha = Math.min(fadeIn, fadeOut)

  const unit = captureW / 100
  const padX = unit * 8
  const maxTextW = captureW - padX * 2
  const centered = scene.kind === 'outro'
  ctx.textAlign = centered ? 'center' : 'left'
  const textX = centered ? captureW / 2 : padX

  // kicker
  ctx.fillStyle = palette.accent
  ctx.fillRect(centered ? captureW / 2 - unit * 2 : padX, captureH * 0.16, unit * 4, Math.max(3, unit * 0.7))
  ctx.fillStyle = palette.accent
  ctx.font = `600 ${Math.round(unit * 2.1)}px ui-monospace, Menlo, Consolas, monospace`
  const kicker = (scene.sourceTitle || 'from your notebook').toUpperCase()
  ctx.fillText(kicker, textX, captureH * 0.16 + unit * 4.2)

  // title (serif, wrapped)
  ctx.fillStyle = palette.ink
  ctx.font = `540 ${Math.round(unit * (captureW >= captureH ? 6.4 : 7.6))}px Georgia, 'Iowan Old Style', Palatino, serif`
  const titleLines = wrapLines(ctx, scene.title, maxTextW, 4)
  let y = captureH * (centered ? 0.34 : 0.3)
  const titleLineH = unit * (captureW >= captureH ? 7.4 : 8.8)
  for (const line of titleLines) {
    ctx.fillText(line, textX, y)
    y += titleLineH
  }

  // body
  if (scene.body) {
    y += unit * 2.2
    ctx.fillStyle = palette.soft
    ctx.font = `${Math.round(unit * 3)}px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`
    const bodyLines = wrapLines(ctx, scene.body, maxTextW * (centered ? 0.82 : 1), 3)
    for (const line of bodyLines) {
      ctx.fillText(line, textX, y)
      y += unit * 4.4
    }
  }

  // bullets
  if (scene.bullets.length) {
    y += unit * 1.6
    ctx.font = `${Math.round(unit * 2.9)}px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`
    for (const bullet of scene.bullets.slice(0, 3)) {
      ctx.fillStyle = palette.accent
      const bulletText = bullet.startsWith('•') ? bullet : `•  ${bullet}`
      ctx.fillText(bulletText, textX, y)
      y += unit * 4.4
    }
    ctx.fillStyle = palette.ink
  }

  ctx.globalAlpha = 1

  // captions strip
  if (spec.captions) {
    const stripH = captureH * 0.085
    ctx.fillStyle = '#1c1b17'
    ctx.fillRect(0, captureH - stripH, captureW, stripH)
    ctx.fillStyle = '#f4f1e8'
    ctx.font = `${Math.round(unit * 2.7)}px system-ui, -apple-system, 'Segoe UI', Arial, sans-serif`
    ctx.textAlign = 'center'
    const caption = scene.title.length > 64 ? `${scene.title.slice(0, 63)}…` : scene.title
    ctx.fillText(caption, captureW / 2, captureH - stripH / 2 + unit * 0.95)
    ctx.textAlign = 'left'
  }

  // playhead bar
  ctx.fillStyle = palette.accent
  ctx.fillRect(0, captureH - Math.max(4, unit * 0.8), captureW * Math.min(1, tSec / total), Math.max(4, unit * 0.8))
}

function pickMimeType(family: 'webm' | 'mp4' = 'webm'): string {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = family === 'mp4'
    ? ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4']
    : ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate
    } catch {
      // keep trying the next candidate
    }
  }
  return ''
}

function evenDim(value: number): number {
  return Math.max(16, Math.round(value / 2) * 2)
}

/** Capture size for an encode pass: capped long edge (authored size
 *  stays in the composition), optionally even-rounded for H.264. */
function captureDims(spec: HyperFramesSpec, maxLongEdge: number, even: boolean): { width: number; height: number } {
  const scale = Math.min(1, maxLongEdge / Math.max(spec.width, spec.height))
  const width = Math.round(spec.width * scale)
  const height = Math.round(spec.height * scale)
  return even ? { width: evenDim(width), height: evenDim(height) } : { width: Math.max(16, width), height: Math.max(16, height) }
}

type MediabunnyModule = typeof import('mediabunny')
let mediabunnyPromise: Promise<MediabunnyModule> | null = null

/** Lazy: Mediabunny only loads when a download actually encodes, so
 *  the app shell and unit tests never pull the muxer in. */
function loadMediabunny(): Promise<MediabunnyModule> {
  mediabunnyPromise ??= import('mediabunny')
  return mediabunnyPromise
}

export class BrowserHyperFramesRenderer implements IHyperFramesRenderer {
  buildComposition(spec: HyperFramesSpec): string {
    return buildHyperFramesComposition(spec)
  }

  async supportedFormats(spec: Pick<HyperFramesSpec, 'width' | 'height'>): Promise<VideoDownloadFormat[]> {
    if (typeof document === 'undefined') return []
    const out: VideoDownloadFormat[] = []
    const dims = captureDims({ width: spec.width, height: spec.height } as HyperFramesSpec, 1920, true)
    let avcOk = false
    let vp9Ok = false
    try {
      const mb = await loadMediabunny()
      const [avc, vp9] = await Promise.all([
        mb.canEncodeVideo('avc', { width: dims.width, height: dims.height, frameRate: 30 }).catch(() => false),
        mb.canEncodeVideo('vp9', { width: dims.width, height: dims.height, frameRate: 30 }).catch(() => false),
      ])
      avcOk = avc
      vp9Ok = vp9
    } catch {
      // no muxer loadable — recorder-only formats below still count
    }
    if (avcOk || pickMimeType('mp4')) out.push('mp4')
    if (vp9Ok || pickMimeType('webm')) out.push('webm')
    if (avcOk) out.push('mov')
    if (vp9Ok) out.push('mkv')
    // AVI needs only canvas JPEG capture, which every canvas browser has.
    const probe = document.createElement('canvas')
    if (typeof probe.toBlob === 'function' && probe.getContext('2d')) out.push('avi')
    return out
  }

  async render(
    spec: HyperFramesSpec,
    opts?: { format?: VideoDownloadFormat; onProgress?: (percent: number) => void },
  ): Promise<HyperFramesRenderResult> {
    const compositionHtml = buildHyperFramesComposition(spec)
    const durationSec = totalDurationSec(spec.scenes)
    const requested = opts?.format ?? 'webm'
    const base = (blob: Blob | null, format: VideoDownloadFormat): HyperFramesRenderResult => ({
      compositionHtml,
      blob,
      mimeType: downloadFormatOf(format).mime,
      fileName: `${slugifyTitle(spec.title)}.${downloadFormatOf(format).ext}`,
      durationSec,
    })
    if (spec.scenes.length === 0 || durationSec === 0) return base(null, requested)

    if (requested === 'avi') {
      const blob = await this.renderAvi(spec, opts?.onProgress)
      return base(blob, 'avi')
    }
    if (requested === 'mp4' || requested === 'mov' || requested === 'mkv') {
      const encoded = await this.renderEncoded(spec, requested, opts?.onProgress)
      if (encoded) return base(encoded, requested)
      if (requested === 'mp4') {
        // Safari-grade fallback: recorder MP4 where WebCodecs is absent.
        const recorded = await this.renderRealtime(spec, 'mp4', opts?.onProgress)
        if (recorded) return base(recorded, 'mp4')
      }
      return base(null, requested)
    }
    // WebM (the background job's default): real-time recorder first —
    // proven path — then the offline WebCodecs encode as fallback.
    const recorded = await this.renderRealtime(spec, 'webm', opts?.onProgress)
    if (recorded) {
      const format: VideoDownloadFormat = recorded.type.includes('mp4') ? 'mp4' : 'webm'
      return base(recorded, format)
    }
    const encoded = await this.renderEncoded(spec, 'webm', opts?.onProgress)
    return base(encoded, 'webm')
  }

  /** Offline-clock encode via WebCodecs + Mediabunny muxers: paint each
   *  frame on the composition clock and hand it to the encoder — no
   *  real-time wait. Returns null where the browser can't encode. */
  private async renderEncoded(
    spec: HyperFramesSpec,
    format: Exclude<VideoDownloadFormat, 'avi'>,
    onProgress?: (percent: number) => void,
  ): Promise<Blob | null> {
    if (typeof document === 'undefined') return null
    const codec = format === 'mkv' || format === 'webm' ? 'vp9' : 'avc'
    const { width, height } = captureDims(spec, 1920, codec === 'avc')
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    let mb: MediabunnyModule
    try {
      mb = await loadMediabunny()
      if (!(await mb.canEncodeVideo(codec, { width, height, frameRate: 30 }))) return null
    } catch {
      return null
    }
    const target = new mb.BufferTarget()
    const outFormat =
      format === 'mp4' ? new mb.Mp4OutputFormat()
      : format === 'mov' ? new mb.MovOutputFormat()
      : format === 'mkv' ? new mb.MkvOutputFormat()
      : new mb.WebMOutputFormat()
    const output = new mb.Output({ format: outFormat, target })
    const source = new mb.CanvasSource(canvas, { codec, quality: mb.QUALITY_HIGH })
    output.addVideoTrack(source, { frameRate: 30 })
    try {
      await output.start()
      const total = totalDurationSec(spec.scenes)
      const fps = 30
      for (let t = 0; t < total - 1e-9; t += 1 / fps) {
        drawFrame(ctx, spec, width, height, t)
        await source.add(t, Math.min(1 / fps, total - t))
        onProgress?.(55 + 41 * (t / total))
      }
      await output.finalize()
    } catch {
      try { await output.cancel() } catch { /* already closed */ }
      return null
    }
    if (!target.buffer || target.buffer.byteLength === 0) return null
    return new Blob([target.buffer], { type: downloadFormatOf(format).mime })
  }

  /** AVI from per-frame JPEGs at 15fps (Motion JPEG) — larger, classic,
   *  and playable by everything including very old players. */
  private async renderAvi(spec: HyperFramesSpec, onProgress?: (percent: number) => void): Promise<Blob | null> {
    if (typeof document === 'undefined') return null
    const { width, height } = captureDims(spec, 1280, false)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx || typeof canvas.toBlob !== 'function') return null
    const total = totalDurationSec(spec.scenes)
    const fps = 15
    const frameCount = Math.max(1, Math.ceil(total * fps))
    const frames: Uint8Array[] = []
    for (let i = 0; i < frameCount; i++) {
      const t = Math.min(i / fps, Math.max(0, total - 1 / fps))
      drawFrame(ctx, spec, width, height, t)
      const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
      if (!jpeg) return null
      frames.push(new Uint8Array(await jpeg.arrayBuffer()))
      onProgress?.(55 + 41 * (i / Math.max(1, frameCount - 1 || 1)))
    }
    return muxAvi(frames, width, height, fps)
  }

  /** Real-time MediaRecorder capture (the generation job's WebM path,
   *  and the MP4 fallback where WebCodecs is absent). */
  private async renderRealtime(
    spec: HyperFramesSpec,
    family: 'webm' | 'mp4',
    onProgress?: (percent: number) => void,
  ): Promise<Blob | null> {
    const durationSec = totalDurationSec(spec.scenes)
    if (typeof document === 'undefined' || spec.scenes.length === 0 || durationSec === 0) return null
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const stream = typeof canvas.captureStream === 'function' ? canvas.captureStream(30) : null
    if (!ctx || !stream || typeof MediaRecorder === 'undefined') return null

    const { width, height } = captureDims(spec, 1920, false)
    canvas.width = width
    canvas.height = height

    const mime = pickMimeType(family)
    return new Promise<Blob | null>((resolve) => {
      const chunks: BlobPart[] = []
      let recorder: MediaRecorder
      try {
        recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 5_000_000 } : undefined)
      } catch {
        resolve(null)
        return
      }
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data)
      }
      recorder.onstop = () => {
        clearInterval(timer)
        const blob = chunks.length ? new Blob(chunks, { type: mime || 'video/webm' }) : null
        resolve(blob && blob.size > 0 ? blob : null)
      }
      const startedAt = performance.now()
      const tick = () => {
        const tSec = (performance.now() - startedAt) / 1000
        drawFrame(ctx, spec, canvas.width, canvas.height, Math.min(tSec, durationSec))
        onProgress?.(55 + 41 * Math.min(1, tSec / durationSec))
        if (tSec >= durationSec) {
          try { recorder.stop() } catch { clearInterval(timer); resolve(null) }
        }
      }
      const timer = setInterval(tick, 50)
      try {
        recorder.start(250)
      } catch {
        clearInterval(timer)
        resolve(null)
        return
      }
      tick()
    })
  }
}
