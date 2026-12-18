import type { CSSProperties, ReactNode } from 'react'
import { IconButton, Tooltip } from '@mui/material'

interface ActionBarProps {
  children: ReactNode
  dirty?: boolean
  dirtyLabel?: string
  className?: string
  style?: CSSProperties
  align?: 'start' | 'between'
}

/**
 * Shared action row for forms, detail editors, and tool panels.
 */
export default function ActionBar({
  children,
  dirty = false,
  dirtyLabel = 'unsaved changes',
  className,
  style,
  align = 'start',
}: ActionBarProps) {
  const cls = ['g-actions', align === 'between' ? 'ui-actions-between' : '', className ?? '']
    .filter(Boolean)
    .join(' ')
  return (
    <div className={cls} style={style}>
      {dirty && (
        <span className="tiny muted ui-dirty-pill" role="status">
          {dirtyLabel}
        </span>
      )}
      {children}
    </div>
  )
}

interface RowIconActionProps {
  label: string
  tooltip?: string
  ariaLabel?: string
  icon: ReactNode
  active?: boolean
  pressed?: boolean
  onClick: () => void
}

/**
 * Compact tooltipped icon button used inside collection table row actions across all apps.
 */
export function RowIconAction({
  label,
  tooltip,
  ariaLabel,
  icon,
  active = false,
  pressed,
  onClick,
}: RowIconActionProps) {
  return (
    <Tooltip title={tooltip ?? label}>
      <IconButton
        size="small"
        onClick={onClick}
        aria-label={ariaLabel ?? label}
        aria-pressed={pressed}
        style={{ color: active ? 'var(--accent)' : undefined }}
      >
        {icon}
      </IconButton>
    </Tooltip>
  )
}
