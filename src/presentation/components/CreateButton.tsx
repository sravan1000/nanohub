import { Button } from '@mui/material'
import { Plus } from 'lucide-react'

interface Props {
  /** Full label on wider screens, e.g. "New note". */
  label: string
  /** Short label on phones, e.g. "New". Falls back to label. */
  shortLabel?: string
  onClick: () => void
  ariaLabel?: string
  className?: string
}

/**
 * The back-office primary action: always visible in the app bar so creating
 * is never more than one tap away, on every tab, in every app.
 */
export default function CreateButton({ label, shortLabel, onClick, ariaLabel, className }: Props) {
  return (
    <Button
      type="button"
      variant="contained"
      color="primary"
      className={className ? `bo-create-btn ${className}` : 'bo-create-btn'}
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      startIcon={<Plus size={17} aria-hidden="true" />}
      sx={{ whiteSpace: 'nowrap', flexShrink: 0, borderRadius: '12px' }}
    >
      <span className="bo-create-full">{label}</span>
      <span className="bo-create-short">{shortLabel ?? label}</span>
    </Button>
  )
}
