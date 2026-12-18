import { useCallback, useEffect, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { AppBar, BottomNavigation, BottomNavigationAction, Box, Button, Card, CardActionArea, Chip, Paper, Toolbar, Typography } from '@mui/material'
import { ArrowRight, Home as HomeIcon, LayoutGrid } from 'lucide-react'
import NoteBook from './apps/NoteBook'
import NanoChat from './apps/NanoChat'
import NanoSummary from './apps/NanoSummary'
import AppIcon from './components/AppIcon'
import { ToastProvider } from './components/Toast'
import { ThemeProvider } from './components/ThemeProvider'
import SettingsButton from './components/SettingsButton'
import SettingsPage from './SettingsPage'
import { getContainer } from '../application/container'
import { APPS, type AppId } from '../domain/entities/AppConfig'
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

function Home({ onExplore }: { onExplore: () => void }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="home home-single"
      {...fade(reduced)}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="hero-single">
        <Paper elevation={2} sx={{ borderRadius: '28px', px: 3, py: { xs: 5.5, md: 7 }, pb: { xs: 4.5, md: 6 }, textAlign: 'center' }}>
          <Box
            aria-hidden="true"
            sx={{
              width: 52, height: 52, mx: 'auto', mb: 2, borderRadius: '16px',
              bgcolor: 'primary.main', color: 'primary.contrastText',
              display: 'grid', placeItems: 'center', fontSize: 24,
            }}
          >
            ◈
          </Box>
          <Typography component="h1" sx={{ fontSize: 'clamp(40px, 10vw, 56px)', fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1 }}>
            nano hub
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 'clamp(15px, 3.6vw, 16px)', lineHeight: 1.55, mt: 1.75, mb: 0, mx: 'auto', maxWidth: 430 }}>
            your private memory that quietly grows with you.
          </Typography>
          <div className="waveform waveform-hero" aria-hidden="true">
            <span /><span /><span /><span /><span /><span /><span />
          </div>
          <Button variant="contained" size="large" onClick={onExplore} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
            explore apps
          </Button>
        </Paper>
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
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="apps-section">
        <div className="section-head section-head-row">
          <h2>your apps</h2>
          <Button variant="outlined" onClick={onBack}>← back</Button>
        </div>
        <div className="apps-grid apps-grid-5">
          {APPS.map((app) => (
            <Card key={app.id} variant="outlined" className="app-card app-live" sx={{ borderRadius: '16px', height: '100%' }}>
              <CardActionArea
                onClick={() => onOpenApp(app.id)}
                aria-label={`Open ${app.title}`}
                sx={{ textAlign: 'left', p: 2.25, height: '100%', alignItems: 'stretch' }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="app-icon"><AppIcon id={app.id} fallback={app.icon} /></span>
                  <Chip label="open" size="small" variant="outlined" />
                </Box>
                <Typography variant="h6" component="h3" sx={{ mt: 1.5, mb: 0.75, fontSize: 16, fontWeight: 700, letterSpacing: '-0.01em' }}>{app.title}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.5 }}>{app.desc}</Typography>
                <Typography variant="body2" className="app-why" sx={{ mt: 1.25, fontWeight: 600, lineHeight: 1.45 }}>{app.why}</Typography>
                <Box component="span" className="app-cta" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, mt: 1.75, fontSize: 13, fontWeight: 700 }}>
                  open <ArrowRight size={14} aria-hidden="true" />
                </Box>
              </CardActionArea>
            </Card>
          ))}
        </div>
      </section>
    </motion.div>
  )
}

function ModelGate({ onChooseModel, onBack }: { onChooseModel: () => void; onBack: () => void }) {
  return (
    <motion.div className="home home-single model-gate" initial={{ opacity: 1, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}>
      <section className="hero-single">
        <Paper elevation={2} sx={{ borderRadius: '28px', px: 3, py: { xs: 5.5, md: 7 }, pb: { xs: 4.5, md: 6 }, textAlign: 'center' }}>
          <Box
            aria-hidden="true"
            sx={{
              width: 52, height: 52, mx: 'auto', mb: 2, borderRadius: '16px',
              bgcolor: 'primary.main', color: 'primary.contrastText',
              display: 'grid', placeItems: 'center', fontSize: 24,
            }}
          >
            ◈
          </Box>
          <Typography component="h1" sx={{ fontSize: 'clamp(26px, 6vw, 34px)', fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15 }}>
            first, choose your model
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 'clamp(15px, 3.6vw, 16px)', lineHeight: 1.55, mt: 1.75, mb: 3.5, mx: 'auto', maxWidth: 430 }}>
            your apps need a model to think with. pick one in settings — we test it once, then you&apos;re in.
          </Typography>
          <Button variant="contained" size="large" onClick={onChooseModel} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
            choose a model
          </Button>
          <Box sx={{ mt: 2 }}>
            <Button variant="outlined" onClick={onBack}>← back</Button>
          </Box>
        </Paper>
      </section>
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
          <AppBar
            position="sticky"
            elevation={0}
            sx={{
              top: 12, zIndex: 30, mb: 3,
              bgcolor: 'background.paper', color: 'text.primary',
              border: '1px solid', borderColor: 'divider', borderRadius: '999px', boxShadow: 1,
            }}
          >
            <Toolbar disableGutters sx={{ minHeight: 56, px: 1, gap: 1 }}>
              <Button
                color="inherit"
                onClick={goHome}
                aria-label="nano hub home"
                startIcon={<span className="brand-mark brand-mark-round" aria-hidden="true">◈</span>}
                sx={{ fontWeight: 700, fontSize: 17, letterSpacing: '-0.02em', textTransform: 'none', borderRadius: '999px', px: 1.5 }}
              >
                nano hub
              </Button>
              <Box sx={{ flex: 1 }} />
              <div className="topbar-actions">
                <Box component="nav" aria-label="primary" sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.75 }}>
                  <Button
                    variant={view === 'home' ? 'contained' : 'text'}
                    color={view === 'home' ? 'primary' : 'inherit'}
                    onClick={goHome}
                    aria-current={view === 'home' ? 'page' : undefined}
                    startIcon={<HomeIcon size={14} aria-hidden="true" />}
                    sx={{ borderRadius: '999px' }}
                  >
                    home
                  </Button>
                  <Button
                    variant={view === 'apps' ? 'contained' : 'text'}
                    color={view === 'apps' ? 'primary' : 'inherit'}
                    onClick={goExplore}
                    aria-current={view === 'apps' ? 'page' : undefined}
                    startIcon={<LayoutGrid size={14} aria-hidden="true" />}
                    sx={{ borderRadius: '999px' }}
                  >
                    apps
                  </Button>
                </Box>
                <SettingsButton onClick={goSettings} active={view === 'settings'} />
              </div>
            </Toolbar>
          </AppBar>
          <BottomNavigation
            showLabels
            value={view === 'settings' ? 'apps' : view}
            onChange={(_, v) => { if (v === 'home') goHome(); else if (v === 'apps') goExplore() }}
            sx={{
              display: { xs: 'flex', md: 'none' },
              position: 'fixed', left: 12, right: 12, bottom: 'calc(10px + env(safe-area-inset-bottom))',
              zIndex: 30, borderRadius: '999px', border: '1px solid', borderColor: 'divider',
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
          {view === 'home' && <Home onExplore={goExplore} />}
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
