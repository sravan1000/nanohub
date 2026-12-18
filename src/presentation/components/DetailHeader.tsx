import type { ReactNode } from 'react'
import { Button } from '@mui/material'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'

interface DetailPagerProps {
  index: number
  total: number
  itemLabel: string
  onPrev: () => void
  onNext: () => void
}

interface DetailHeaderProps {
  backLabel: string
  onBack: () => void
  pager?: DetailPagerProps
  actions?: ReactNode
  className?: string
}

/**
 * Shared top navigation bar inside detail & thread views (Note detail,
 * Recording detail, and Chat thread).
 */
export default function DetailHeader({ backLabel, onBack, pager, actions, className }: DetailHeaderProps) {
  return (
    <div className={className ? `ui-detail-bar ${className}` : 'ui-detail-bar'}>
      <Button
        variant="text"
        size="small"
        className="g-btn g-btn-text g-btn-small"
        onClick={onBack}
        startIcon={<ArrowLeft size={15} aria-hidden="true" />}
      >
        {backLabel}
      </Button>
      {pager && (
        <div className="ui-detail-pager">
          <Button
            variant="text"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            aria-label={`previous ${pager.itemLabel}`}
            disabled={pager.index <= 0}
            onClick={pager.onPrev}
            startIcon={<ChevronLeft size={15} aria-hidden="true" />}
          >
            prev
          </Button>
          <span
            className="tiny muted"
            role="status"
            aria-label={`${pager.itemLabel} ${pager.index + 1} of ${pager.total}`}
          >
            {pager.index + 1} of {pager.total}
          </span>
          <Button
            variant="text"
            size="small"
            className="g-btn g-btn-text g-btn-small"
            aria-label={`next ${pager.itemLabel}`}
            disabled={pager.index < 0 || pager.index >= pager.total - 1}
            onClick={pager.onNext}
            endIcon={<ChevronRight size={15} aria-hidden="true" />}
          >
            next
          </Button>
        </div>
      )}
      {actions && <div className="ui-detail-actions">{actions}</div>}
    </div>
  )
}
