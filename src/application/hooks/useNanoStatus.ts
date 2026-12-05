import { useCallback, useEffect, useState } from 'react'
import type { NanoStatus } from '../../domain/entities/NanoTypes'
import { getContainer } from '../container'

export function useNanoStatus() {
  const [status, setStatus] = useState<NanoStatus>({ state: 'checking', message: 'Checking Nano...' })
  const [downloading, setDownloading] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)

  const refresh = useCallback(async () => {
    const { nanoService } = getContainer()
    const s = await nanoService.checkStatus()
    setStatus(s)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const activate = useCallback(async () => {
    setDownloading(true)
    try {
      const { nanoService } = getContainer()
      const session = await nanoService.createSession()
      setStatus({ state: 'available', message: 'Nano session created - you are ready!', api: 'LanguageModel' })
      setSessionReady(true)
      if (session.destroy) setTimeout(() => { try { session.destroy?.() } catch { /* noop */ } }, 2000)
    } catch (e: unknown) {
      setStatus({ state: 'error', message: `Download failed: ${e instanceof Error ? e.message : String(e)}` })
    } finally {
      setDownloading(false)
    }
  }, [])

  return { status, setStatus, downloading, sessionReady, refresh, activate }
}
