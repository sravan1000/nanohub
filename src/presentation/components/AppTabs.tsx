import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ButtonBase } from '@mui/material'
import { PanelLeftClose, PanelLeftOpen, type LucideIcon } from 'lucide-react'

// CRIT-087 — session-only rail collapse, module-held so it survives
// app switches (apps unmount) yet resets on reload, exactly like the
// main nav's collapse useState in App.tsx.
// CRIT-102 — shared with the settings rail (same behavior, one source).
let railCollapsedSession = false

export function useRailCollapsed(): [boolean, () => void] {
  const [collapsed, setCollapsed] = useState(railCollapsedSession)
  const toggle = () =>
    setCollapsed((c) => {
      railCollapsedSession = !c
      return !c
    })
  return [collapsed, toggle]
}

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
  /** Quiet about/help affordance beside the rail title (CRIT-088). */
  helpButton?: ReactNode
  children: ReactNode
}

/**
 * The app's own navigation rail: it sits immediately after the global
 * hub sidebar, in the same flat language (no card, no second top bar).
 * Title (+ help beside it) and one Create button on top, tabs in the
 * middle, collapse toggle in the foot. (CRIT-074: the old ← back
 * duplicated the global nav's home button — hub access lives only
 * there. CRIT-087: the foot toggle folds the rail to an icon rail,
 * like the main nav.) On phones it becomes one sticky horizontal row.
 */
export default function AppTabs({ tabs, value, onChange, ariaLabel, storageId, title, createButton, helpButton, children }: Props) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [collapsed, toggleCollapsed] = useRailCollapsed()
  // CRIT-096 — when the current surface isn't one of `tabs` (notebook's
  // create panel), there is no selected tab: render plain nav buttons
  // (no tablist semantics, natural tab order) instead of a tablist
  // with aria-selected=false everywhere and the only tab unreachable.
  const hasActiveTab = tabs.some((t) => t.id === value)

  // Rail keyboard nav: ↑/↓ (and ←/→) move focus only (manual
  // activation: Enter/Space commits). Auto-switching on arrow strands SR
  // users without a chance to stop on each panel.
  // Landing grammar, shared by every app: when the visible tab changes
  // (rail click, Create, cross-app handoff, restored tab on app open)
  // the new panel starts at the top — nothing else in the shell resets
  // scroll, so switching apps/tabs used to land mid-page — and on phones
  // the active tab scrolls into the rail's horizontal viewport (it was
  // routinely off-screen, e.g. Summary "saved" on open). The panel's
  // scroll-margin-top keeps it clear of the sticky phone rail.
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth'
    document.getElementById(`${storageId}-tab-${value}`)?.scrollIntoView?.({ behavior, inline: 'nearest', block: 'nearest' })
    document.getElementById(`${storageId}-panel-${value}`)?.scrollIntoView?.({ behavior, block: 'start' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, storageId])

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
      <aside className={collapsed ? 'app-rail is-collapsed' : 'app-rail'} aria-label={ariaLabel}>
        <div className="app-rail-head">
          <div className="app-rail-title">{title}</div>
          {helpButton}
        </div>
        <div className="app-rail-create">{createButton}</div>
        <nav className="app-rail-nav" role={hasActiveTab ? 'tablist' : undefined} aria-label={ariaLabel}>
          {tabs.map((t, i) => {
            const active = t.id === value
            const Icon = t.icon
            return (
              <ButtonBase
                key={t.id}
                ref={(el) => { btnRefs.current[i] = el }}
                id={`${storageId}-tab-${t.id}`}
                type="button"
                role={hasActiveTab ? 'tab' : undefined}
                aria-selected={hasActiveTab ? active : undefined}
                aria-controls={hasActiveTab ? `${storageId}-panel-${t.id}` : undefined}
                aria-label={t.label}
                title={t.label}
                tabIndex={hasActiveTab ? (active ? 0 : -1) : undefined}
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
            className="app-tab app-rail-collapse"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand app navigation' : 'Collapse app navigation'}
            title={collapsed ? 'Expand app navigation' : 'Collapse app navigation'}
            sx={{ justifyContent: 'flex-start', borderRadius: '12px' }}
          >
            {collapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}
            <span className="app-tab-label">collapse</span>
          </ButtonBase>
        </div>
      </aside>
      <div className="app-panels">{children}</div>
    </div>
  )
}
