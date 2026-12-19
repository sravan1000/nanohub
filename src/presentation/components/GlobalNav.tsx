import { useEffect, useState, type ReactNode } from 'react'
import { ButtonBase, Drawer, IconButton } from '@mui/material'
import {
  ChartColumn,
  ChevronDown,
  ChevronUp,
  Download,
  Home as HomeIcon,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Settings,
  X,
} from 'lucide-react'
import { APPS, type AppId } from '../../domain/entities/AppConfig'
import type { AppView } from '../../application/router'
import type { NavPosition } from '../../domain/ports/INavPreferences'
import AppIcon from './AppIcon'
import SettingsButton from './SettingsButton'

interface NavItemDef {
  id: AppView
  label: string
  aria: string
  icon: ReactNode
  onClick: () => void
}

function buildNavItems(
  iconSize: number,
  onHome: () => void,
  onExplore: () => void,
  onOpenApp: (id: AppId) => void,
  onReports: () => void,
): NavItemDef[] {
  return [
    { id: 'home', label: 'home', aria: 'Go to home', icon: <HomeIcon size={iconSize} aria-hidden="true" />, onClick: onHome },
    { id: 'apps', label: 'apps', aria: 'Go to your apps', icon: <LayoutGrid size={iconSize} aria-hidden="true" />, onClick: onExplore },
    ...APPS.map((app) => ({
      id: app.id as AppView,
      label: app.id,
      aria: `Go to ${app.title}`,
      icon: <AppIcon id={app.id} fallback={app.icon} />,
      onClick: () => onOpenApp(app.id),
    })),
    { id: 'reports', label: 'reports', aria: 'Go to reports', icon: <ChartColumn size={iconSize} aria-hidden="true" />, onClick: onReports },
  ]
}

interface GlobalNavItemsProps {
  variant: 'side' | 'bottom'
  showLabels: boolean
  view: AppView
  items: NavItemDef[]
}

function GlobalNavItems({ variant, showLabels, view, items }: GlobalNavItemsProps) {
  const cls = variant === 'side' ? 'hub-side-btn' : 'hub-bottom-btn'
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
  onExplore: () => void
  onOpenApp: (id: AppId) => void
  onReports: () => void
  onSettings: () => void
  canInstall?: boolean
  onInstall?: () => void
  onDrawerOpenChange?: (open: boolean) => void
}

// Primary views pinned directly in the mobile bottom bar (4 core + More sheet).
const MOBILE_PRIMARY_IDS: AppView[] = ['home', 'notebook', 'chat', 'summary']

/**
 * Single persistent global navigation chrome rendered identically across Home,
 * Explore, Reports, Settings, NoteBook, Chat, Summary, and Export.
 *
 * - Desktop (>=720px): persistent collapsible left/right sidebar or bottom bar.
 * - Mobile (<=719px): respects the chosen position!
 *   - left/right sidebar → thumb-reachable bottom-corner trigger opening a
 *     slide-out Drawer on that exact side with every link in large tap targets.
 *   - bottom bar → slim 5-slot thumb bar (4 core + More) opening a bottom
 *     sheet Drawer with every link.
 */
