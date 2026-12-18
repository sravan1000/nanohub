import { normalizeVideoProject, toVideoProject, type CreateVideoInput, type VideoProject } from '../../domain/entities/VideoProject'
import type { IVideoRepository, VideoSaveResult, VideoStorageResult } from '../../domain/ports/IVideoRepository'
import { STORAGE_KEYS } from '../persistence/keys'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function isVideo(value: unknown): value is VideoProject {
  return (
    !!value &&
    typeof value === 'object' &&
    typeof (value as VideoProject).id === 'string' &&
    (value as VideoProject).id !== '' &&
    Array.isArray((value as VideoProject).noteIds)
  )
}

export class LocalStorageVideoRepository implements IVideoRepository {
  loadVideos(): VideoProject[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.VIDEO)
      const parsed = safeParse<unknown[]>(raw, [])
      if (!Array.isArray(parsed)) return []
      // Pre-export saves (plain videos) normalize into export cards in
      // memory — kind/stage/thoughts fill in without touching storage.
      return parsed.filter(isVideo).map(normalizeVideoProject)
    } catch {
      return []
    }
  }

  saveVideos(videos: VideoProject[]): VideoStorageResult {
    try {
      localStorage.setItem(STORAGE_KEYS.VIDEO, JSON.stringify(videos))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }

  getVideo(id: string): VideoProject | undefined {
    return this.loadVideos().find((v) => v.id === id)
  }

  createVideo(input: CreateVideoInput): VideoSaveResult<VideoProject> {
    const videos = this.loadVideos()
    const video = toVideoProject(input)
    const updated = [video, ...videos]
    const result = this.saveVideos(updated)
    return { data: video, videos: updated, result }
  }

  updateVideo(id: string, patch: Partial<VideoProject>): VideoSaveResult<void> {
    const videos = this.loadVideos().map((v) =>
      v.id === id ? { ...v, ...patch, id: v.id, updatedAt: new Date().toISOString() } : v,
    )
    const result = this.saveVideos(videos)
    return { videos, result }
  }

  deleteVideo(id: string): VideoSaveResult<void> {
    const videos = this.loadVideos().filter((v) => v.id !== id)
    const result = this.saveVideos(videos)
    return { videos, result }
  }

  clearAll(): VideoStorageResult {
    try {
      localStorage.removeItem(STORAGE_KEYS.VIDEO)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Unknown storage error' }
    }
  }
}
