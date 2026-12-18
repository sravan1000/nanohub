import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, ButtonBase } from '@mui/material'
import { ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react'

// CRIT-087 — session-only rail collapse, module-held so it survives
// app switches (apps unmount) yet resets on reload.
// CRIT-102 — shared with the settings workspace header.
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
  badge?: ReactNode
}

interface Props {
  tabs: TabDef[]
  value: string
  onChange: (id: string) => void
  ariaLabel: string
  storageId: string
  /** App or section name shown in the workspace header. */
  title: string
  /** Optional calm subtitle under the title. */
  subtitle?: string
  /** Optional leading icon rendered inside an .app-icon badge. */
  icon?: ReactNode
  /** The one Create action for the app, pinned in the workspace header. */
  createButton?: ReactNode
  /** Quiet about/help affordance beside the title (CRIT-088). */
  helpButton?: ReactNode
  /** Optional layout hook class for settings/apps compatibility. */
  layoutClassName?: string
  children: ReactNode
}

/**
 * Unified workspace header + tab strip shared by NoteBook, NanoChat,
 * NanoSummary, and SettingsPage. Eliminates the double-sidebar stack so
 * every screen — Home, Explore, Reports, Settings, and all 3 apps —
 * shares one clean navigation sidebar + unified workspace canvas.
 */
export default function AppTabs({
  tabs,
  value,
  onChange,
  ariaLabel,
  storageId,
  title,
  subtitle,
  icon,
  createButton,
  helpButton,
  layoutClassName,
  children,
}: Props) {
  const btnRefs = useRef<Array<HTMLButtonElement | null>>([])
  const [collapsed, toggleCollapsed] = useRailCollapsed()
  // CRIT-096 — when the current surface isn't one of `tabs` (notebook's
  // create panel), there is no selected tab: render plain nav buttons.
  const hasActiveTab = tabs.some((t) => t.id === value)

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth'
    document.getElementById(`${storageId}-tab-${value}`)?.scrollIntoView?.({ behavior, inline: 'nearest', block: 'nearest' })
    // Keep the unified workspace header + tabs visible at the top when switching tabs
    if (window.scrollY > 40) {
      window.scrollTo({ top: 0, behavior })
    }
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
    <div className={layoutClassName ? `app-layout ${layoutClassName}` : 'app-layout'}>
      <header className={collapsed ? 'app-rail is-collapsed' : 'app-rail'} aria-label={ariaLabel}>
        <div className="app-rail-top">
          <div className="app-rail-head">
            {icon && <span className="app-icon small-icon" aria-hidden="true">{icon}</span>}
            <div className="app-rail-title-wrap">
              <div className="app-rail-title-row">
                <h1 className="app-rail-title">{title}</h1>
                {helpButton}
              </div>
              {subtitle && !collapsed && <p className="app-rail-sub">{subtitle}</p>}
            </div>
          </div>
          <div className="app-rail-actions">
            {createButton && <div className="app-rail-create">{createButton}</div>}
            <Button
              type="button"
              variant="text"
              size="small"
              className="app-rail-collapse"
              onClick={toggleCollapsed}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand app navigation' : 'Collapse app navigation'}
              title={collapsed ? 'Expand header' : 'Compact header'}
              sx={{ minWidth: 36, width: 36, height: 36, p: 0, borderRadius: '10px', color: 'text.secondary' }}
            >
              {collapsed ? <ChevronDown size={17} aria-hidden="true" /> : <ChevronUp size={17} aria-hidden="true" />}
            </Button>
          </div>
        </div>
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
                sx={{ borderRadius: '12px' }}
              >
                <Icon size={17} aria-hidden="true" />
                <span className="app-tab-label">{t.label}</span>
                {t.badge}
              </ButtonBase>
            )
          })}
        </nav>
      </header>
      <div className="app-panels">{children}</div>
    </div>
  )
}
