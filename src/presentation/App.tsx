import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Box, Button, Paper, Typography } from '@mui/material'
import { ArrowRight, ArrowUpRight, ChartColumn, ChevronDown, ChevronUp, Home as HomeIcon, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Settings as SettingsIcon } from 'lucide-react'
// CRIT-002 — app views load on demand so the shell chunk stays small and
// each app ships as its own chunk (the obfuscator handles every dist asset).
const NoteBook = lazy(() => import('./apps/NoteBook'))
const NanoChat = lazy(() => import('./apps/NanoChat'))
const NanoSummary = lazy(() => import('./apps/NanoSummary'))
import AppIcon from './components/AppIcon'
import { ToastProvider } from './components/Toast'
import { ThemeProvider } from './components/ThemeProvider'
import SettingsButton from './components/SettingsButton'
import { ErrorBoundary } from './components/ErrorBoundary'
import SettingsPage from './SettingsPage'
import ReportsPage from './ReportsPage'
import { getContainer } from '../application/container'
import { APPS, type AppId, type AppInfo } from '../domain/entities/AppConfig'
import { viewToHash, resolveViewFromHash, type AppView } from '../application/router'
import type { NavPosition } from '../domain/ports/INavPreferences'

const fade = (reduced: boolean | null) =>
  reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: 0 } }
    : { initial: { opacity: 1, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: -6 } }

export interface AppViewProps {
  /** CRIT-021 — cross-app navigation goes through the shell that owns
   *  routing (atomic setView + hash), never pushState/synthetic events.
   *  CRIT-074 removed the old onBack: hub access lives in the global
   *  nav only (the rail ← back duplicated its home button). */
  onOpenApp: (id: AppId) => void
}

// Plug-and-play app registry: adding an app = APPS catalog entry (hub card)
// + one line here + its AppView route. The shell below never grows branches.
const APP_COMPONENTS: Record<AppId, ComponentType<AppViewProps>> = {
  notebook: NoteBook,
  chat: NanoChat,
  summary: NanoSummary,
}

const VIEW_TO_APP: Partial<Record<AppView, AppId>> = {
  notebook: 'notebook',
  chat: 'chat',
  summary: 'summary',
}

function AppRow({ app, index, onOpen }: { app: AppInfo; index: number; onOpen: (id: AppId) => void }) {
  return (
    <button type="button" className="app-row" onClick={() => onOpen(app.id)} aria-label={`Open ${app.title}`}>
      <span className="app-row-num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <span className="app-row-icon" aria-hidden="true"><AppIcon id={app.id} fallback={app.icon} /></span>
      <span className="app-row-text">
        <span className="app-row-title" style={{ display: 'block' }}>{app.title}</span>
        <span className="app-row-desc" style={{ display: 'block' }}>{app.desc}</span>
        {app.why && <span className="app-row-why" style={{ display: 'block' }}>{app.why}</span>}
      </span>
      <span className="app-row-open">open <ArrowUpRight size={16} aria-hidden="true" /></span>
    </button>
  )
}

function Home({ onExplore, onOpenApp }: { onExplore: () => void; onOpenApp: (id: AppId) => void }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="home home-single"
      {...fade(reduced)}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="hub-hero">
        <p className="hub-kicker">on this device · no account · yours</p>
        <h1 className="hub-title">
          your private memory that <em>quietly grows</em> with you.
        </h1>
        <p className="hub-sub">
          clip a link, ask a question, or talk it out — nano remembers it here, and only here.
        </p>
        <div className="waveform waveform-hero" aria-hidden="true">
          <span /><span /><span /><span /><span /><span /><span />
        </div>
        <div className="hub-ctas">
          <Button variant="contained" size="large" onClick={onExplore} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
            explore apps
          </Button>
          <Button variant="outlined" size="large" onClick={() => onOpenApp('notebook')}>
            open notebook
          </Button>
        </div>
      </section>

      <section aria-label="Your apps preview">
        <div className="app-index" style={{ marginTop: 8 }}>
          {APPS.map((app, i) => (
            <AppRow key={app.id} app={app} index={i} onOpen={onOpenApp} />
          ))}
        </div>
        <p className="hub-foot">
          <span>notes, chats and recordings stay in this browser.</span>
          <span aria-hidden="true">·</span>
          <span>pick a model in settings to begin.</span>
        </p>
      </section>
    </motion.div>
  )
}

