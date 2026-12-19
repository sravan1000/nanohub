import { useEffect } from 'react'

export interface MediaSessionOptions {
  active: boolean
  paused: boolean
  title: string
  subtitle: string
  onPause?: () => void
  onResume?: () => void
  onStop?: () => void
}

interface MediaSessionLike {
  metadata: MediaMetadata | null
  playbackState?: 'none' | 'paused' | 'playing'
  setActionHandler?: (action: string, handler: (() => void) | null) => void
}

/**
 * Publishes live recording state to the OS / mobile lock-screen media controls
 * when available, making background pauses/stops effortless on phones.
 */
export function useMediaSession({ active, paused, title, subtitle, onPause, onResume, onStop }: MediaSessionOptions): void {
  useEffect(() => {
    if (typeof navigator === 'undefined') return
    const ms = (navigator as Navigator & { mediaSession?: MediaSessionLike }).mediaSession
    if (!ms) return

    if (!active) {
      try {
        ms.metadata = null
        ms.playbackState = 'none'
        ms.setActionHandler?.('play', null)
        ms.setActionHandler?.('pause', null)
        ms.setActionHandler?.('stop', null)
      } catch { /* unsupported action */ }
      return
    }

    try {
      const Meta = (window as unknown as { MediaMetadata?: new (init: Record<string, string>) => MediaMetadata }).MediaMetadata
      if (Meta) {
        ms.metadata = new Meta({
          title,
          artist: 'nano hub',
          album: subtitle,
        })
      }
      ms.playbackState = paused ? 'paused' : 'playing'
      ms.setActionHandler?.('play', onResume ? () => onResume() : null)
      ms.setActionHandler?.('pause', onPause ? () => onPause() : null)
      ms.setActionHandler?.('stop', onStop ? () => onStop() : null)
    } catch { /* unsupported action */ }

    return () => {
      try {
        ms.metadata = null
        ms.playbackState = 'none'
        ms.setActionHandler?.('play', null)
        ms.setActionHandler?.('pause', null)
        ms.setActionHandler?.('stop', null)
      } catch { /* noop */ }
    }
  }, [active, paused, title, subtitle, onPause, onResume, onStop])
}
