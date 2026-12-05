import { useCallback, useEffect, useState } from 'react'
import Day1Journal from './apps/Day1Journal'
import Day2Chat from './apps/Day2Chat'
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
  onOpenDay1,
  onOpenDay2,
}: {
  onBack: () => void
  onOpenDay1: () => void
  onOpenDay2: () => void
}) {
  return (
    <div className="home">
      <section className="apps-section page-enter">
        <div className="section-head section-head-row">
          <div>
            <h2>your apps</h2>
            <p className="muted">start with today. more arrive slowly.</p>
          </div>
          <button className="btn btn-ghost btn-pill" onClick={onBack}>← back</button>
        </div>
        <div className="apps-grid">
          {APPS.map((app) => {
            const onClick = app.day === 1 ? onOpenDay1 : app.day === 2 ? onOpenDay2 : undefined
            return (
              <article
                key={app.id}
                className={`app-card ${app.status === 'live' ? 'app-live' : 'app-soon'}`}
                onClick={onClick}
              >
                <div className="app-top">
                  <span className="app-icon">{app.icon}</span>
                  <span className="tag">{app.status === 'live' ? (app.day <= 2 ? 'today' : `day ${app.day}`) : 'soon'}</span>
                </div>
                <h3>{app.title}</h3>
                <p>{app.desc}</p>
                {app.why && <p className="app-why">{app.why}</p>}
                {app.status === 'live' ? <span className="app-cta">open →</span> : <span className="app-locked">tap ⓘ to learn more</span>}
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<AppView>(() => resolveViewFromHash(typeof window !== 'undefined' ? location.hash : ''))

  useEffect(() => {
    const onHash = () => {
      setView(resolveViewFromHash(location.hash))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const goHome = useCallback(() => {
    setView('home')
    const target = viewToHash('home')
    if (location.hash) {
      history.pushState('', document.title, location.pathname + location.search)
    } else if (target) {
      location.hash = target
    }
  }, [])

  const goExplore = useCallback(() => {
    setView('apps')
    if (location.hash !== viewToHash('apps')) location.hash = viewToHash('apps')
  }, [])

  const openDay1 = useCallback(() => {
    setView('day1')
    if (location.hash !== viewToHash('day1')) location.hash = viewToHash('day1')
  }, [])

  const openDay2 = useCallback(() => {
    setView('day2')
    if (location.hash !== viewToHash('day2')) location.hash = viewToHash('day2')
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
      {view === 'apps' && <ExploreApps onBack={goHome} onOpenDay1={openDay1} onOpenDay2={openDay2} />}
      {view === 'day1' && <Day1Journal onBack={goHome} />}
      {view === 'day2' && <Day2Chat onBack={goHome} />}
    </div>
  )
}
