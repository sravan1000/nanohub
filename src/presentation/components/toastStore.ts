// Pure toast state + copy helpers (no React, no DOM) so the notification
// contract is unit-testable: every CRUD verb maps to one clear message,
// the stack never shows more than MAX_TOASTS, and errors linger longest.
import { UNDO_WINDOW_MS } from '../../domain/entities/undoWindow'

export type ToastKind = 'created' | 'updated' | 'deleted' | 'restored' | 'error' | 'info'

export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
  actionLabel?: string
  durationMs: number
}

export const MAX_TOASTS = 3

export const TOAST_DURATIONS: Record<ToastKind, number> = {
  created: 4500,
  updated: 4500,
  // CRIT-042 — the deleted toast's Undo lives exactly UNDO_WINDOW_MS,
  // the same clock hook snapshots expire on.
  deleted: UNDO_WINDOW_MS,
  restored: 4500,
  error: 9000,
  info: 4500,
}

export function truncateSubject(subject: string): string {
  return subject.trim().replace(/\s+/g, ' ')
}

/** One canonical sentence per CRUD verb, e.g. `note “Standup” created`. */
export function crudToastText(kind: ToastKind, noun: string, subject?: string): string {
  const clean = subject?.trim()
  const who = clean ? `${noun} “${truncateSubject(clean)}”` : noun
  switch (kind) {
    case 'created':
      return `${who} created`
    case 'updated':
      return `${who} updated`
    case 'deleted':
      return `${who} deleted`
    case 'restored':
      return `${who} restored`
    default:
      return who
  }
}

export type ToastAction =
  | { type: 'push'; toast: ToastItem }
  | { type: 'dismiss'; id: number }
  | { type: 'clear' }

/**
 * Push keeps only the newest MAX_TOASTS (oldest falls off, never queue-spams).
 * An identical error/info toast that is already showing collapses into it
 * instead of stacking — retrying a failing model test used to stack the
 * same error twice. Action toasts (Undo) are never deduped: each one owns
 * a live undo handler.
 */
export function toastsReducer(state: ToastItem[], action: ToastAction): ToastItem[] {
  switch (action.type) {
    case 'push': {
      const toast = action.toast
      if (
        (toast.kind === 'error' || toast.kind === 'info') &&
        !toast.actionLabel &&
        state.some((t) => t.kind === toast.kind && t.message === toast.message && !t.actionLabel)
      ) {
        return state
      }
      return [...state, toast].slice(-MAX_TOASTS)
    }
    case 'dismiss':
      return state.filter((t) => t.id !== action.id)
    case 'clear':
      return []
  }
}
