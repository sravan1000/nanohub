import type { ReactNode } from 'react'
import { Typography } from '@mui/material'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  action?: ReactNode
  children?: ReactNode
  className?: string
}

/**
 * Shared empty state used in NoteBook, NanoChat (both empty thread and empty
 * chats list), and NanoSummary (saved list).
 */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  children,
  className,
}: EmptyStateProps) {
  return (
    <div className={className ? `empty-state ${className}` : 'empty-state'}>
      <div className="empty-icon" aria-hidden="true">
        <Icon size={22} />
      </div>
      <Typography component="p" className="empty-title" sx={{ fontFamily: 'var(--serif)', fontWeight: 540 }}>
        {title}
      </Typography>
      <Typography color="text.secondary" className="empty-sub">
        {description}
      </Typography>
      {action && <div className="ui-empty-action">{action}</div>}
      {children}
    </div>
  )
}