function ExploreApps({
  onBack,
  onOpenApp,
}: {
  onBack: () => void
  onOpenApp: (id: AppId) => void
}) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="home clean-home"
      {...fade(reduced)}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="apps-section" style={{ paddingTop: 28 }}>
        <div className="section-head section-head-row">
          <div>
            <h2>your apps</h2>
            <p className="section-sub">start with today. more arrive slowly.</p>
          </div>
          <Button variant="outlined" onClick={onBack}>← back</Button>
        </div>
        <div className="app-index">
          {APPS.map((app, i) => (
            <AppRow key={app.id} app={app} index={i} onOpen={onOpenApp} />
          ))}
        </div>
        <p className="hub-foot">
          <span>everything runs on this device — nothing to sign up for.</span>
        </p>
      </section>
    </motion.div>
  )
}

/** CRIT-002 — calm placeholder while an app's chunk loads on demand. */
function AppLoadingFallback({ title }: { title: string }) {
  return (
    <div className="home model-gate" style={{ paddingTop: 36 }}>
      <Paper variant="outlined" elevation={0} className="model-gate-panel g-panel" sx={{ borderRadius: '20px' }} role="status" aria-label={`opening ${title}`}>
        <Typography color="text.secondary" sx={{ fontSize: 16, lineHeight: 1.65 }}>
          opening {title.toLowerCase()}…
        </Typography>
      </Paper>
    </div>
  )
}

