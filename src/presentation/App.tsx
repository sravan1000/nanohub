import { useCallback, useEffect, useState } from 'react'
import NoteBook from './apps/NoteBook'
import NanoChat from './apps/NanoChat'
import NanoPlanner from './apps/NanoPlanner'
import NanoAgent from './apps/NanoAgent'
import NanoSummary from './apps/NanoSummary'
import { APPS } from '../domain/entities/AppConfig'
import { viewToHash, resolveViewFromHash, type AppView } from '../application/router'

function Home({ onExplore }: { onExplore: () => void }) {
  return (
    <div className="home home-single">
      <section className="hero-single">
        <div className="hero-card">
          <div className="mark">◈</div>
          <h1>nano hub</h1>
          <p className="single-line">your private memory that quietly grows with you.</p>
          <button className="btn btn-primary btn-xl btn-pill" onClick={onExplore}>
            explore apps
          </button>
        </div>
      </section>
    </div>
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
  const notebook = APPS.find((a) => a.id === 'notebook')!
  const chat = APPS.find((a) => a.id === 'chat')!
  const planner = APPS.find((a) => a.id === 'planner')!
  const agent = APPS.find((a) => a.id === 'agent')!
  const summary = APPS.find((a) => a.id === 'summary')!
  return (
    <div className="home clean-home">
      <section className="apps-section">
        <div className="section-head section-head-row">
          <h2>your apps</h2>
          <button className="btn btn-ghost btn-pill" onClick={onBack}>← back</button>
        </div>
        <div className="apps-grid apps-grid-5">
          <article className="app-card app-live" onClick={onOpenNoteBook}>
            <div className="app-top"><span className="app-icon">{notebook.icon}</span><span className="tag">open</span></div>
            <h3>{notebook.title}</h3><p>{notebook.desc}</p><p className="app-why">{notebook.why}</p><span className="app-cta">open →</span>
          </article>
          <article className="app-card app-live" onClick={onOpenChat}>
            <div className="app-top"><span className="app-icon">{chat.icon}</span><span className="tag">open</span></div>
            <h3>{chat.title}</h3><p>{chat.desc}</p><p className="app-why">{chat.why}</p><span className="app-cta">open →</span>
          </article>
          <article className="app-card app-live" onClick={onOpenPlanner}>
            <div className="app-top"><span className="app-icon">{planner.icon}</span><span className="tag">open</span></div>
            <h3>{planner.title}</h3><p>{planner.desc}</p><p className="app-why">{planner.why}</p><span className="app-cta">open →</span>
          </article>
          <article className="app-card app-live" onClick={onOpenAgent}>
            <div className="app-top"><span className="app-icon">{agent.icon}</span><span className="tag">open</span></div>
            <h3>{agent.title}</h3><p>{agent.desc}</p><p className="app-why">{agent.why}</p><span className="app-cta">open →</span>
          </article>
          <article className="app-card app-live" onClick={onOpenSummary}>
            <div className="app-top"><span className="app-icon">{summary.icon}</span><span className="tag">open</span></div>
            <h3>{summary.title}</h3><p>{summary.desc}</p><p className="app-why">{summary.why}</p><span className="app-cta">open →</span>
          </article>
        </div>
      </section>
    </div>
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

  return (
    <div className="app-shell">
      {isHubView && (
        <header className="topbar topbar-minimal">
          <button className="brand" onClick={goHome}>
            <span className="brand-mark brand-mark-round">◈</span> nano hub
          </button>
          <nav className="top-nav top-nav-simple">
            <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome}>home</button>
            <button className={view === 'apps' ? 'nav-active' : ''} onClick={goExplore}>apps</button>
          </nav>
        </header>
      )}
      {view === 'home' && <Home onExplore={goExplore} />}
      {view === 'apps' && <ExploreApps onBack={goHome} onOpenNoteBook={openNoteBook} onOpenChat={openChat} onOpenPlanner={openPlanner} onOpenAgent={openAgent} onOpenSummary={openSummary} />}
      {view === 'notebook' && <NoteBook onBack={goHome} />}
      {view === 'chat' && <NanoChat onBack={goHome} />}
      {view === 'planner' && <NanoPlanner onBack={goHome} />}
      {view === 'agent' && <NanoAgent onBack={goHome} />}
      {view === 'summary' && <NanoSummary onBack={goHome} />}
    </div>
  )
}
