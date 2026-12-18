import type { ReactNode } from 'react'
import { Button } from '@mui/material'
import { PageHeader, SurfaceCard } from './Surface'

interface CollectionViewProps {
  title: string
  subtitle?: string
  headerActions?: ReactNode
  alerts?: ReactNode
  toolbar?: ReactNode
  subToolbar?: ReactNode
  isEmpty: boolean
  emptyState: ReactNode
  tableHeader?: ReactNode
  children?: ReactNode
  hasMore?: boolean
  moreLabel?: string
  onShowMore?: () => void
  footerActions?: ReactNode
  footerAlerts?: ReactNode
  className?: string
}

/**
 * Shared back-office collection list card used by NoteBook (notes),
 * NanoChat (chats), and NanoSummary (saved recordings). Ensures every list
 * screen across every app has the exact same layout, toolbar, table header,
 * rows, pagination, and footer.
 */
export default function CollectionView({
  title,
  subtitle,
  headerActions,
  alerts,
  toolbar,
  subToolbar,
  isEmpty,
  emptyState,
  tableHeader,
  children,
  hasMore = false,
  moreLabel,
  onShowMore,
  footerActions,
  footerAlerts,
  className,
}: CollectionViewProps) {
  return (
    <SurfaceCard className={className ? `bo-panel ${className}` : 'bo-panel'}>
      <PageHeader title={title} subtitle={subtitle} actions={headerActions} />
      {alerts}
      {toolbar && <div className="bo-listbar">{toolbar}</div>}
      {subToolbar}
      {isEmpty ? (
        emptyState
      ) : (
        <div className="ui-table">
          {tableHeader}
          <div className="ui-table-body">{children}</div>
          {hasMore && onShowMore && moreLabel && (
            <div className="ui-show-more">
              <Button variant="text" size="small" onClick={onShowMore}>
                {moreLabel}
              </Button>
            </div>
          )}
        </div>
      )}
      {footerActions && <div className="bo-actions">{footerActions}</div>}
      {footerAlerts}
    </SurfaceCard>
  )
}
