import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { getContainer } from '../../application/container'

export interface TabDef {
  id: string
  label: string
  icon: LucideIcon
}

interface Props {
  tabs: TabDef[]
  value: string
  onChange: (id: string) => void
  ariaLabel: string
  storageId: string
  onBack: () => void
  children: ReactNode
}

export default function AppTabs({ tabs, value, onChange, ariaLabel, storageId, onBack, children }: Props) {
  const reduced = useReducedMotion()
  // Back-office rail: expanded with labels by default on wider screens
  // (icons-only on phones); the user's toggle persists per app via port.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = getContainer().tabRailPrefs.loadCollapsed(storageId)
      if (saved !== null) return saved
    } catch { /* fall through to the width-based default */ }
    return typeof window !== 'undefined' && window.innerWidth < 880
  })

  useEffect(() => {
    try {
      getContainer().tabRailPrefs.saveCollapsed(storageId, collapsed)
    } catch { /* private mode — collapse just won't persist */ }
  }, [collapsed, storageId])

  const btnRefs = useRef<Array<HTMLButtonElement | null>>([])

  // Vertical-rail keyboard nav: ↑/↓ (and ←/→) move focus only (manual
  // activation: Enter/Space commits). Auto-switching on arrow strands SR
  // users without a chance to stop on each panel.
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    let j = -1
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % tabs.length
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length
    if (j >= 0) {
      e.preventDefault()
      btnRefs.current[j]?.focus()
    }
  }

  return (
    <div className={collapsed ? 'app-layout is-collapsed' : 'app-layout'}>
      <div className="app-tabs">
        <button
          type="button"
          className="app-tab app-back"
          onClick={onBack}
          aria-label="Back to nano hub"
          title="Back to nano hub"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          <span className="app-tab-label">back</span>
        </button>
        <div role="tablist" aria-label={ariaLabel} style={{ display: 'contents' }}>
        {tabs.map((t, i) => {
          const active = t.id === value
          const Icon = t.icon
          return (
            <motion.button
              key={t.id}
              ref={(el) => { btnRefs.current[i] = el }}
              id={`${storageId}-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`${storageId}-panel-${t.id}`}
              aria-label={t.label}
              title={t.label}
              tabIndex={active ? 0 : -1}
              className={active ? 'app-tab is-active' : 'app-tab'}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
              whileTap={reduced ? undefined : { scale: 0.97 }}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="app-tab-label">{t.label}</span>
            </motion.button>
          )
        })}
        </div>
        <button
          type="button"
          className="app-tab app-tab-toggle"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? 'Expand tabs' : 'Collapse tabs'}
          title={collapsed ? 'Expand tabs' : 'Collapse tabs'}
        >
          {collapsed ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
          <span className="app-tab-label">{collapsed ? 'expand' : 'collapse'}</span>
        </button>
      </div>
      <div className="app-panels">{children}</div>
    </div>
  )
}
