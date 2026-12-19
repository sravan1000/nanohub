import { useCallback, useEffect, useState } from 'react'

export type MicPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported'

/**
 * Tracks browser microphone permission status and lets users trigger the
 * native permission prompt cleanly from a button click (releasing the test
 * audio track immediately afterwards).
 */
export function useMicPermission() {
  const [permission, setPermission] = useState<MicPermissionState>(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return 'unsupported'
    return 'prompt'
  })

  const refresh = useCallback(async (): Promise<MicPermissionState> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unsupported')
      return 'unsupported'
    }
    try {
      if (navigator.permissions?.query) {
        const res = await navigator.permissions.query({ name: 'microphone' as PermissionName })
        const next: MicPermissionState = res.state === 'granted' ? 'granted' : res.state === 'denied' ? 'denied' : 'prompt'
        setPermission(next)
        return next
      }
    } catch {
      // Safari / older Firefox don't expose microphone in Permissions API.
    }
    return 'prompt'
  }, [])

  useEffect(() => {
    void refresh()
    let permStatus: PermissionStatus | null = null
    let active = true
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions.query({ name: 'microphone' as PermissionName })
        .then((status) => {
          if (!active) return
          permStatus = status
          status.onchange = () => {
            const next: MicPermissionState = status.state === 'granted' ? 'granted' : status.state === 'denied' ? 'denied' : 'prompt'
            setPermission(next)
          }
        })
        .catch(() => { /* ignore */ })
    }
    return () => {
      active = false
      if (permStatus) permStatus.onchange = null
    }
  }, [refresh])

  const requestMicrophone = useCallback(async (): Promise<MicPermissionState> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unsupported')
      return 'unsupported'
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      for (const track of stream.getTracks()) track.stop()
      setPermission('granted')
      return 'granted'
    } catch (err: unknown) {
      const name = err instanceof Error ? err.name : ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setPermission('denied')
        return 'denied'
      }
      setPermission('prompt')
      return 'prompt'
    }
  }, [])

  return { permission, requestMicrophone, refresh }
}
