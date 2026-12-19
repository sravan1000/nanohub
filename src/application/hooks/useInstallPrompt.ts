import { useCallback, useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type InstallPlatformHint = 'ios-safari' | 'desktop-browser' | 'installed' | 'ready'

export interface InstallPromptState {
  /** True when the browser exposed a native one-click install prompt. */
  canInstall: boolean
  /** True when already running as an installed standalone/WCO app. */
  isInstalled: boolean
  /** Platform-appropriate guidance when native prompt is unavailable. */
  hint: InstallPlatformHint
  /** Triggers the native install dialog (no-op if unavailable). */
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
}

function detectInstalled(): boolean {
  if (typeof window === 'undefined') return false
  try {
    if (window.matchMedia('(display-mode: standalone)').matches) return true
    if (window.matchMedia('(display-mode: window-controls-overlay)').matches) return true
    if ((window.navigator as Navigator & { standalone?: boolean }).standalone === true) return true
  } catch { /* ignore */ }
  return false
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

/**
 * Captures the browser's `beforeinstallprompt` event so users can install
 * nano hub as a desktop or phone app from Settings or the navigation menu.
 */
export function useInstallPrompt(): InstallPromptState {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState<boolean>(detectInstalled)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setDeferred(null)
      setIsInstalled(true)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    let mql: MediaQueryList | null = null
    const onModeChange = () => setIsInstalled(detectInstalled())
    try {
      mql = window.matchMedia('(display-mode: standalone)')
      mql.addEventListener('change', onModeChange)
    } catch { /* ignore */ }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
      mql?.removeEventListener('change', onModeChange)
    }
  }, [])

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferred) return 'unavailable'
    try {
      await deferred.prompt()
      const choice = await deferred.userChoice
      setDeferred(null)
      if (choice.outcome === 'accepted') setIsInstalled(true)
      return choice.outcome
    } catch {
      setDeferred(null)
      return 'unavailable'
    }
  }, [deferred])

  const canInstall = !isInstalled && deferred !== null
  const hint: InstallPlatformHint = isInstalled
    ? 'installed'
    : canInstall
      ? 'ready'
      : detectIos()
        ? 'ios-safari'
        : 'desktop-browser'

  return { canInstall, isInstalled, hint, promptInstall }
}
