import { useRef, type ReactNode } from 'react'
import { ButtonBase } from '@mui/material'
import { ArrowLeft, type LucideIcon } from 'lucide-react'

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
  /** App name shown at the top of the rail. */
  title: string
  /** The one Create action for the app, pinned under the title. */
  createButton: ReactNode
  /** Quiet about/help affordance in the rail foot. */
  helpButton?: ReactNode
  onBack: () => void
  children: ReactNode
}

/**
 * The app's own navigation rail: it sits immediately after the global
 * hub sidebar, in the same flat language (no card, no second top bar).
 * Title + one Create button on top, tabs in the middle, back + help
 * in the foot. On phones it becomes one sticky horizontal row.
 */
export default function AppTabs({ tabs, value, onChange, ariaLabel, storageId, title, createButton, helpButton, onBack, children }: Props) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([])

  // Rail keyboard nav: ↑/↓ (and ←/→) move focus only (manual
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
    <div className="app-layout">
      <aside className="app-rail" aria-label={ariaLabel}>
        <div className="app-rail-title">{title}</div>
        <div className="app-rail-create">{createButton}</div>
        <nav className="app-rail-nav" role="tablist" aria-label={ariaLabel}>
          {tabs.map((t, i) => {
            const active = t.id === value
            const Icon = t.icon
            return (
              <ButtonBase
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
                sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
              >
                <Icon size={18} aria-hidden="true" />
                <span className="app-tab-label">{t.label}</span>
              </ButtonBase>
            )
          })}
        </nav>
        <div className="app-rail-foot">
          <ButtonBase
            type="button"
            className="app-rail-back"
            onClick={onBack}
            aria-label="Back to nano hub"
            title="Back to nano hub"
            sx={{ borderRadius: '12px' }}
          >
            <ArrowLeft size={17} aria-hidden="true" />
            <span className="app-tab-label">back</span>
          </ButtonBase>
          {helpButton}
        </div>
      </aside>
      <div className="app-panels">{children}</div>
    </div>
  )
}