function ModelGate({ onChooseModel, onBack }: { onChooseModel: () => void; onBack: () => void }) {
  return (
    <motion.div className="home model-gate" initial={{ opacity: 1, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }} style={{ paddingTop: 36 }}>
      <Paper variant="outlined" elevation={0} className="model-gate-panel g-panel" sx={{ borderRadius: '20px' }}>
        <p className="hub-kicker" style={{ marginBottom: 14 }}>one step first</p>
        <Typography component="h1" sx={{ fontFamily: "'Fraunces', Georgia, serif", fontSize: 'clamp(30px, 6vw, 40px)', fontWeight: 500, letterSpacing: '-0.015em', lineHeight: 1.15, mb: 1.75 }}>
          first, choose your model
        </Typography>
        <Typography color="text.secondary" sx={{ fontSize: 16, lineHeight: 1.65, mb: 3.5, maxWidth: 480 }}>
          your apps need a model to think with. pick one in settings — we test it once, then you&apos;re in.
        </Typography>
        <Box sx={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Button variant="contained" size="large" onClick={onChooseModel} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
            choose a model
          </Button>
          <Button variant="outlined" size="large" onClick={onBack}>← back</Button>
        </Box>
      </Paper>
    </motion.div>
  )
}

function loadSelectedModelId(): string | null {
  try {
    return getContainer().modelService.getSelectedModelId()
  } catch {
    return null
  }
}

export default function App() {
  const [view, setView] = useState<AppView>(() => resolveViewFromHash(typeof window !== 'undefined' ? location.hash : ''))
  const [selectedModelId, setSelectedModelId] = useState<string | null>(loadSelectedModelId)

  useEffect(() => {
    const onHash = () => setView(resolveViewFromHash(location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // CRIT-030 — cross-tab sync: a settings write in another tab fires
  // `storage` here (never in the writer tab). Re-read the shell prefs
  // through their ports (keys stay in adapters); unchanged values bail
  // out of render, so unrelated data writes cost nothing.
  useEffect(() => {
    const onStorage = () => {
      setSelectedModelId(loadSelectedModelId())
      try {
        setNavPosition(getContainer().navPrefs.load())
      } catch { /* keep current placement */ }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const goHome = useCallback(() => {
    setView('home')
    if (location.hash) history.pushState('', document.title, location.pathname + location.search)
  }, [])
  const goExplore = useCallback(() => {
    setView('apps')
    if (location.hash !== viewToHash('apps')) location.hash = viewToHash('apps')
  }, [])
  const goSettings = useCallback(() => {
    setView('settings')
    if (location.hash !== viewToHash('settings')) location.hash = viewToHash('settings')
  }, [])
  const goReports = useCallback(() => {
    setView('reports')
    if (location.hash !== viewToHash('reports')) location.hash = viewToHash('reports')
  }, [])
  const openApp = useCallback((id: AppId) => {
    setView(id)
    if (location.hash !== viewToHash(id)) location.hash = viewToHash(id)
  }, [])
  const handleModelSelected = useCallback((id: string) => {
    setSelectedModelId(id)
  }, [])

  // Global nav bar behaviour (back-office shell): auto-hide on scroll
  // down, return on scroll up; the chevron collapses it manually to a
  // slim strip. Manual state is session-only.
  const [navCollapsed, setNavCollapsed] = useState(false)
  const [navHidden, setNavHidden] = useState(false)
  // Nav bar placement (settings → appearance): left sidebar / top
  // header / bottom bar. Persisted via the navPrefs port.
  const [navPosition, setNavPosition] = useState<NavPosition>(() => getContainer().navPrefs.load())
  const changeNavPosition = useCallback((pos: NavPosition) => {
    getContainer().navPrefs.save(pos)
    setNavPosition(pos)
    setNavHidden(false)
  }, [])
  const lastScrollY = useRef(0)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      if (y > lastScrollY.current + 4 && y > 140) setNavHidden(true)
      else if (y < lastScrollY.current - 4) setNavHidden(false)
      lastScrollY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => { setNavHidden(false) }, [view])

  const isHubView = view === 'home' || view === 'apps' || view === 'settings' || view === 'reports'
  // Gate: no tested model selected yet → apps ask for one instead of opening.
  const activeAppId = VIEW_TO_APP[view]
  const needsModel = !!activeAppId && !selectedModelId
  const ActiveApp = activeAppId ? APP_COMPONENTS[activeAppId] : null
  const reduced = useReducedMotion()
  const viewKey = view

  return (
    <ThemeProvider>
    <ToastProvider>
    <div className={`app-shell pos-${navPosition}${isHubView ? '' : ' app-shell-in-app'}${navCollapsed ? ' nav-collapsed' : ''}${navHidden && !navCollapsed ? ' nav-hidden' : ''}`}>
      {/* Persistent global navigation on every view — hub, settings, and
          inside all three apps. Position is configurable in settings
          (appearance → navigation bar): left sidebar, right sidebar,
          or bottom bar (sidebars become the bottom bar on phones). */}
          {navPosition === 'left' && (
            <aside className={`hub-side${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary navigation">
              <button type="button" className="hub-side-brand" onClick={goHome} aria-label="nano hub home">
                <span className="brand-mark" aria-hidden="true">◈</span>
                {!navCollapsed && <span className="brand-word">nano hub</span>}
              </button>
              <nav className="hub-side-nav" aria-label="primary">
                <button
                  type="button"
                  className={view === 'home' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goHome}
                  aria-label="Go to home"
                  aria-current={view === 'home' ? 'page' : undefined}
                >
                  <HomeIcon size={19} aria-hidden="true" />
                  {!navCollapsed && <span>home</span>}
                </button>
                {APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className={view === app.id ? 'hub-side-btn is-active' : 'hub-side-btn'}
                    onClick={() => openApp(app.id)}
                    aria-label={`Go to ${app.title}`}
                    aria-current={view === app.id ? 'page' : undefined}
                  >
                    <AppIcon id={app.id} fallback={app.icon} />
                    {!navCollapsed && <span>{app.id}</span>}
                  </button>
                ))}
                <button
                  type="button"
                  className={view === 'reports' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goReports}
                  aria-label="Go to reports"
                  aria-current={view === 'reports' ? 'page' : undefined}
                >
                  <ChartColumn size={19} aria-hidden="true" />
                  {!navCollapsed && <span>reports</span>}
                </button>
              </nav>
              <div className="hub-side-foot">
                <button
                  type="button"
                  className={view === 'settings' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goSettings}
                  aria-label="Settings"
                  aria-current={view === 'settings' ? 'page' : undefined}
                >
                  <SettingsIcon size={19} aria-hidden="true" />
                  {!navCollapsed && <span>settings</span>}
                </button>
                <button
                  type="button"
                  className="hub-side-btn"
                  onClick={() => setNavCollapsed((v) => !v)}
                  aria-expanded={!navCollapsed}
                  aria-label={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                  title={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                >
                  {navCollapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}
                  {!navCollapsed && <span>collapse</span>}
                </button>
              </div>
            </aside>
          )}
          {navPosition === 'right' && (
            <aside className={`hub-side is-right${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary navigation">
              <button type="button" className="hub-side-brand" onClick={goHome} aria-label="nano hub home">
                <span className="brand-mark" aria-hidden="true">◈</span>
                {!navCollapsed && <span className="brand-word">nano hub</span>}
              </button>
              <nav className="hub-side-nav" aria-label="primary">
                <button
                  type="button"
                  className={view === 'home' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goHome}
                  aria-label="Go to home"
                  aria-current={view === 'home' ? 'page' : undefined}
                >
                  <HomeIcon size={19} aria-hidden="true" />
                  {!navCollapsed && <span>home</span>}
                </button>
                {APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className={view === app.id ? 'hub-side-btn is-active' : 'hub-side-btn'}
                    onClick={() => openApp(app.id)}
                    aria-label={`Go to ${app.title}`}
                    aria-current={view === app.id ? 'page' : undefined}
                  >
                    <AppIcon id={app.id} fallback={app.icon} />
                    {!navCollapsed && <span>{app.id}</span>}
                  </button>
                ))}
                <button
                  type="button"
                  className={view === 'reports' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goReports}
                  aria-label="Go to reports"
                  aria-current={view === 'reports' ? 'page' : undefined}
                >
                  <ChartColumn size={19} aria-hidden="true" />
                  {!navCollapsed && <span>reports</span>}
                </button>
              </nav>
              <div className="hub-side-foot">
                <button
                  type="button"
                  className={view === 'settings' ? 'hub-side-btn is-active' : 'hub-side-btn'}
                  onClick={goSettings}
                  aria-label="Settings"
                  aria-current={view === 'settings' ? 'page' : undefined}
                >
                  <SettingsIcon size={19} aria-hidden="true" />
                  {!navCollapsed && <span>settings</span>}
                </button>
                <button
                  type="button"
                  className="hub-side-btn"
                  onClick={() => setNavCollapsed((v) => !v)}
                  aria-expanded={!navCollapsed}
                  aria-label={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                  title={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                >
                  {navCollapsed ? <PanelRightOpen size={19} aria-hidden="true" /> : <PanelRightClose size={19} aria-hidden="true" />}
                  {!navCollapsed && <span>collapse</span>}
                </button>
              </div>
            </aside>
          )}
            <nav className={`hub-bottom${navCollapsed ? ' is-collapsed' : ''}`} aria-label="primary">
              <button type="button" className="hub-bottom-brand" onClick={goHome} aria-label="nano hub home">
                <span className="brand-mark" aria-hidden="true">◈</span>
              </button>
              <span className="hub-bottom-current" aria-hidden="true">{view}</span>
              <div className="hub-bottom-items">
                <button
                  type="button"
                  className={view === 'home' ? 'hub-bottom-btn is-active' : 'hub-bottom-btn'}
                  onClick={goHome}
                  aria-label="Go to home"
                  aria-current={view === 'home' ? 'page' : undefined}
                >
                  <HomeIcon size={20} aria-hidden="true" />
                  <span>home</span>
                </button>
                {APPS.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    className={view === app.id ? 'hub-bottom-btn is-active' : 'hub-bottom-btn'}
                    onClick={() => openApp(app.id)}
                    aria-label={`Go to ${app.title}`}
                    aria-current={view === app.id ? 'page' : undefined}
                  >
                    <AppIcon id={app.id} fallback={app.icon} />
                    <span>{app.id}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className={view === 'reports' ? 'hub-bottom-btn is-active' : 'hub-bottom-btn'}
                  onClick={goReports}
                  aria-label="Go to reports"
                  aria-current={view === 'reports' ? 'page' : undefined}
                >
                  <ChartColumn size={20} aria-hidden="true" />
                  <span>reports</span>
                </button>
              </div>
              <div className="hub-bottom-actions">
                {!navCollapsed && <SettingsButton onClick={goSettings} active={view === 'settings'} />}
                <button
                  type="button"
                  className="hub-nav-toggle"
                  onClick={() => setNavCollapsed((v) => !v)}
                  aria-expanded={!navCollapsed}
                  aria-label={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                  title={navCollapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
                >
                  {navCollapsed ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                </button>
              </div>
            </nav>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={viewKey}
          initial={reduced ? false : { opacity: 1, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 1 } : { opacity: 1, y: -4 }}
          transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ display: 'contents' }}
        >
          <ErrorBoundary resetKey={viewKey} onBackToHub={goHome}>
          {view === 'home' && <Home onExplore={goExplore} onOpenApp={openApp} />}
          {view === 'apps' && <ExploreApps onBack={goHome} onOpenApp={openApp} />}
          {view === 'reports' && <ReportsPage />}
          {view === 'settings' && <SettingsPage onOpenApps={goExplore} onModelSelected={handleModelSelected} navPosition={navPosition} onNavPositionChange={changeNavPosition} />}
          {ActiveApp && (needsModel ? <ModelGate onChooseModel={goSettings} onBack={goHome} /> : (
            <Suspense fallback={<AppLoadingFallback title={APPS.find((a) => a.id === activeAppId)?.title ?? 'your app'} />}>
              <ActiveApp onOpenApp={openApp} />
            </Suspense>
          ))}
          </ErrorBoundary>
        </motion.div>
      </AnimatePresence>
    </div>
    </ToastProvider>
    </ThemeProvider>
  )
}
