import { useCallback, useEffect, useRef, useState } from 'react'
import { getContainer } from '../container'
import { useStorageSync } from './useStorageSync'
import { userFacingError } from '../../domain/entities/fallbackReason'
import { downloadFormatOf, type CreateVideoInput, type VideoDownloadFormat, type VideoProject } from '../../domain/entities/VideoProject'
import type { VideoProgressEvent } from '../../domain/services/VideoService'

// Module-held (not hook state) so StrictMode's double mount and app
// remounts can never run the same background job twice in this tab.
const runningJobs = new Set<string>()

export interface UseVideosOptions {
  onProgress?: (event: VideoProgressEvent) => void
}

export function useVideos(options?: UseVideosOptions) {
  const onProgressRef = useRef(options?.onProgress)
  useEffect(() => {
    onProgressRef.current = options?.onProgress
  })
  const [videos, setVideos] = useState<VideoProject[]>(() => {
    try { return getContainer().videoService.loadVideos() } catch { return [] }
  })
  const [saveError, setSaveError] = useState('')
  const [generatingIds, setGeneratingIds] = useState<ReadonlySet<string>>(new Set())
  // Rendered file bytes live only for this tab (scenes + config are the
  // durable record), cached per download format. `blobVersion` bumps
  // when a file lands so the detail view stays in sync without reload.
  const downloadsRef = useRef(new Map<string, { url: string; fileName: string }>())
  const [blobVersion, setBlobVersion] = useState(0)

  const reload = useCallback(() => {
    try { setVideos(getContainer().videoService.loadVideos()) } catch { /* keep current list */ }
  }, [])

  // CRIT-058 — another tab's writes refresh this list without reload.
  useStorageSync(reload)

  const startJob = useCallback((project: VideoProject) => {
    if (runningJobs.has(project.id)) return
    runningJobs.add(project.id)
    setGeneratingIds((prev) => new Set(prev).add(project.id))
    void (async () => {
      try {
        const { videoService, journalService } = getContainer()
        const notes = journalService.loadEntries()
        const result = await videoService.generateVideo(project.id, notes, {
          onProgress: (event) => {
            reload()
            onProgressRef.current?.(event)
          },
        })
        if (result.blob) {
          const url = URL.createObjectURL(result.blob)
          const info = downloadFormatOf(result.blob.type.includes('mp4') ? 'mp4' : 'webm')
          const slug = (result.project?.title || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'video'
          downloadsRef.current.set(`${project.id}:webm`, { url, fileName: `${slug}.${info.ext}` })
          setBlobVersion((v) => v + 1)
        }
        if (!result.ok && result.error) setSaveError(result.error)
      } catch (e: unknown) {
        setSaveError(userFacingError(e instanceof Error ? e.message : 'Something went wrong while making your video'))
      } finally {
        runningJobs.delete(project.id)
        setGeneratingIds((prev) => {
          const next = new Set(prev)
          next.delete(project.id)
          return next
        })
        reload()
      }
    })()
  }, [reload])

  // Resume anything left processing (tab closed mid-render, reload):
  // the persisted stage/progress is the truth, the worker just re-runs.
  const resumedRef = useRef(false)
  useEffect(() => {
    if (resumedRef.current) return
    resumedRef.current = true
    for (const video of videos) {
      if (video.status === 'processing') startJob(video)
    }
    // mount-only resume; startJob/reload are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Render-stage progress persists silently each tick (no event), so
  // poll the saved rows while a job runs in this tab for a live bar.
  useEffect(() => {
    if (generatingIds.size === 0) return
    const timer = setInterval(reload, 1200)
    return () => clearInterval(timer)
  }, [generatingIds, reload])

  /** Wizard finish: save first (processing), then start the background
   *  job. Returns the saved project so the UI can open it at once. */
  const createAndGenerate = useCallback((input: CreateVideoInput): VideoProject | null => {
    try {
      const { videoService } = getContainer()
      const res = videoService.createVideo(input)
      setVideos(res.videos)
      if (!res.ok) {
        setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t save your video')
        return null
      }
      setSaveError('')
      startJob(res.video)
      return res.video
    } catch (e: unknown) {
      setSaveError(userFacingError(e instanceof Error ? e.message : 'Couldn’t save your video'))
      return null
    }
  }, [startJob])

  const renameVideo = useCallback((id: string, title: string): boolean => {
    try {
      const res = getContainer().videoService.updateVideo(id, { title: title.trim() })
      setVideos(res.videos)
      if (!res.ok) {
        setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t save the new title')
        return false
      }
      setSaveError('')
      return true
    } catch (e: unknown) {
      setSaveError(userFacingError(e instanceof Error ? e.message : 'Couldn’t save the new title'))
      return false
    }
  }, [])

  const deleteVideo = useCallback((id: string): VideoProject | null => {
    try {
      const { videoService } = getContainer()
      const snapshot = videoService.getVideo(id) ?? null
      const res = videoService.deleteVideo(id)
      setVideos(res.videos)
      for (const [key, entry] of [...downloadsRef.current]) {
        if (key.startsWith(`${id}:`)) {
          URL.revokeObjectURL(entry.url)
          downloadsRef.current.delete(key)
        }
      }
      if (!res.ok) setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t delete the video')
      return res.ok ? snapshot : null
    } catch {
      return null
    }
  }, [])

  const restoreVideo = useCallback((snapshot: VideoProject): boolean => {
    try {
      const res = getContainer().videoService.restoreVideos([snapshot])
      setVideos(res.videos)
      return res.ok
    } catch {
      return false
    }
  }, [])

  const clearAllVideos = useCallback((): VideoProject[] => {
    try {
      const { videoService } = getContainer()
      const snapshot = videoService.loadVideos()
      const res = videoService.clearAllVideos()
      setVideos(res.videos)
      for (const entry of downloadsRef.current.values()) URL.revokeObjectURL(entry.url)
      downloadsRef.current.clear()
      if (!res.ok) setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t clear your videos')
      return res.ok ? snapshot : []
    } catch {
      return []
    }
  }, [])

  const undoClearAll = useCallback((snapshot: VideoProject[]): boolean => {
    try {
      const res = getContainer().videoService.restoreVideos(snapshot)
      setVideos(res.videos)
      return res.ok
    } catch {
      return false
    }
  }, [])

  const regenerate = useCallback((id: string) => {
    const current = videos.find((v) => v.id === id)
    if (current) startJob(current)
  }, [videos, startJob])

  const getDownload = useCallback((id: string, format: VideoDownloadFormat) => downloadsRef.current.get(`${id}:${format}`) ?? null, [])

  /** Render (or fetch the cached) downloadable file for a ready video
   *  in the chosen container. */
  const ensureDownload = useCallback(async (id: string, format: VideoDownloadFormat): Promise<{ url: string; fileName: string } | null> => {
    const key = `${id}:${format}`
    const cached = downloadsRef.current.get(key)
    if (cached) return cached
    try {
      const { blob, fileName } = await getContainer().videoService.renderVideoFile(id, format)
      if (!blob) return null
      const entry = { url: URL.createObjectURL(blob), fileName }
      downloadsRef.current.set(key, entry)
      setBlobVersion((v) => v + 1)
      return entry
    } catch {
      return null
    }
  }, [])

  return {
    videos,
    saveError,
    setSaveError,
    generatingIds,
    blobVersion,
    startJob,
    createAndGenerate,
    renameVideo,
    deleteVideo,
    restoreVideo,
    clearAllVideos,
    undoClearAll,
    regenerate,
    getDownload,
    ensureDownload,
  }
}
