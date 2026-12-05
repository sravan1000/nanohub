import { useEffect, useState } from 'react'
import NanoStatus from './components/NanoStatus'
import Day1Journal from './apps/Day1Journal'
import { APPS } from '../domain/entities/AppConfig'
import { getContainer } from '../application/container'

function Home({ onOpenDay1, totalEntries }: { onOpenDay1: () => void; totalEntries: number }) {
  const [today] = useState(() => new Date())

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-left">
          <span className="eyebrow">On-device • Chrome Gemini Nano • Private by design • Hexagonal TS</span>
          <h1>One daily app.<br />Real memory.<br />Zero cloud.</h1>
          <p className="lead">Your personal hub for browser-native AI. Each day we ship one small workflow that uses Gemini Nano locally - with memory and automations that stay on your device.</p>
          <div className="hero-actions">
            <button className="btn btn-primary btn-lg" onClick={onOpenDay1}>Open today's app →</button>
            <span className="muted small">{today.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} • Day 1 of 7 shipped • Bun + TS + Hexagonal</span>
          </div>
          <div className="hero-stats">
            <div><strong>{APPS.filter((a) => a.status === 'live').length}</strong> live</div>
            <div><strong>{totalEntries}</strong> memories stored</div>
            <div><strong>100%</strong> on-device</div>
          </div>
        </div>
        <div className="hero-right">
          <NanoStatus />
          <div className="principle">
            <h3>How it works</h3>
            <ol>
              <li><strong>Write</strong> - journal or note</li>
              <li><strong>Nano summarizes</strong> - locally, no server</li>
              <li><strong>Memory stored</strong> - localStorage, per device</li>
              <li><strong>Ask</strong> - query memory anytime</li>
            </ol>
            <p className="muted small">Later days build agents that reuse this memory (planner, briefings, chat).</p>
          </div>
        </div>
      </section>

      <section className="apps-section">
        <div className="section-head">
          <h2>The 7-day road</h2>
          <p className="muted">One app per day. Day 1 is live. Others unlock daily.</p>
        </div>
        <div className="apps-grid">
          {APPS.map((app) => (
            <article key={app.id} className={`app-card ${app.status === 'live' ? 'app-live' : 'app-soon'}`} onClick={app.status === 'live' ? onOpenDay1 : undefined}>
              <div className="app-top">
                <span className="app-icon">{app.icon}</span>
                <span className="tag">{app.status === 'live' ? `Day ${app.day} • LIVE` : `Day ${app.day} • soon`}</span>
              </div>
              <h3>{app.title}</h3>
              <p>{app.desc}</p>
              {app.why && <p className="app-why">{app.why}</p>}
              {app.status === 'live' ? <span className="app-cta">Open app →</span> : <span className="app-locked">Coming • copy this app structure</span>}
            </article>
          ))}
        </div>
      </section>

      <footer className="foot">
        <div><strong>Nano Hub</strong> — Built for Chrome Built-in AI. All data stays in your browser (localStorage). No tracking.</div>
        <div className="muted small">Hexagonal: domain → application → infrastructure ← presentation. Each day = new folder in <code>src/presentation/apps/</code></div>
      </footer>
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<'home' | 'day1'>('home')
  const [totalEntries, setTotalEntries] = useState(0)

  useEffect(() => {
    setTotalEntries(getContainer().journalRepo.loadEntries().length)
    const h = location.hash
    if (h === '#/day1') setView('day1')
    const onHash = () => setView(location.hash === '#/day1' ? 'day1' : 'home')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [view])

  useEffect(() => {
    if (view === 'day1') {
      if (location.hash !== '#/day1') location.hash = '#/day1'
    } else if (location.hash === '#/day1') {
      history.pushState('', document.title, location.pathname + location.search)
    }
  }, [view])

  const openDay1 = () => setView('day1')
  const goHome = () => setView('home')

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={goHome}>
          <span className="brand-mark">◈</span> Nano Hub
        </button>
        <div className="top-actions">
          <NanoStatus compact />
          <nav className="top-nav">
            <button className={view === 'home' ? 'nav-active' : ''} onClick={goHome}>Home</button>
            <button className={view === 'day1' ? 'nav-active' : ''} onClick={openDay1}>Day 1 • Journal</button>
          </nav>
        </div>
      </header>
      {view === 'home' ? <Home onOpenDay1={openDay1} totalEntries={totalEntries} /> : <Day1Journal onBack={goHome} />}
    </div>
  )
}
