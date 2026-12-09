import { useCallback, useEffect, useState } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { ArrowRight, Home as HomeIcon, LayoutGrid } from 'lucide-react'
import NoteBook from './apps/NoteBook'
import NanoChat from './apps/NanoChat'
import NanoPlanner from './apps/NanoPlanner'
import NanoAgent from './apps/NanoAgent'
import NanoSummary from './apps/NanoSummary'
import AppIcon from './components/AppIcon'
import { APPS } from '../domain/entities/AppConfig'
import { viewToHash, resolveViewFromHash, type AppView } from '../application/router'

const fade = (reduced: boolean | null) =>
  reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: 0 } }
    : { initial: { opacity: 1, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 1, y: -6 } }

function Home({ onExplore }: { onExplore: () => void }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      className="home home-single"
      {...fade(reduced)}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="hero-single">
        <div className="hero-card">
          <div className="mark" aria-hidden="true">◈</div>
          <h1>nano hub</h1>
          <p className="single-line">your private memory that quietly grows with you.</p>
          <motion.button
            className="btn btn-primary btn-xl btn-pill"
            onClick={onExplore}
            whileTap={reduced ? undefined : { scale: 0.98 }}
          >
            explore apps
            <ArrowRight size={16} aria-hidden="true" />
          </motion.button>
        </div>
      </section>
    </motion.div>
  )
}

function ExploreApps({
  onBack,
  onOpenNoteBook,
  onOpenChat,
  onOpenPlanner,
  onOpenAgent,
  onOpenSummary,
}: {
  onBack: () => void
  onOpenNoteBook: () => void
  onOpenChat: () => void
  onOpenPlanner: () => void
  onOpenAgent: () => void
  onOpenSummary: () => void
}) {
  const reduced = useReducedMotion()
  const notebook = APPS.find((a) => a.id === 'notebook')!
  const chat = APPS.find((a) => a.id === 'chat')!
  const planner = APPS.find((a) => a.id === 'planner')!
  const agent = APPS.find((a) => a.id === 'agent')!
  const summary = APPS.find((a) => a.id === 'summary')!
  const cards = [
    { app: notebook, open: onOpenNoteBook },
    { app: chat, open: onOpenChat },
    { app: planner, open: onOpenPlanner },
    { app: agent, open: onOpenAgent },
    { app: summary, open: onOpenSummary },
  ]
  return (
    <motion.div
      className="home clean-home"
      {...fade(reduced)}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <section className="apps-section">
        <div className="section-head section-head-row">
          <h2>your apps</h2>
          <button className="btn btn-ghost btn-pill" onClick={onBack}>← back</button>
        </div>
        <div className="apps-grid apps-grid-5">
          {cards.map(({ app, open }, i) => (
            <motion.article
              key={app.id}
              className="app-card app-live"
              onClick={open}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open() } }}
              tabIndex={0}
              role="button"
              aria-label={`Open ${app.title}`}
              initial={reduced ? false : { opacity: 1, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: reduced ? 0 : i * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
              whileTap={reduced ? undefined : { scale: 0.99 }}
            >
              <div className="app-top">
                <span className="app-icon"><AppIcon id={app.id} fallback={app.icon} /></span>
                <span className="tag">open</span>
              </div>
              <h3>{app.title}</h3><p>{app.desc}</p><p className="app-why">{app.why}</p>
              <span className="app-cta">open <ArrowRight size={14} aria-hidden="true" /></span>
            </motion.article>
          ))}
        </div>
      </section>
    </motion.div>
  )
}

export default function App() {
  const [view, setView] = useState<AppView>(() => resolveViewFromHash(typeof window !== 'undefined' ? location.hash : ''))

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
  const openNoteBook = useCallback(() => {
    setView('notebook')
    if (location.hash !== viewToHash('notebook')) location.hash = viewToHash('notebook')
  }, [])
  const openChat = useCallback(() => {
    setView('chat')
    if (location.hash !== viewToHash('chat')) location.hash = viewToHash('chat')
  }, [])
  const openPlanner = useCallback(() => {
    setView('planner')
    if (location.hash !== viewToHash('planner')) location.hash = viewToHash('planner')
  }, [])
  const openAgent = useCallback(() => {
    setView('agent')
    if (location.hash !== viewToHash('agent')) location.hash = viewToHash('agent')
  }, [])
  const openSummary = useCallback(() => {
    setView('summary')
    if (location.hash !== viewToHash('summary')) location.hash = viewToHash('summary')
  }, [])

  const isHubView = view === 'home' || view === 'apps'
  const reduced = useReducedMotion()
  const viewKey = view

  return (
    <div className="app-shell">
      {isHubView && (
        <>
          <header className="topbar topbar-minimal">
            <button className="brand" onClick={goHome} aria-label="nano hub home">
              <span className="brand-mark brand-mark-round">◈</span> nano hub
            </button>
            <nav className="top-nav top-nav-simple" aria-label="primary">
              <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome} aria-current={view === 'home' ? 'page' : undefined}>
                <HomeIcon size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 4 }} />home
              </button>
              <button className={view === 'apps' ? 'nav-active' : ''} onClick={goExplore} aria-current={view === 'apps' ? 'page' : undefined}>
                <LayoutGrid size={14} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 4 }} />apps
              </button>
            </nav>
          </header>
          <nav className="bottom-nav" aria-label="primary">
            <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome} aria-current={view === 'home' ? 'page' : undefined}>
              <HomeIcon size={16} aria-hidden="true" /> home
            </button>
            <button className={view === 'apps' ? 'nav-active' : ''} onClick={goExplore} aria-current={view === 'apps' ? 'page' : undefined}>
              <LayoutGrid size={16} aria-hidden="true" /> apps
            </button>
          </nav>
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
          {view === 'apps' && <ExploreApps onBack={goHome} onOpenNoteBook={openNoteBook} onOpenChat={openChat} onOpenPlanner={openPlanner} onOpenAgent={openAgent} onOpenSummary={openSummary} />}
          {view === 'notebook' && <NoteBook onBack={goHome} />}
          {view === 'chat' && <NanoChat onBack={goHome} />}
          {view === 'planner' && <NanoPlanner onBack={goHome} />}
          {view === 'agent' && <NanoAgent onBack={goHome} />}
          {view === 'summary' && <NanoSummary onBack={goHome} />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
