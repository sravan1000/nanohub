import { useEffect, useRef } from 'react'

interface WakeLockSentinelLike {
  released?: boolean
  release: () => Promise<void>
  addEventListener?: (event: string, handler: () => void) => void
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>
  }
}

/**
 * Keeps the screen awake while actively recording or auto-listening so mobile
 * browsers don't suspend the mic mid-conversation. Releases automatically on
 * pause, stop, or unmount, and re-acquires when the tab returns to foreground.
 */
export function useWakeLock(active: boolean): boolean {
  const sentinelRef = useRef<WakeLockSentinelLike | null>(null)
  const supported = typeof navigator !== 'undefined' && Boolean((navigator as NavigatorWithWakeLock).wakeLock)

  useEffect(() => {
    if (!active || !supported) {
      const s = sentinelRef.current
      sentinelRef.current = null
      if (s && !s.released) {
        s.release().catch(() => { /* already released */ })
      }
      return
    }

    let cancelled = false

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible') return
      try {
        const current = sentinelRef.current
        if (current && !current.released) return
        const wl = (navigator as NavigatorWithWakeLock).wakeLock
        if (!wl) return
        const sentinel = await wl.request('screen')
        if (cancelled) {
          sentinel.release().catch(() => { /* noop */ })
          return
        }
        sentinel.addEventListener?.('release', () => {
          if (sentinelRef.current === sentinel) sentinelRef.current = null
        })
        sentinelRef.current = sentinel
      } catch {
        // Low battery or browser policy rejected wake lock — non-fatal.
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void acquire()
    }

    void acquire()
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      const s = sentinelRef.current
      sentinelRef.current = null
      if (s && !s.released) {
        s.release().catch(() => { /* noop */ })
      }
    }
  }, [active, supported])

  return active && supported
}
