import { useState } from 'react'
import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import { useAgent } from '../../application/hooks/useAgent'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChartColumn, House, RotateCcw, Target } from 'lucide-react'

interface Props {
  onBack: () => void
}

const EXAMPLES = ['Turn my saved links about Gemini Nano into a study plan', 'What should I do this weekend from my notebook?', 'Draft a short email from my saved notes']

type Tab = 'home' | 'goal' | 'runs' | 'stats'

export default function NanoAgent({ onBack }: Props) {
  const a = useAgent()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((x) => x.id === 'agent')!
  const [tab, setTab] = useState<Tab>('home')
  const [activeId, setActiveId] = useState<string | null>(null)
  const active = activeId ? a.runs.find((r) => r.id === activeId) ?? a.runs[0] ?? null : a.runs[0] ?? null

  const doneRuns = a.runs.filter((r) => r.status === 'done').length
  const totalSteps = a.runs.reduce((n, r) => n + r.steps.length, 0)
  const pctDone = a.runs.length ? (doneRuns / a.runs.length) * 100 : 0

  const runGoal = () => {
    void a.run()
    setTab('runs')
  }

  return (
    <motion.div
      className="g-notebook"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div className="g-appbar g-appbar-centered">
        <button className="g-back" onClick={onBack} aria-label="Back to Nano Hub">←</button>
        <div className="g-title-center">{appInfo.title}</div>
        <div className="g-right"><AppHelp app={appInfo} /></div>
      </div>

      <AppTabs
        ariaLabel="agent sections"
        storageId="agent"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'goal', label: 'goal', icon: Target },
          { id: 'runs', label: `runs (${a.runs.length})`, icon: RotateCcw },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="agent-tab-home">
          <div className="g-hero">
            <h1>give it a goal. it works the steps.</h1>
            <p>on-device nano plans, acts, and reflects — no key needed.</p>
            <button className="btn btn-primary btn-xl btn-pill" onClick={() => setTab('goal')} style={{ marginTop: 8 }}>
              set a goal <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div style={{ maxWidth: 560, margin: '24px auto 0' }}>
            {active ? (
              <button className="g-chip" style={{ width: '100%', justifyContent: 'space-between', display: 'flex' }} onClick={() => setTab('runs')}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  <strong>last run:</strong> {active.goal.slice(0, 60)}
                </span>
                <span className="muted tiny" style={{ flexShrink: 0, marginLeft: 8 }}>{active.status}</span>
              </button>
            ) : (
              <p className="muted tiny center">no runs yet — set a goal and watch it work.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'goal' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="agent-tab-goal">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-askbar">
              <input value={a.goal} onChange={(e) => a.setGoal(e.target.value)} placeholder="Goal — e.g. plan my week from what I saved" className="g-ask-input" onKeyDown={(e) => e.key === 'Enter' && runGoal()} />
              <button className="g-ask-btn" onClick={runGoal} disabled={a.busy || !a.goal.trim()}>{a.busy ? 'Running…' : 'Run agent'}</button>
            </div>
            <div className="g-chips" style={{ justifyContent: 'flex-start' }}>
              {EXAMPLES.map((ex) => <button key={ex} className="g-chip" onClick={() => a.setGoal(ex)}>{ex}</button>)}
            </div>
            {a.error && <div className="alert error" style={{ marginTop: 10 }}>{a.error}</div>}
            {a.busy && <p className="muted tiny" style={{ marginTop: 8 }}>Your goal is queued on this device — Nano is thinking in steps.</p>}
            <p className="muted tiny" style={{ marginTop: 10 }}>plan → act → reflect, in three small steps.</p>
          </div>
        </div>
      )}

      {tab === 'runs' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="agent-tab-runs">
          <div className="g-grid agent-grid" style={{ marginTop: 0 }}>
            <aside className="g-panel">
              <div className="g-panel-head">
                <h2>Runs ({a.runs.length})</h2>
                <span>tap to inspect</span>
              </div>
              <div className="g-list">
                {a.runs.length === 0 && (
                  <div style={{ padding: 12, textAlign: 'center' }}>
                    <p className="muted small" style={{ margin: '4px 0 12px' }}>No runs yet — give it a goal and watch the steps appear here.</p>
                    <button className="g-btn g-btn-dark" onClick={() => setTab('goal')}>set a goal</button>
                  </div>
                )}
                {a.runs.map((r) => {
                  const isActive = (activeId ?? a.runs[0]?.id) === r.id
                  return (
                    <button
                      key={r.id}
                      className={`g-row g-row-btn ${isActive ? 'is-active' : ''}`}
                      onClick={() => setActiveId(r.id)}
                      style={{ textAlign: 'left', width: '100%' }}
                    >
                      <strong>{r.goal.slice(0, 64)}{r.goal.length > 64 ? '…' : ''}</strong>
                      <span className="muted tiny">{r.status} • {r.steps.length} steps • {new Date(r.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </button>
                  )
                })}
              </div>
              {a.runs.length > 0 && <button className="link" onClick={() => a.remove(a.runs[0]!.id)}>delete latest</button>}
            </aside>

            <main className="g-panel">
              <div className="g-panel-head">
                <h2>{active ? active.goal.slice(0, 72) : 'Nothing running'}</h2>
                <span>{active ? active.status : 'idle'}</span>
              </div>
              {active ? (
                <ol className={a.busy ? 'agent-steps is-running' : 'agent-steps'}>
                  {active.steps.map((s, i) => (
                    <li key={s.id} className={`agent-step agent-${s.type}`}>
                      <div className="agent-step-head"><span>Step {i + 1} • {s.type}</span><span className="muted tiny">{new Date(s.createdAt).toLocaleTimeString()}</span></div>
                      <p>{s.content}</p>
                    </li>
                  ))}
                  {active.status === 'done' && <p className="muted tiny">Done. Run again with a new goal or clear.</p>}
                </ol>
              ) : (
                <p className="muted small">Run an agent above — you’ll see plan, act, and reflect as three steps. Small, on-device, replaceable loop — like a tiny LangChain ReAct with no paid model.</p>
              )}
              <div className="g-actions">
                <button className="g-btn g-btn-light" onClick={() => void a.run()} disabled={a.busy || !a.goal.trim()}>Run this goal again</button>
                <span className="muted tiny">Free open loop • Chrome Gemini Nano • Stored locally</span>
              </div>
            </main>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="agent-tab-stats">
          <StatsPanel
            stats={[
              { label: 'runs', value: a.runs.length },
              { label: 'done', value: doneRuns },
              { label: 'steps', value: totalSteps },
              { label: 'running', value: a.runs.length - doneRuns },
            ]}
            bars={a.runs.length ? [
              { label: 'done', pct: pctDone },
              { label: 'active', pct: 100 - pctDone },
            ] : []}
            note="each run plans, acts, and reflects in three steps — on this device"
          />
        </div>
      )}
      </AppTabs>
    </motion.div>
  )
}
