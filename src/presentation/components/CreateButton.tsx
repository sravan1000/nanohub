import { motion, useReducedMotion } from 'framer-motion'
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
  const reduced = useReducedMotion()
  return (
    <motion.button
      type="button"
      className={`btn bo-create-btn${className ? ` ${className}` : ''}`}
      onClick={onClick}
      aria-label={ariaLabel ?? label}
      whileTap={reduced ? undefined : { scale: 0.97 }}
    >
      <Plus size={17} aria-hidden="true" />
      <span className="bo-create-full">{label}</span>
      <span className="bo-create-short">{shortLabel ?? label}</span>
    </motion.button>
  )
}
