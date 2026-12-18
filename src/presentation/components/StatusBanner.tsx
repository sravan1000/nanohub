import type { ReactNode } from 'react'
import { Alert, Button } from '@mui/material'

export type BannerTone = 'error' | 'info' | 'success' | 'warning'

interface StatusBannerProps {
  tone?: BannerTone
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
  secondaryLabel?: string
  onSecondary?: () => void
  className?: string
  role?: 'alert' | 'status'
  'aria-live'?: 'polite' | 'assertive' | 'off'
}

const SEVERITY_MAP: Record<BannerTone, 'error' | 'info' | 'success' | 'warning'> = {
  error: 'error',
  info: 'info',
  success: 'success',
  warning: 'warning',
}

/**
 * Shared inline alert / status banner replacing ad-hoc .alert / .saved-flash
 * divs across NoteBook, Chat, Summary, and ModelGate.
 */
export default function StatusBanner({
  tone = 'info',
  children,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  className,
  role,
  'aria-live': ariaLive,
}: StatusBannerProps) {
  const cls = [
    'ui-banner',
    tone === 'error' ? 'alert error' : '',
    tone === 'success' ? 'saved-flash' : '',
    className ?? '',
  ].filter(Boolean).join(' ')

  return (
    <Alert
      severity={SEVERITY_MAP[tone]}
      variant="outlined"
      role={role ?? (tone === 'error' ? 'alert' : 'status')}
      aria-live={ariaLive}
      className={cls}
      sx={{ borderRadius: '14px', mb: 1.5, alignItems: 'center' }}
      action={(actionLabel && onAction) || (secondaryLabel && onSecondary) ? (
        <div className="ui-banner-actions">
          {actionLabel && onAction && (
            <Button size="small" variant="text" color="inherit" onClick={onAction} sx={{ minHeight: 32, px: 1 }}>
              {actionLabel}
            </Button>
          )}
          {secondaryLabel && onSecondary && (
            <Button size="small" variant="text" color="inherit" onClick={onSecondary} sx={{ minHeight: 32, px: 1 }}>
              {secondaryLabel}
            </Button>
          )}
        </div>
      ) : undefined}
    >
      {children}
    </Alert>
  )
}
