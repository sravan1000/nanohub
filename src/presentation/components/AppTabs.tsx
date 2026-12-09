import { motion, useReducedMotion } from 'framer-motion'

export interface TabDef {
  id: string
  label: string
}

interface Props {
  tabs: TabDef[]
  value: string
  onChange: (id: string) => void
  ariaLabel: string
}

export default function AppTabs({ tabs, value, onChange, ariaLabel }: Props) {
  const reduced = useReducedMotion()
  return (
    <div className="app-tabs" role="tablist" aria-label={ariaLabel}>
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <motion.button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            className={active ? 'app-tab is-active' : 'app-tab'}
            onClick={() => onChange(t.id)}
            whileTap={reduced ? undefined : { scale: 0.97 }}
          >
            {t.label}
          </motion.button>
        )
      })}
    </div>
  )
}