export default function GlobalNav({
  view,
  navPosition,
  navCollapsed,
  onToggleCollapse,
  onHome,
  onExplore,
  onOpenApp,
  onReports,
  onSettings,
  canInstall = false,
  onInstall,
  onDrawerOpenChange,
}: GlobalNavProps) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  const setOpen = (next: boolean) => {
    setDrawerOpen(next)
    onDrawerOpenChange?.(next)
  }

  // Close mobile drawer when switching views or nav placement.
  useEffect(() => {
    setOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, navPosition])

  const closeAnd = (fn: () => void) => () => {
    setOpen(false)
    fn()
  }

  const sideItems = buildNavItems(19, onHome, onExplore, onOpenApp, onReports)
  const bottomDesktopItems = buildNavItems(20, onHome, onExplore, onOpenApp, onReports)
  const mobileDrawerItems: NavItemDef[] = [
    ...buildNavItems(20, closeAnd(onHome), closeAnd(onExplore), (id) => { setOpen(false); onOpenApp(id) }, closeAnd(onReports)),
    {
      id: 'settings',
      label: 'settings',
      aria: 'Settings',
      icon: <Settings size={20} aria-hidden="true" />,
      onClick: closeAnd(onSettings),
    },
  ]

  const mobilePrimaryItems = MOBILE_PRIMARY_IDS
    .map((id) => bottomDesktopItems.find((item) => item.id === id))
    .filter((x): x is NavItemDef => !!x)

  const moreActive = !MOBILE_PRIMARY_IDS.includes(view)
  const isSidePos = navPosition === 'left' || navPosition === 'right'
  const drawerAnchor: 'left' | 'right' | 'bottom' = isSidePos ? navPosition : 'bottom'

  return (
    <>
      {isSidePos && (
        <aside className={`hub-side${navPosition === 'right' ? ' is-right' : ''}${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary navigation">
          <ButtonBase type="button" className="hub-side-brand" onClick={onHome} aria-label="nano hub home" sx={{ borderRadius: '12px' }}>
            <span className="brand-mark" aria-hidden="true">◈</span>
            {!navCollapsed && <span className="brand-word">nano hub</span>}
          </ButtonBase>
          <nav className="hub-side-nav" aria-label="primary">
            <GlobalNavItems variant="side" showLabels={!navCollapsed} view={view} items={sideItems} />
          </nav>
          <div className="hub-side-foot">
            {canInstall && onInstall && (
              <ButtonBase
                type="button"
                className="hub-side-btn hub-install-btn"
                onClick={onInstall}
                aria-label="Install app"
                title="Install app"
                sx={{ borderRadius: '12px' }}
              >
                <Download size={19} aria-hidden="true" />
                {!navCollapsed && <span>install app</span>}
              </ButtonBase>
            )}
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

      {isSidePos && (
        <ButtonBase
          type="button"
          className={`hub-drawer-fab is-${navPosition}${drawerOpen ? ' is-open' : ''}`}
          onClick={() => setOpen(true)}
          aria-label={navPosition === 'right' ? 'Open right navigation menu' : 'Open left navigation menu'}
          aria-expanded={drawerOpen}
          aria-controls="hub-nav-drawer"
          aria-haspopup="dialog"
          sx={{ borderRadius: '18px' }}
        >
          <Menu size={22} aria-hidden="true" />
          <span className="hub-drawer-fab-label">{view}</span>
        </ButtonBase>
      )}

      {navPosition === 'bottom' && (
        <nav className={`hub-bottom${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary">
          {/* Desktop bottom bar: all links + collapse chevron */}
          <div className="hub-bottom-desktop">
            <ButtonBase type="button" className="hub-bottom-brand" onClick={onHome} aria-label="nano hub home" sx={{ borderRadius: '10px' }}>
              <span className="brand-mark" aria-hidden="true">◈</span>
            </ButtonBase>
            <span className="hub-bottom-current" aria-hidden="true">{view}</span>
            <div className="hub-bottom-items">
              <GlobalNavItems variant="bottom" showLabels view={view} items={bottomDesktopItems} />
            </div>
            <div className="hub-bottom-actions">
              {!navCollapsed && canInstall && onInstall && (
                <IconButton
                  type="button"
                  className="icon-btn"
                  onClick={onInstall}
                  title="Install app"
                  aria-label="Install app"
                  sx={{ width: 44, height: 44, border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', borderRadius: '12px' }}
                >
                  <Download size={18} aria-hidden="true" />
                </IconButton>
              )}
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
          </div>

          {/* Mobile bottom bar: 4 spacious thumb targets + More sheet for every page */}
          <div className="hub-bottom-mobile">
            {mobilePrimaryItems.map((item) => (
              <ButtonBase
                key={item.id}
                type="button"
                className={view === item.id ? 'hub-bottom-btn is-active' : 'hub-bottom-btn'}
                onClick={item.onClick}
                aria-label={item.aria}
                aria-current={view === item.id ? 'page' : undefined}
                sx={{ borderRadius: '14px' }}
              >
                {item.icon}
                <span>{item.label}</span>
              </ButtonBase>
            ))}
            <ButtonBase
              type="button"
              className={moreActive || drawerOpen ? 'hub-bottom-btn is-active' : 'hub-bottom-btn'}
              onClick={() => setOpen(true)}
              aria-label="More pages and settings"
              aria-expanded={drawerOpen}
              aria-controls="hub-nav-drawer"
              aria-haspopup="dialog"
              sx={{ borderRadius: '14px' }}
            >
              <Menu size={20} aria-hidden="true" />
              <span>more</span>
            </ButtonBase>
          </div>
        </nav>
      )}

      <Drawer
        id="hub-nav-drawer"
        anchor={drawerAnchor}
        open={drawerOpen}
        onClose={() => setOpen(false)}
        slotProps={{
          paper: {
            className: `hub-drawer-paper anchor-${drawerAnchor}`,
            'aria-label': 'Navigation menu',
          },
        }}
      >
        {drawerAnchor === 'bottom' && <span className="hub-drawer-handle" aria-hidden="true" />}
        <div className="hub-drawer-head">
          <ButtonBase type="button" className="hub-drawer-brand" onClick={closeAnd(onHome)} aria-label="nano hub home" sx={{ borderRadius: '12px' }}>
            <span className="brand-mark" aria-hidden="true">◈</span>
            <span className="brand-word">nano hub</span>
          </ButtonBase>
          <IconButton
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation menu"
            sx={{ width: 44, height: 44, borderRadius: '12px', color: 'text.secondary' }}
          >
            <X size={20} aria-hidden="true" />
          </IconButton>
        </div>

        <nav className={drawerAnchor === 'bottom' ? 'hub-drawer-grid' : 'hub-drawer-list'} aria-label="All pages">
          {mobileDrawerItems.map((item) => {
            const active = view === item.id
            return (
              <ButtonBase
                key={item.id}
                type="button"
                className={active ? 'hub-drawer-item is-active' : 'hub-drawer-item'}
                onClick={item.onClick}
                aria-label={item.aria}
                aria-current={active ? 'page' : undefined}
                sx={{ borderRadius: '14px' }}
              >
                <span className="hub-drawer-item-icon" aria-hidden="true">{item.icon}</span>
                <span className="hub-drawer-item-label">{item.label}</span>
              </ButtonBase>
            )
          })}
        </nav>

        {canInstall && onInstall && (
          <div className="hub-drawer-foot">
            <ButtonBase
              type="button"
              className="hub-drawer-item hub-install-btn"
              onClick={closeAnd(onInstall)}
              aria-label="Install nano hub as an app"
              sx={{ borderRadius: '14px' }}
            >
              <span className="hub-drawer-item-icon" aria-hidden="true"><Download size={20} /></span>
              <span className="hub-drawer-item-label">install app</span>
            </ButtonBase>
          </div>
        )}
      </Drawer>
    </>
  )
}
