import type { ReactNode } from 'react'
import { ButtonBase } from '@mui/material'
import {
  ChartColumn,
  ChevronDown,
  ChevronUp,
  Home as HomeIcon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import type { AppView } from '../../application/router'
import type { NavPosition } from '../../domain/ports/INavPreferences'
import AppIcon from './AppIcon'
import SettingsButton from './SettingsButton'

interface GlobalNavItemsProps {
  variant: 'side' | 'bottom'
  showLabels: boolean
  view: AppView
  onHome: () => void
  onOpenApp: (id: AppId) => void
  onReports: () => void
}

function GlobalNavItems({
  variant,
  showLabels,
  view,
  onHome,
  onOpenApp,
  onReports,
}: GlobalNavItemsProps) {
  const cls = variant === 'side' ? 'hub-side-btn' : 'hub-bottom-btn'
  const iconSize = variant === 'side' ? 19 : 20
  const items: Array<{ id: AppView; label: string; aria: string; icon: ReactNode; onClick: () => void }> = [
    { id: 'home', label: 'home', aria: 'Go to home', icon: <HomeIcon size={iconSize} aria-hidden="true" />, onClick: onHome },
    ...APPS.map((app) => ({
      id: app.id as AppView,
      label: app.id,
      aria: `Go to ${app.title}`,
      icon: <AppIcon id={app.id} fallback={app.icon} />,
      onClick: () => onOpenApp(app.id),
    })),
    { id: 'reports', label: 'reports', aria: 'Go to reports', icon: <ChartColumn size={iconSize} aria-hidden="true" />, onClick: onReports },
  ]
  return (
    <>
      {items.map((item) => (
        <ButtonBase
          key={item.id}
          type="button"
          className={view === item.id ? `${cls} is-active` : cls}
          onClick={item.onClick}
          aria-label={item.aria}
          aria-current={view === item.id ? 'page' : undefined}
          sx={{ borderRadius: variant === 'side' ? '12px' : '14px' }}
        >
          {item.icon}
          {showLabels && <span>{item.label}</span>}
        </ButtonBase>
      ))}
    </>
  )
}

interface GlobalNavProps {
  view: AppView
  navPosition: NavPosition
  navCollapsed: boolean
  onToggleCollapse: () => void
  onHome: () => void
  onOpenApp: (id: AppId) => void
  onReports: () => void
  onSettings: () => void
}

/**
 * Single persistent global navigation chrome rendered identically across Home,
 * Explore, Reports, Settings, NoteBook, Chat, and Summary.
 */
export default function GlobalNav({
  view,
  navPosition,
  navCollapsed,
  onToggleCollapse,
  onHome,
  onOpenApp,
  onReports,
  onSettings,
}: GlobalNavProps) {
  return (
    <>
      {(navPosition === 'left' || navPosition === 'right') && (
        <aside className={`hub-side${navPosition === 'right' ? ' is-right' : ''}${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary navigation">
          <ButtonBase type="button" className="hub-side-brand" onClick={onHome} aria-label="nano hub home" sx={{ borderRadius: '12px' }}>
            <span className="brand-mark" aria-hidden="true">◈</span>
            {!navCollapsed && <span className="brand-word">nano hub</span>}
          </ButtonBase>
          <nav className="hub-side-nav" aria-label="primary">
            <GlobalNavItems variant="side" showLabels={!navCollapsed} view={view} onHome={onHome} onOpenApp={onOpenApp} onReports={onReports} />
          </nav>
          <div className="hub-side-foot">
            <SettingsButton variant="side" showLabel={!navCollapsed} onClick={onSettings} active={view === 'settings'} />
            <ButtonBase
              type="button"
              className="hub-side-btn"
              onClick={onToggleCollapse}
              aria-expanded={!navCollapsed}
              aria-label={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
              title={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
              sx={{ borderRadius: '12px' }}
            >
              {navPosition === 'right'
                ? (navCollapsed ? <PanelRightOpen size={19} aria-hidden="true" /> : <PanelRightClose size={19} aria-hidden="true" />)
                : (navCollapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />)}
              {!navCollapsed && <span>collapse</span>}
            </ButtonBase>
          </div>
        </aside>
      )}
      <nav className={`hub-bottom${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary">
        <ButtonBase type="button" className="hub-bottom-brand" onClick={onHome} aria-label="nano hub home" sx={{ borderRadius: '10px' }}>
          <span className="brand-mark" aria-hidden="true">◈</span>
        </ButtonBase>
        <span className="hub-bottom-current" aria-hidden="true">{view}</span>
        <div className="hub-bottom-items">
          <GlobalNavItems variant="bottom" showLabels view={view} onHome={onHome} onOpenApp={onOpenApp} onReports={onReports} />
        </div>
        <div className="hub-bottom-actions">
          {!navCollapsed && <SettingsButton onClick={onSettings} active={view === 'settings'} />}
          <ButtonBase
            type="button"
            className="hub-nav-toggle"
            onClick={onToggleCollapse}
            aria-expanded={!navCollapsed}
            aria-label={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
            title={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
            sx={{ borderRadius: '11px' }}
          >
            {navCollapsed ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
          </ButtonBase>
        </div>
      </nav>
    </>
  )
}
