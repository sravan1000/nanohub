import { useEffect, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react'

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
  children: ReactNode
}

export default function AppTabs({ tabs, value, onChange, ariaLabel, storageId, children }: Props) {
  const reduced = useReducedMotion()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(`nano-hub:tabrail:${storageId}`) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(`nano-hub:tabrail:${storageId}`, collapsed ? '1' : '0')
    } catch { /* private mode — collapse just won't persist */ }
  }, [collapsed, storageId])

  return (
    <div className={collapsed ? 'app-layout is-collapsed' : 'app-layout'}>
      <div className="app-tabs" role="tablist" aria-label={ariaLabel}>
        {tabs.map((t) => {
          const active = t.id === value
          const Icon = t.icon
          return (
            <motion.button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={t.label}
              title={t.label}
              className={active ? 'app-tab is-active' : 'app-tab'}
              onClick={() => onChange(t.id)}
              whileTap={reduced ? undefined : { scale: 0.97 }}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="app-tab-label">{t.label}</span>
            </motion.button>
          )
        })}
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
