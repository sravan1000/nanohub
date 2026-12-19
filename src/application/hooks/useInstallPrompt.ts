import { useCallback, useEffect, useRef, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export type InstallPlatformHint = 'ios-safari' | 'desktop-browser' | 'installed' | 'ready'
export type PersistentStorageState = 'unknown' | 'granted' | 'default' | 'unsupported'
export type NotificationPermState = 'default' | 'granted' | 'denied' | 'unsupported'

export interface InstallPromptState {
  /** True when the browser exposed a native one-click install prompt. */
  canInstall: boolean
  /** True when already running as an installed standalone/WCO app. */
  isInstalled: boolean
  /** Platform-appropriate guidance when native prompt is unavailable. */
  hint: InstallPlatformHint
  /** Live browser online/offline status. */
  isOnline: boolean
  /** True when a new service worker version is waiting to activate. */
  updateAvailable: boolean
  /** True when the browser has an active service worker controlling this page. */
  offlineReady: boolean
  /** Persistent storage state so notes & local models aren't evicted by OS cleanup. */
  persistentStorage: PersistentStorageState
  /** Browser Notification permission (used for background meeting-detected alerts). */
  notificationPermission: NotificationPermState
  /** Triggers the native install dialog (no-op if unavailable). */
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>
  /** Activates the waiting service worker and reloads once active. */
  applyUpdate: () => void
  /** Checks for a newer service worker version in the background. */
  checkForUpdates: () => Promise<boolean>
  /** Requests persistent browser storage for notes and downloaded models. */
  requestPersistentStorage: () => Promise<boolean>
  /** Requests Notification permission for background meeting alerts. */
  requestNotifications: () => Promise<NotificationPermState>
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

function detectNotificationPerm(): NotificationPermState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported'
  return Notification.permission
}

function detectOnline(): boolean {
  if (typeof navigator === 'undefined') return true
  return navigator.onLine !== false
}

/**
 * Captures `beforeinstallprompt`, tracks service-worker update readiness,
 * offline status, persistent storage, and notification permission so the
 * installed web app behaves cleanly in desktop and mobile backgrounds.
 */
export function useInstallPrompt(): InstallPromptState {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = useState<boolean>(detectInstalled)
  const [isOnline, setIsOnline] = useState<boolean>(detectOnline)
  const [updateAvailable, setUpdateAvailable] = useState<boolean>(false)
  const [offlineReady, setOfflineReady] = useState<boolean>(false)
  const [persistentStorage, setPersistentStorage] = useState<PersistentStorageState>('unknown')
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermState>(detectNotificationPerm)
  const waitingWorkerRef = useRef<ServiceWorker | null>(null)
  const reloadingRef = useRef(false)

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
    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    let mql: MediaQueryList | null = null
    const onModeChange = () => setIsInstalled(detectInstalled())
    try {
      mql = window.matchMedia('(display-mode: standalone)')
      mql.addEventListener('change', onModeChange)
    } catch { /* ignore */ }

    // Check existing persistent storage state.
    if (typeof navigator !== 'undefined' && navigator.storage?.persisted) {
      navigator.storage.persisted()
        .then((persisted) => setPersistentStorage(persisted ? 'granted' : 'default'))
        .catch(() => setPersistentStorage('unsupported'))
    } else {
      setPersistentStorage('unsupported')
    }

    // Service worker update lifecycle tracking.
    let cleanupSw = () => {}
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const sw = navigator.serviceWorker
      if (sw.controller) setOfflineReady(true)

      const watchRegistration = (reg: ServiceWorkerRegistration) => {
        if (reg.waiting && sw.controller) {
          waitingWorkerRef.current = reg.waiting
          setUpdateAvailable(true)
        }
        reg.addEventListener('updatefound', () => {
          const installing = reg.installing
          if (!installing) return
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed') {
              if (sw.controller) {
                waitingWorkerRef.current = installing
                setUpdateAvailable(true)
              } else {
                setOfflineReady(true)
              }
            }
          })
        })
      }

      const onControllerChange = () => {
        setOfflineReady(true)
        if (reloadingRef.current) {
          window.location.reload()
        }
      }

      const onVisibilityCheck = () => {
        if (document.visibilityState === 'visible') {
          sw.getRegistration?.().then((reg) => reg?.update?.()).catch(() => { /* best-effort */ })
        }
      }

      sw.getRegistration?.().then((reg) => {
        if (reg) watchRegistration(reg)
      }).catch(() => { /* best-effort */ })

      sw.addEventListener?.('controllerchange', onControllerChange)
      document.addEventListener('visibilitychange', onVisibilityCheck)

      cleanupSw = () => {
        sw.removeEventListener?.('controllerchange', onControllerChange)
        document.removeEventListener('visibilitychange', onVisibilityCheck)
      }
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
      mql?.removeEventListener('change', onModeChange)
      cleanupSw()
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

  const applyUpdate = useCallback(() => {
    const waiting = waitingWorkerRef.current
    if (waiting) {
      reloadingRef.current = true
      waiting.postMessage({ type: 'SKIP_WAITING' })
    } else if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }, [])

  const checkForUpdates = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false
    try {
      const reg = await navigator.serviceWorker.getRegistration?.()
      if (!reg) return false
      await reg.update()
      if (reg.waiting) {
        waitingWorkerRef.current = reg.waiting
        setUpdateAvailable(true)
        return true
      }
      return false
    } catch {
      return false
    }
  }, [])

  const requestPersistentStorage = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      setPersistentStorage('unsupported')
      return false
    }
    try {
      const granted = await navigator.storage.persist()
      setPersistentStorage(granted ? 'granted' : 'default')
      return granted
    } catch {
      return false
    }
  }, [])

  const requestNotifications = useCallback(async (): Promise<NotificationPermState> => {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
      setNotificationPermission('unsupported')
      return 'unsupported'
    }
    try {
      const perm = await Notification.requestPermission()
      setNotificationPermission(perm)
      return perm
    } catch {
      return detectNotificationPerm()
    }
  }, [])

  const canInstall = !isInstalled && deferred !== null
  const hint: InstallPlatformHint = isInstalled
    ? 'installed'
    : canInstall
      ? 'ready'
      : detectIos()
        ? 'ios-safari'
        : 'desktop-browser'

  return {
    canInstall,
    isInstalled,
    hint,
    isOnline,
    updateAvailable,
    offlineReady,
    persistentStorage,
    notificationPermission,
    promptInstall,
    applyUpdate,
    checkForUpdates,
    requestPersistentStorage,
    requestNotifications,
  }
}
