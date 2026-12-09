import { useEffect } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { PartyPopper } from 'lucide-react'
import type { RewardEvent } from '../../application/hooks/useGamification'

interface Props {
  event: RewardEvent | null
  onDismiss: () => void
}

export default function RewardToast({ event, onDismiss }: Props) {
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!event) return
    const t = window.setTimeout(onDismiss, 1900)
    return () => window.clearTimeout(t)
  }, [event, onDismiss])

  return (
    <AnimatePresence>
      {event && (
        <motion.div
          key={event.id}
          className="reward-toast"
          role="status"
          initial={reduced ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 1 } : { opacity: 0, y: 8 }}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <PartyPopper size={16} aria-hidden="true" />
          <span className="toast-title">{event.title}</span>
          <span className="toast-detail">{event.detail}</span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
