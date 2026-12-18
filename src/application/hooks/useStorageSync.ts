import { useEffect, useRef } from 'react'

/**
 * CRIT-058 — shared cross-tab storage sync hook: listens to `window`
 * `storage` events (which fire in other open tabs on localStorage writes)
 * and invokes the latest `onSync` callback without requiring storage keys
 * outside the adapters.
 */
export function useStorageSync(onSync: () => void, enabled = true): void {
  const onSyncRef = useRef(onSync)
  useEffect(() => {
    onSyncRef.current = onSync
  })

  useEffect(() => {
    if (!enabled) return
    const handleStorage = () => {
      onSyncRef.current()
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [enabled])
}
