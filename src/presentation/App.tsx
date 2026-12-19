import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { Button, Typography } from '@mui/material'
import { ArrowRight } from 'lucide-react'
// CRIT-002 — app views load on demand so the shell chunk stays small and
// each app ships as its own chunk (the obfuscator handles every dist asset).
const NoteBook = lazy(() => import('./apps/NoteBook'))
const NanoChat = lazy(() => import('./apps/NanoChat'))
const NanoSummary = lazy(() => import('./apps/NanoSummary'))
const NanoExport = lazy(() => import('./apps/NanoExport'))
import AppIndexList from './components/AppIndexList'
import ActionBar from './components/ActionBar'
import GlobalNav from './components/GlobalNav'
import { AutoListenProvider } from './components/AutoListenProvider'
import StatusBanner from './components/StatusBanner'
import { PageContainer, PageHeader, SurfaceCard } from './components/Surface'
import { ToastProvider } from './components/Toast'
import { ThemeProvider } from './components/ThemeProvider'
import { ErrorBoundary } from './components/ErrorBoundary'
import SettingsPage from './SettingsPage'
import ReportsPage from './ReportsPage'
import { getContainer } from '../application/container'
import { useInstallPrompt } from '../application/hooks/useInstallPrompt'
import { useStorageSync } from '../application/hooks/useStorageSync'
import { APPS, type AppId } from '../domain/entities/AppConfig'
import { viewToHash, resolveViewFromHash, type AppView } from '../application/router'
import type { NavPosition } from '../domain/ports/INavPreferences'

const fade = (reduced: boolean | null) =>
  reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: 0 } }
    : { initial: { opacity: 1, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: -6 } }

export interface AppViewProps {
  /** CRIT-021 — cross-app navigation goes through the shell that owns
   *  routing (atomic setView + hash), never pushState/synthetic events. */
  onOpenApp: (id: AppId) => void
}

// Plug-and-play app registry: adding an app = APPS catalog entry (hub card)
// + one line here + its AppView route. The shell below never grows branches.
const APP_COMPONENTS: Record<AppId, ComponentType<AppViewProps>> = {
  notebook: NoteBook,
  chat: NanoChat,
  summary: NanoSummary,
  export: NanoExport,
}

const VIEW_TO_APP: Partial<Record<AppView, AppId>> = {
  notebook: 'notebook',
  chat: 'chat',
  summary: 'summary',
  export: 'export',
}

function Home({ onExplore, onOpenApp }: { onExplore: () => void; onOpenApp: (id: AppId) => void }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      {...fade(reduced)}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer>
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
          <ActionBar className="hub-ctas">
            <Button variant="contained" size="large" onClick={onExplore} endIcon={<ArrowRight size={16} aria-hidden="true" />}>
              explore apps
            </Button>
            <Button variant="outlined" size="large" onClick={() => onOpenApp('notebook')}>
              open notebook
            </Button>
          </ActionBar>
        </section>

        <p className="hub-foot">
          <span>notes, chats, recordings and exports stay in this browser.</span>
          <span aria-hidden="true">·</span>
          <span>pick a model in settings to begin.</span>
        </p>
      </PageContainer>
    </motion.div>
  )
}

function ExploreApps({ onOpenApp }: { onOpenApp: (id: AppId) => void }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      {...fade(reduced)}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer>
        <PageHeader
          headingAs="h1"
          kicker="your apps"
          title="your apps"
          subtitle="start with today. more arrive slowly."
        />
        <AppIndexList onOpenApp={onOpenApp} ariaLabel="Your apps" />
        <p className="hub-foot">
          <span>everything stays on this device — nothing to sign up for.</span>
        </p>
      </PageContainer>
    </motion.div>
  )
}

/** CRIT-002 — calm placeholder while an app's chunk loads on demand. */
function AppLoadingFallback({ title }: { title: string }) {
  return (
    <PageContainer className="model-gate">
      <SurfaceCard className="model-gate-panel" role="status" aria-label={`opening ${title}`}>
        <Typography color="text.secondary" sx={{ fontSize: 16, lineHeight: 1.65 }}>
          opening {title.toLowerCase()}…
        </Typography>
      </SurfaceCard>
    </PageContainer>
  )
}

