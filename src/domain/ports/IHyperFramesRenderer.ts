import type { VideoDownloadFormat, VideoProject, VideoScene, VideoStyle } from '../entities/VideoProject'

/**
 * HyperFrames composition spec: a video project reduced to what the
 * renderer needs. The composition is a plain HTML document following the
 * HyperFrames contract (root carries data-composition-id + data-width +
 * data-height; each scene is a clip with data-start / data-duration /
 * data-track-index), so the same scenes render in-browser today and could
 * go through the HyperFrames CLI (`hyperframes render`) unchanged later.
 */
export interface HyperFramesSpec {
  id: string
  title: string
  width: number
  height: number
  style: VideoStyle
  captions: boolean
  scenes: VideoScene[]
}

export interface HyperFramesRenderResult {
  compositionHtml: string
  /** Captured video file when the browser can record one; null when it
   *  cannot (the composition + in-app preview still work). */
  blob: Blob | null
  mimeType: string
  fileName: string
  durationSec: number
}

export interface IHyperFramesRenderer {
  buildComposition(spec: HyperFramesSpec): string
  render(
    spec: HyperFramesSpec,
    opts?: { format?: VideoDownloadFormat; onProgress?: (percent: number) => void },
  ): Promise<HyperFramesRenderResult>
  /** Containers this browser can really encode right now (the download
   *  menu disables the rest instead of promising a fake file). */
  supportedFormats(spec: Pick<HyperFramesSpec, 'width' | 'height'>): Promise<VideoDownloadFormat[]>
}

/** The renderer input for a saved project (scenes already written). */
export function specFromProject(
  project: Pick<VideoProject, 'id' | 'title' | 'width' | 'height' | 'style' | 'captions' | 'scenes'>,
): HyperFramesSpec {
  return {
    id: project.id,
    title: project.title,
    width: project.width,
    height: project.height,
    style: project.style,
    captions: project.captions,
    scenes: project.scenes,
  }
}
