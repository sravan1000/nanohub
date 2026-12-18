import { createContext, useCallback, useContext, useReducer, useRef, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, Check, Info, Pencil, RotateCcw, Trash2, X } from 'lucide-react'
import {
  TOAST_DURATIONS,
  toastsReducer,
  type ToastAction,
  type ToastItem,
  type ToastKind,
} from './toastStore'

export { crudToastText } from './toastStore'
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

const KIND_ICON: Record<ToastKind, typeof Check> = {
  created: Check,
  updated: Pencil,
  deleted: Trash2,
  restored: RotateCcw,
  error: AlertTriangle,
  info: Info,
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
          {toasts.map((toast) => {
            const Icon = KIND_ICON[toast.kind]
            return (
              <motion.div
                key={toast.id}
                className={`toast toast-${toast.kind}`}
                role={toast.kind === 'error' ? 'alert' : 'status'}
                initial={reduced ? { opacity: 1 } : { opacity: 1, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduced ? { opacity: 1 } : { opacity: 1, y: 8, scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                layout={reduced ? undefined : 'position'}
              >
                <span className="toast-icon" aria-hidden="true">
                  <Icon size={16} aria-hidden="true" />
                </span>
                <span className="toast-message">{toast.message}</span>
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    className="toast-action"
                    onClick={() => {
                      toast.onAction?.()
                      dismiss(toast.id)
                    }}
                  >
                    {toast.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  className="toast-close"
                  aria-label="Dismiss notification"
                  onClick={() => dismiss(toast.id)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
