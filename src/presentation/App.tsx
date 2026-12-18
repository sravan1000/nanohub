import { useCallback, useEffect, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { BottomNavigation, BottomNavigationAction, Box, Button, Paper, Typography } from '@mui/material'
import { ArrowRight, ArrowUpRight, Home as HomeIcon, LayoutGrid } from 'lucide-react'
import NoteBook from './apps/NoteBook'
import NanoChat from './apps/NanoChat'
import NanoSummary from './apps/NanoSummary'
import AppIcon from './components/AppIcon'
import { ToastProvider } from './components/Toast'
import { ThemeProvider } from './components/ThemeProvider'
import SettingsButton from './components/SettingsButton'
import SettingsPage from './SettingsPage'
import { getContainer } from '../application/container'
import { APPS, type AppId, type AppInfo } from '../domain/entities/AppConfig'
import { viewToHash, resolveViewFromHash, type AppView } from '../application/router'

const fade = (reduced: boolean | null) =>
  reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: 0 } }
    : { initial: { opacity: 1, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: -6 } }

export interface AppViewProps {
  onBack: () => void
  onOpenSettings: () => void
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
  const openApp = useCallback((id: AppId) => {
    setView(id)
    if (location.hash !== viewToHash(id)) location.hash = viewToHash(id)
  }, [])
  const handleModelSelected = useCallback((id: string) => {
    setSelectedModelId(id)
  }, [])

  const isHubView = view === 'home' || view === 'apps' || view === 'settings'
  // Gate: no tested model selected yet → apps ask for one instead of opening.
  const activeAppId = VIEW_TO_APP[view]
  const needsModel = !!activeAppId && !selectedModelId
  const ActiveApp = activeAppId ? APP_COMPONENTS[activeAppId] : null
  const reduced = useReducedMotion()
  const viewKey = view

  return (
    <ThemeProvider>
    <ToastProvider>
    <div className="app-shell">
      {isHubView && (
        <>
          <header className="hub-bar">
            <div className="hub-bar-inner">
              <span className="brand-mark" aria-hidden="true">◈</span>
              <button type="button" className="brand-word" onClick={goHome} aria-label="nano hub home">
                nano hub
              </button>
              <Box sx={{ flex: 1 }} />
              <div className="topbar-actions">
                <nav className="hub-nav" aria-label="primary">
                  <button
                    type="button"
                    className={view === 'home' ? 'hub-nav-btn is-current' : 'hub-nav-btn'}
                    onClick={goHome}
                    aria-current={view === 'home' ? 'page' : undefined}
                  >
                    home
                  </button>
                  <button
                    type="button"
                    className={view === 'apps' ? 'hub-nav-btn is-current' : 'hub-nav-btn'}
                    onClick={goExplore}
                    aria-current={view === 'apps' ? 'page' : undefined}
                  >
                    apps
                  </button>
                </nav>
                <SettingsButton onClick={goSettings} active={view === 'settings'} />
              </div>
            </div>
          </header>
          <BottomNavigation
            showLabels
            value={view === 'settings' ? 'apps' : view}
            onChange={(_, v) => { if (v === 'home') goHome(); else if (v === 'apps') goExplore() }}
            sx={{
              display: { xs: 'flex', md: 'none' },
              position: 'fixed', left: 12, right: 12, bottom: 'calc(10px + env(safe-area-inset-bottom))',
              zIndex: 40, borderRadius: '18px', border: '1px solid', borderColor: 'divider',
              boxShadow: 3, bgcolor: 'background.paper', height: 64,
            }}
          >
            <BottomNavigationAction value="home" label="home" icon={<HomeIcon size={20} aria-hidden="true" />} {...(view === 'home' ? { 'aria-current': 'page' as const } : {})} />
            <BottomNavigationAction value="apps" label="apps" icon={<LayoutGrid size={20} aria-hidden="true" />} {...(view === 'apps' ? { 'aria-current': 'page' as const } : {})} />
          </BottomNavigation>
        </>
      )}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={viewKey}
          initial={reduced ? false : { opacity: 1, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? { opacity: 1 } : { opacity: 1, y: -4 }}
          transition={{ duration: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
          style={{ display: 'contents' }}
        >
          {view === 'home' && <Home onExplore={goExplore} onOpenApp={openApp} />}
          {view === 'apps' && <ExploreApps onBack={goHome} onOpenApp={openApp} />}
          {view === 'settings' && <SettingsPage onBack={goHome} onOpenApps={goExplore} onModelSelected={handleModelSelected} />}
          {ActiveApp && (needsModel ? <ModelGate onChooseModel={goSettings} onBack={goHome} /> : <ActiveApp onBack={goHome} onOpenSettings={goSettings} />)}
        </motion.div>
      </AnimatePresence>
    </div>
    </ToastProvider>
    </ThemeProvider>
  )
}
