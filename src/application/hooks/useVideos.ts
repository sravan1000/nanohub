import { useCallback, useEffect, useRef, useState } from 'react'
import { getContainer } from '../container'
import { useStorageSync } from './useStorageSync'
import { userFacingError } from '../../domain/entities/fallbackReason'
import {
  kanbanStageOf,
  type CreateVideoInput,
  type KanbanStage,
  type VideoDownloadFormat,
  type VideoProject,
} from '../../domain/entities/VideoProject'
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
  const [workingIds, setWorkingIds] = useState<ReadonlySet<string>>(new Set())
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

  const trackStart = useCallback((id: string) => {
    setWorkingIds((prev) => new Set(prev).add(id))
  }, [])
  const trackEnd = useCallback((id: string) => {
    setWorkingIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  /** Scripting worker: write (or rewrite, with a thought) the script,
   *  landing the card in approval. */
  const startScriptJob = useCallback((project: VideoProject, thought?: string) => {
    if (runningJobs.has(project.id)) return
    runningJobs.add(project.id)
    trackStart(project.id)
    void (async () => {
      try {
        const { videoService, journalService } = getContainer()
        const notes = journalService.loadEntries()
        const result = await videoService.runScripting(project.id, notes, {
          thought,
          onProgress: (event) => {
            reload()
            onProgressRef.current?.(event)
          },
        })
        if (!result.ok && result.error) setSaveError(result.error)
      } catch (e: unknown) {
        setSaveError(userFacingError(e instanceof Error ? e.message : 'Something went wrong while writing your script'))
      } finally {
        runningJobs.delete(project.id)
        trackEnd(project.id)
        reload()
      }
    })()
  }, [reload, trackStart, trackEnd])

  /** Generation worker: render the accepted script into its artifact. */
  const startGenerationJob = useCallback((project: VideoProject) => {
    if (runningJobs.has(project.id)) return
    runningJobs.add(project.id)
    trackStart(project.id)
    void (async () => {
      try {
        const { videoService, journalService } = getContainer()
        const notes = journalService.loadEntries()
        const result = await videoService.generateExport(project.id, notes, {
          onProgress: (event) => {
            reload()
            onProgressRef.current?.(event)
          },
        })
        if (result.blob && result.project) {
          const url = URL.createObjectURL(result.blob)
          const key = result.fileName?.endsWith('.pptx')
            ? `${project.id}:pptx`
            : result.fileName?.endsWith('.md')
              ? `${project.id}:episode`
              : `${project.id}:${result.blob.type.includes('mp4') ? 'mp4' : 'webm'}`
          downloadsRef.current.set(key, { url, fileName: result.fileName ?? 'export' })
          setBlobVersion((v) => v + 1)
        }
        if (!result.ok && result.error) setSaveError(result.error)
      } catch (e: unknown) {
        setSaveError(userFacingError(e instanceof Error ? e.message : 'Something went wrong while making your export'))
      } finally {
        runningJobs.delete(project.id)
        trackEnd(project.id)
        reload()
      }
    })()
  }, [reload, trackStart, trackEnd])

  // Resume whatever a closed tab left working: scripting jobs rewrite,
  // generation jobs re-render from the accepted script. Cards parked in
  // approval (or failed) stay put for the user.
  const resumedRef = useRef(false)
  useEffect(() => {
    if (resumedRef.current) return
    resumedRef.current = true
    for (const video of videos) {
      if (video.status !== 'processing') continue
      if (kanbanStageOf(video) === 'generation') startGenerationJob(video)
      else startScriptJob(video)
    }
    // mount-only resume; starters are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Render-stage progress persists silently each tick (no event), so
  // poll the saved cards while a job runs in this tab for a live bar.
  useEffect(() => {
    if (workingIds.size === 0) return
    const timer = setInterval(reload, 1200)
    return () => clearInterval(timer)
  }, [workingIds, reload])

  /** Export-notes wizard finish: save the card in scripting first, then
   *  start the scripting worker. Returns the saved card so the UI can
   *  open it (or find it on the board) at once. */
  const createExport = useCallback((input: CreateVideoInput): VideoProject | null => {
    try {
      const { videoService } = getContainer()
      const res = videoService.createVideo(input)
      setVideos(res.videos)
      if (!res.ok) {
        setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t save your export')
        return null
      }
      setSaveError('')
      startScriptJob(res.video)
      return res.video
    } catch (e: unknown) {
      setSaveError(userFacingError(e instanceof Error ? e.message : 'Couldn’t save your export'))
      return null
    }
  }, [startScriptJob])

  /** Approval → generation: accept the script and start making the file. */
  const acceptAndGenerate = useCallback((id: string): boolean => {
    const res = getContainer().videoService.moveExport(id, 'generation')
    setVideos(res.videos)
    if (!res.ok || !res.project) {
      setSaveError(res.error ?? 'Couldn’t start generation')
      return false
    }
    setSaveError('')
    startGenerationJob(res.project)
    return true
  }, [startGenerationJob])

  /** Approval thoughts: append the thought and rewrite the script. */
  const reviseWithThoughts = useCallback((id: string, thought: string): boolean => {
    const project = getContainer().videoService.getVideo(id)
    if (!project) return false
    setSaveError('')
    startScriptJob(project, thought)
    return true
  }, [startScriptJob])

  /** Any other kanban move (drag or buttons). Moving into generation
   *  starts the worker; other moves just re-column the card. */
  const moveCard = useCallback((id: string, target: KanbanStage): { ok: boolean; error?: string } => {
    try {
      const res = getContainer().videoService.moveExport(id, target)
      setVideos(res.videos)
      if (!res.ok) return { ok: false, error: res.error ?? 'That move isn’t allowed yet' }
      setSaveError('')
      if (target === 'generation' && res.project) startGenerationJob(res.project)
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: userFacingError(e instanceof Error ? e.message : 'Couldn’t move that card') }
    }
  }, [startGenerationJob])

  /** Retry whatever phase the card failed in. */
  const retryCard = useCallback((id: string) => {
    const current = getContainer().videoService.getVideo(id)
    if (!current) return
    if (kanbanStageOf(current) === 'generation') startGenerationJob(current)
    else startScriptJob(current)
  }, [startGenerationJob, startScriptJob])

  /** Start over: back to scripting with a fresh script write. */
  const makeAgain = useCallback((id: string) => {
    const res = getContainer().videoService.moveExport(id, 'scripting')
    setVideos(res.videos)
    const project = res.project ?? getContainer().videoService.getVideo(id)
    if (project) startScriptJob(project)
  }, [startScriptJob])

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
      if (!res.ok) setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t delete the export')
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
      if (!res.ok) setSaveError(res.error ? userFacingError(res.error) : 'Couldn’t clear your exports')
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

  const getDownload = useCallback((id: string, format: string) => downloadsRef.current.get(`${id}:${format}`) ?? null, [])

  /** Render (or fetch the cached) downloadable file for a ready export:
   *  a video container, or the rebuilt .pptx deck. */
  const ensureDownload = useCallback(async (id: string, format: VideoDownloadFormat | 'pptx'): Promise<{ url: string; fileName: string } | null> => {
    const key = `${id}:${format}`
    const cached = downloadsRef.current.get(key)
    if (cached) return cached
    try {
      const { blob, fileName } = await getContainer().videoService.renderExportFile(id, format)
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
    workingIds,
    generatingIds: workingIds,
    blobVersion,
    createExport,
    createAndGenerate: createExport,
    startScriptJob,
    startGenerationJob,
    acceptAndGenerate,
    reviseWithThoughts,
    moveCard,
    retryCard,
    makeAgain,
    renameVideo,
    deleteVideo,
    restoreVideo,
    clearAllVideos,
    undoClearAll,
    getDownload,
    ensureDownload,
  }
}