/** CRIT-008 + CRIT-097 — gate offers the offline-basics test inline. */
function ModelGate({ onChooseModel, onModelSelected }: { onChooseModel: () => void; onModelSelected: (id: string) => void }) {
  const [testing, setTesting] = useState(false)
  const [detail, setDetail] = useState('')
  const tryOfflineInline = async () => {
    if (testing) return
    setTesting(true)
    setDetail('')
    try {
      const res = await getContainer().modelService.testAndSelect('offline-basics')
      if (res.selectedModelId) onModelSelected(res.selectedModelId)
      else setDetail(res.detail)
    } catch {
      setDetail('that test could not run. open settings to pick a model.')
    } finally {
      setTesting(false)
    }
  }
  return (
    <motion.div
      initial={{ opacity: 1, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <PageContainer className="model-gate">
        <SurfaceCard className="model-gate-panel">
          <PageHeader
            kicker="one step first"
            headingAs="h1"
            title="first, choose your model"
            subtitle="your apps need a model to think with. start now with offline basics, or pick smollm2 mini, qwen, or built-in browser ai in settings."
          />
          {detail && <StatusBanner tone="error">{detail}</StatusBanner>}
          <ActionBar>
            <Button
              variant="contained"
              size="large"
              onClick={() => void tryOfflineInline()}
              disabled={testing}
              endIcon={<ArrowRight size={16} aria-hidden="true" />}
            >
              {testing ? 'testing offline basics…' : 'use offline basics'}
            </Button>
            <Button variant="outlined" size="large" onClick={onChooseModel}>
              choose in settings
            </Button>
          </ActionBar>
        </SurfaceCard>
      </PageContainer>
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

  // CRIT-030 / CRIT-058 — cross-tab sync via shared storage hook.
  useStorageSync(() => {
    setSelectedModelId(loadSelectedModelId())
    try {
      setNavPosition(getContainer().navPrefs.load())
    } catch { /* keep current placement */ }
  })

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

  const [navCollapsed, setNavCollapsed] = useState(false)
  const [navHidden, setNavHidden] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [navPosition, setNavPosition] = useState<NavPosition>(() => getContainer().navPrefs.load())
  const install = useInstallPrompt()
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
  const activeAppId = VIEW_TO_APP[view]
  const needsModel = !!activeAppId && !selectedModelId
  const ActiveApp = activeAppId ? APP_COMPONENTS[activeAppId] : null
  const reduced = useReducedMotion()
  const viewKey = view

  return (
    <ThemeProvider>
      <ToastProvider>
        <AutoListenProvider onOpenSummary={() => openApp('summary')}>
        <div className={`app-shell pos-${navPosition}${isHubView ? '' : ' app-shell-in-app'}${navCollapsed ? ' nav-collapsed' : ''}${navHidden && !navCollapsed && !drawerOpen ? ' nav-hidden' : ''}`}>
          <GlobalNav
            view={view}
            navPosition={navPosition}
            navCollapsed={navCollapsed}
            onToggleCollapse={() => setNavCollapsed((v) => !v)}
            onHome={goHome}
            onExplore={goExplore}
            onOpenApp={openApp}
            onReports={goReports}
            onSettings={goSettings}
            canInstall={install.canInstall}
            onInstall={() => { void install.promptInstall() }}
            onDrawerOpenChange={setDrawerOpen}
          />
          {(!install.isOnline || install.updateAvailable) && (
            <div className="app-status-strip" role="status" aria-live="polite">
              <span>
                {!install.isOnline
                  ? 'you are offline — notes and recordings still save on this device.'
                  : 'a new version of nano hub is ready.'}
              </span>
              {install.updateAvailable && (
                <Button size="small" variant="contained" onClick={install.applyUpdate}>
                  Reload
                </Button>
              )}
            </div>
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
              <ErrorBoundary resetKey={viewKey} onBackToHub={goHome}>
                {view === 'home' && <Home onExplore={goExplore} onOpenApp={openApp} />}
                {view === 'apps' && <ExploreApps onOpenApp={openApp} />}
                {view === 'reports' && <ReportsPage />}
                {view === 'settings' && (
                  <SettingsPage
                    onOpenApps={goExplore}
                    onModelSelected={handleModelSelected}
                    navPosition={navPosition}
                    onNavPositionChange={changeNavPosition}
                    installState={install}
                  />
                )}
                {ActiveApp && (
                  needsModel ? (
                    <ModelGate onChooseModel={goSettings} onModelSelected={handleModelSelected} />
                  ) : (
                    <Suspense fallback={<AppLoadingFallback title={APPS.find((a) => a.id === activeAppId)?.title ?? 'your app'} />}>
                      <ActiveApp onOpenApp={openApp} />
                    </Suspense>
                  )
                )}
              </ErrorBoundary>
            </motion.div>
          </AnimatePresence>
        </div>
        </AutoListenProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}
