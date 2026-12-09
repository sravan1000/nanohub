import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'
import type { AppInfo } from '../../domain/entities/AppConfig'
import AppIcon from './AppIcon'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <button className="g-info" onClick={() => setOpen(true)} title={`About ${app.title}`} aria-label={`About ${app.title}`} aria-haspopup="dialog">
        i
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="modal-overlay"
            onClick={() => setOpen(false)}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduced ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.15 }}
            role="dialog"
            aria-modal="true"
            aria-label={`About ${app.title}`}
          >
            <motion.div
              className="modal-card modal-card-simple"
              onClick={(e) => e.stopPropagation()}
              initial={reduced ? undefined : { y: 12 }}
              animate={{ y: 0 }}
              exit={reduced ? undefined : { y: 8 }}
              transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <div className="modal-head">
                <span className="app-icon small-icon"><AppIcon id={app.id} fallback={app.icon} /></span>
                <div className="flex-1">
                  <h3>{app.title}</h3>
                  <p className="muted small">made for you</p>
                </div>
                <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="modal-body">
                <p className="modal-lead">{app.desc}</p>
                <p className="muted">{app.why}</p>
                <ul className="help-list-simple">
                  <li><strong>Private by design</strong> — nothing leaves this browser, stored only in localStorage.</li>
                  <li><strong>Runs without a connection</strong> — your replies are generated right here in your browser, never sent to a server.</li>
                  <li>Free open model — no license, no key needed.</li>
                </ul>
                <p className="muted tiny">No account, no tracking. Tap ← to exit.</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
