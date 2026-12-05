import { useEffect, useState } from 'react'
import NanoStatus from './components/NanoStatus'
import Day1Journal from './apps/Day1Journal'
import { APPS } from '../domain/entities/AppConfig'
import { getContainer } from '../application/container'

function Home({ onExplore, totalEntries }: { onExplore: () => void; totalEntries: number }) {
  const [today] = useState(() => new Date())

  return (
    <div className="home">
      <section className="hero hero-home">
        <div className="hero-center">
          <span className="eyebrow">On-device • Gemini Nano • Private</span>
          <h1>nano hub</h1>
          <p className="tag-line">daily on-device ai workflows that remember &amp; automate — one app per day.</p>
          <div className="hero-actions-center">
            <button className="btn btn-primary btn-xl" onClick={onExplore}>explore apps →</button>
            <span className="muted small">{totalEntries} memories today • {today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} • Day 1 of 7 shipped</span>
          </div>
          <div className="hero-meta-row">
            <span className="meta-chip">1 live</span>
            <span className="meta-dot">•</span>
            <span className="meta-chip">Bun + TS + Hexagonal</span>
            <span className="meta-dot">•</span>
            <span className="meta-chip">0 cloud</span>
          </div>
        </div>
        <div className="hero-bottom">
          <NanoStatus />
        </div>
      </section>

      <footer className="foot foot-center">
        <div><strong>Nano Hub</strong> — Browser-native memory at <code>https://tel-aviv-phi.vercel.app</code>. Data stays in your browser.</div>
      </footer>
    </div>
  )
}

function ExploreApps({ onBack, onOpenDay1 }: { onBack: () => void; onOpenDay1: () => void }) {
  const liveCount = APPS.filter(a => a.status === 'live').length
  return (
    <div className="home">
      <section className="apps-section page-enter">
        <div className="section-head section-head-row">
          <div>
            <h2>all apps</h2>
            <p className="muted">{liveCount} live • {APPS.length - liveCount} comingsoon • tap a card to open</p>
          </div>
          <button className="btn btn-ghost" onClick={onBack}>← back home</button>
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
                <span className="tag">{app.status === 'live' ? `Day ${app.day} • LIVE` : `Day ${app.day} • soon`}</span>
              </div>
              <h3>{app.title}</h3>
              <p>{app.desc}</p>
              {app.why && <p className="app-why">{app.why}</p>}
              {app.status === 'live' ? <span className="app-cta">open app →</span> : <span className="app-locked">tap ⓘ for explainer</span>}
            </article>
          ))}
        </div>
      </section>
      <footer className="foot">
        <div><strong>Nano Hub</strong> — Built for Chrome Built-in AI. Each app is a folder in <code>src/presentation/apps/</code>.</div>
      </footer>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<'home' | 'apps' | 'day1'>('home')
  const [totalEntries, setTotalEntries] = useState(0)

  useEffect(() => {
    setTotalEntries(getContainer().journalRepo.loadEntries().length)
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
      <header className="topbar">
        <button className="brand" onClick={goHome}>
          <span className="brand-mark">◈</span> Nano Hub
        </button>
        <div className="top-actions">
          <NanoStatus compact />
          <nav className="top-nav">
            <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome}>home</button>
            <button className={view === 'apps' ? 'nav-active' : ''} onClick={goExplore}>apps</button>
            <button className={view === 'day1' ? 'nav-active' : ''} onClick={openDay1}>day 1 • journal</button>
          </nav>
        </div>
      </header>
      {view === 'home' && <Home onExplore={goExplore} totalEntries={totalEntries} />}
      {view === 'apps' && <ExploreApps onBack={goHome} onOpenDay1={openDay1} />}
      {view === 'day1' && <Day1Journal onBack={goHome} onExplore={goExplore} />}
    </div>
  )
}
