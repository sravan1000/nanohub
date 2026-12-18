import type { CreateVideoInput, VideoProject } from '../entities/VideoProject'

// CRUD verbs mirror ISummaryRecordingRepository so every app's collection
// reads the same way: load (list) / get (single) / create / update /
// delete / clearAll, writes reporting { ok, error } upward.
export interface VideoStorageResult {
  ok: boolean
  error?: string
}

export interface VideoSaveResult<T> {
  data?: T
  videos: VideoProject[]
  result: VideoStorageResult
}

export interface IVideoRepository {
  loadVideos(): VideoProject[]
  saveVideos(videos: VideoProject[]): VideoStorageResult
  getVideo(id: string): VideoProject | undefined
  createVideo(input: CreateVideoInput): VideoSaveResult<VideoProject>
  updateVideo(id: string, patch: Partial<VideoProject>): VideoSaveResult<void>
  deleteVideo(id: string): VideoSaveResult<void>
  clearAll(): VideoStorageResult
}
