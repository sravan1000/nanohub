import { createContext, useCallback, useContext, useReducer, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Alert, Button } from '@mui/material'
import {
  TOAST_DURATIONS,
  toastsReducer,
  type ToastAction,
  type ToastItem,
  type ToastKind,
} from './toastStore'

export { crudToastText, truncateSubject } from './toastStore'
export type { ToastKind } from './toastStore'

export interface NotifyOptions {
  actionLabel?: string
  onAction?: () => void
  durationMs?: number
}

type Notify = (kind: ToastKind, message: string, opts?: NotifyOptions) => void

const ToastContext = createContext<{ notify: Notify }>({ notify: () => {} })

/** Safe outside a provider (component tests): notifications become no-ops. */
export function useToast(): { notify: Notify } {
  return useContext(ToastContext)
}

const KIND_SEVERITY: Record<ToastKind, 'success' | 'info' | 'warning' | 'error'> = {
  created: 'success',
  updated: 'info',
  deleted: 'warning',
  restored: 'success',
  error: 'error',
  info: 'info',
}

interface ToastRecord extends ToastItem {
  onAction?: () => void
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(
    (state: ToastRecord[], action: ToastAction) => toastsReducer(state, action) as ToastRecord[],
    [] as ToastRecord[],
  )
  const idRef = useRef(0)
  const timersRef = useRef(new Map<number, ReturnType<typeof setTimeout>>())
  const reduced = useReducedMotion()

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    dispatch({ type: 'dismiss', id })
  }, [])

  const notify: Notify = useCallback(
    (kind, message, opts) => {
      const id = ++idRef.current
      const durationMs = opts?.durationMs ?? TOAST_DURATIONS[kind]
      const record: ToastRecord = { id, kind, message, actionLabel: opts?.actionLabel, durationMs, onAction: opts?.onAction }
      dispatch({ type: 'push', toast: record })
      const timer = setTimeout(() => dismiss(id), durationMs)
      timersRef.current.set(id, timer)
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="toast-stack" aria-label="Notifications">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={reduced ? { opacity: 1 } : { opacity: 1, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 1 } : { opacity: 1, y: 8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              layout={reduced ? undefined : 'position'}
            >
              <Alert
                className={`toast toast-${toast.kind}`}
                severity={KIND_SEVERITY[toast.kind]}
                variant="standard"
                onClose={() => dismiss(toast.id)}
                closeText="Dismiss notification"
                action={toast.actionLabel && toast.onAction ? (
                  <Button
                    type="button"
                    color="inherit"
                    size="small"
                    onClick={() => {
                      toast.onAction?.()
                      dismiss(toast.id)
                    }}
                  >
                    {toast.actionLabel}
                  </Button>
                ) : undefined}
                sx={{ alignItems: 'center', boxShadow: 3 }}
              >
                {toast.message}
              </Alert>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
