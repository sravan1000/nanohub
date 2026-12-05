import { useEffect, useState } from 'react'
import Day1Journal from './apps/Day1Journal'
import { APPS } from '../domain/entities/AppConfig'

function Home({ onExplore }: { onExplore: () => void }) {
  return (
    <div className="home home-minimal">
      <section className="hero hero-minimal">
        <div className="hero-simple">
          <div className="logo-mark">◈</div>
          <h1>nano hub</h1>
          <p className="hero-tag">write a little each day. we'll remember it for you.</p>
          <p className="hero-sub">one tiny companion, new every morning<br />made to feel effortless.</p>
          <div className="hero-cta">
            <button className="btn btn-primary btn-xl btn-pill" onClick={onExplore}>explore apps</button>
          </div>
          <p className="hero-note">private by design — nothing leaves your device.</p>
        </div>
      </section>

      <section className="home-benefits">
        <div className="benefit">
          <span className="benefit-icon">✎</span>
          <strong>capture today</strong>
          <span>journals, ideas, mood — in seconds</span>
        </div>
        <div className="benefit">
          <span className="benefit-icon">◷</span>
          <strong>remember tomorrow</strong>
          <span>ask “what did i think?” anytime</span>
        </div>
        <div className="benefit">
          <span className="benefit-icon">∴</span>
          <strong>little automations</strong>
          <span>summaries, nudges, next steps</span>
        </div>
      </section>
    </div>
  )
}

function ExploreApps({ onBack, onOpenDay1 }: { onBack: () => void; onOpenDay1: () => void }) {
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
          {APPS.map((app) => (
            <article
              key={app.id}
              className={`app-card ${app.status === 'live' ? 'app-live' : 'app-soon'}`}
              onClick={app.status === 'live' ? onOpenDay1 : undefined}
            >
              <div className="app-top">
                <span className="app-icon">{app.icon}</span>
                <span className="tag">{app.status === 'live' ? (app.day === 1 ? 'today' : `day ${app.day}`) : 'soon'}</span>
              </div>
              <h3>{app.title}</h3>
              <p>{app.desc}</p>
              {app.why && <p className="app-why">{app.why}</p>}
              {app.status === 'live' ? <span className="app-cta">open →</span> : <span className="app-locked">tap ⓘ to learn more</span>}
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<'home' | 'apps' | 'day1'>('home')

  useEffect(() => {
    const h = location.hash
    if (h === '#/day1') setView('day1')
    else if (h === '#/apps') setView('apps')
    else setView('home')
    const onHash = () => {
      if (location.hash === '#/day1') setView('day1')
      else if (location.hash === '#/apps') setView('apps')
      else setView('home')
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [view])

  useEffect(() => {
    if (view === 'day1') {
      if (location.hash !== '#/day1') location.hash = '#/day1'
    } else if (view === 'apps') {
      if (location.hash !== '#/apps') location.hash = '#/apps'
    } else {
      if (location.hash) history.pushState('', document.title, location.pathname + location.search)
    }
  }, [view])

  const goHome = () => setView('home')
  const goExplore = () => setView('apps')
  const openDay1 = () => setView('day1')

  return (
    <div className="app-shell">
      <header className="topbar topbar-minimal">
        <button className="brand" onClick={goHome}>
          <span className="brand-mark brand-mark-round">◈</span> nano hub
        </button>
        <nav className="top-nav top-nav-simple">
          <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome}>home</button>
          <button className={view === 'apps' ? 'nav-active' : ''} onClick={goExplore}>apps</button>
        </nav>
      </header>
      {view === 'home' && <Home onExplore={goExplore} />}
      {view === 'apps' && <ExploreApps onBack={goHome} onOpenDay1={openDay1} />}
      {view === 'day1' && <Day1Journal onBack={goHome} onExplore={goExplore} />}
    </div>
  )
}


