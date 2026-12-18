import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@mui/material'
import { Pause, Play } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { totalDurationSec, type VideoProject } from '../../domain/entities/VideoProject'

/**
 * The playable stage: the saved scenes performed on screen at the
 * project's own size (16:9, 9:16, 1:1…), with a playhead, per-scene
 * progress segments, and the caption strip when captions are on. This
 * is the same composition the renderer records to a file — what plays
 * here is what downloads.
 */
export default function VideoStage({ project }: { project: VideoProject }) {
  const reduced = useReducedMotion()
  const scenes = project.scenes
  const total = useMemo(() => totalDurationSec(scenes), [scenes])
  const [playing, setPlaying] = useState(false)
  const [tSec, setTSec] = useState(0)
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef<number | null>(null)

  useEffect(() => {
    setTSec(0)
    setPlaying(false)
  }, [project.id])

  useEffect(() => {
    if (!playing) return
    const step = (now: number) => {
      if (lastRef.current === null) lastRef.current = now
      const delta = (now - lastRef.current) / 1000
      lastRef.current = now
      setTSec((prev) => {
        const next = prev + delta
        if (next >= total) {
          setPlaying(false)
          return total
        }
        return next
      })
      rafRef.current = requestAnimationFrame(step)
    }
    rafRef.current = requestAnimationFrame(step)
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      lastRef.current = null
    }
  }, [playing, total])

  const portrait = project.height > project.width
  let start = 0
  let activeIndex = scenes.length - 1
  let activeStart = 0
  for (let i = 0; i < scenes.length; i++) {
    const scene = scenes[i]!
    if (tSec < start + scene.durationSec || i === scenes.length - 1) {
      activeIndex = i
      activeStart = start
      break
    }
    start += scene.durationSec
  }
  const active = scenes[activeIndex]
  const localT = active ? Math.max(0, Math.min(active.durationSec, tSec - activeStart)) : 0

  const togglePlay = () => {
    if (!playing && tSec >= total) setTSec(0)
    setPlaying((p) => !p)
  }

  const formatTime = (sec: number) => {
    const whole = Math.floor(sec)
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
  }

  if (!active) {
    return (
      <div className={`video-stage video-stage-${project.style}`} style={{ aspectRatio: `${project.width} / ${project.height}` }} role="region" aria-label={`${project.title} preview`}>
        <div className="video-stage-empty">
          your story is being turned into scenes…
        </div>
      </div>
    )
  }

  // Paused at the very start/end the resting frame reads at full
  // strength; crossfades only soften the in-between moments of play.
  const fade = reduced || tSec <= 0 || tSec >= total
    ? 1
    : Math.min(1, localT / 0.35, Math.max(0.25, (active.durationSec - localT) / 0.35))

  return (
    <div className={portrait ? 'video-stage-shell-portrait' : undefined}>
      <div
        className={`video-stage video-stage-${project.style}`}
        style={{ aspectRatio: `${project.width} / ${project.height}` }}
        role="region"
        aria-label={`${project.title} preview — ${project.width} by ${project.height}`}
      >
        <motion.div
          key={active.id}
          className={`video-scene${active.kind === 'outro' ? ' is-outro' : ''}`}
          initial={reduced ? false : { opacity: 0.4, y: 6 }}
          animate={{ opacity: fade, y: 0 }}
          transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <p className="video-kicker">{active.sourceTitle || 'from your notebook'}</p>
          <h3 className="video-scene-title">{active.title}</h3>
          {active.body && <p className="video-scene-body">{active.body}</p>}
          {active.bullets.length > 0 && (
            <ul className="video-scene-bullets">
              {active.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          )}
        </motion.div>
        {project.captions && <div className="video-caption" aria-hidden="true">{active.title}</div>}
        <div className="video-segments" aria-hidden="true">
          {scenes.map((scene, i) => {
            const fill =
              i < activeIndex ? 100 : i === activeIndex ? (scene.durationSec ? (localT / scene.durationSec) * 100 : 0) : 0
            return (
              <span key={scene.id} className="video-segment">
                <span className="video-segment-fill" style={{ width: `${fill}%` }} />
              </span>
            )
          })}
        </div>
      </div>
      <div className="video-stage-controls">
        <Button
          type="button"
          variant="outlined"
          size="small"
          className="bo-chip"
          onClick={togglePlay}
          aria-label={playing ? `Pause ${project.title}` : `Play ${project.title}`}
          startIcon={playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        >
          {playing ? 'pause' : tSec >= total && total > 0 ? 'play again' : 'play'}
        </Button>
        <span className="tiny muted" aria-live="polite">
          {formatTime(tSec)} / {formatTime(total)} · scene {activeIndex + 1} of {scenes.length}
        </span>
      </div>
    </div>
  )
}
