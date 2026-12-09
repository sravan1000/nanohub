import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import { usePlanner } from '../../application/hooks/usePlanner'
import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ChartColumn, House, Lightbulb, ListTodo, Plus, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

type Tab = 'home' | 'today' | 'add' | 'ideas' | 'stats'

export default function NanoPlanner({ onBack }: Props) {
  const p = usePlanner()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'planner')!
  const [tab, setTab] = useState<Tab>('home')
  const canAdd = p.title.trim()

  const counts = {
    todo: p.tasks.filter((t) => t.status === 'todo').length,
    doing: p.tasks.filter((t) => t.status === 'doing').length,
    done: p.tasks.filter((t) => t.status === 'done').length,
  }
  const pctDone = p.tasks.length ? (counts.done / p.tasks.length) * 100 : 0
  const nextUp = p.tasks.find((t) => t.status === 'todo' && t.priority === 'high')
    ?? p.tasks.find((t) => t.status === 'todo')
    ?? p.tasks.find((t) => t.status === 'doing')
    ?? null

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
        <div className="g-right">
          <AppHelp app={appInfo} />
        </div>
      </div>

      <AppTabs
        ariaLabel="planner sections"
        storageId="planner"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'today', label: `today (${p.tasks.length})`, icon: ListTodo },
          { id: 'add', label: 'add', icon: Plus },
          { id: 'ideas', label: 'ideas', icon: Lightbulb },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="planner-tab-home">
          <div className="g-hero">
            <h1>your today, made clear.</h1>
            <p>tap a task to move it forward: todo → doing → done.</p>
            <button className="btn btn-primary btn-xl btn-pill" onClick={() => setTab('today')} style={{ marginTop: 8 }}>
              open today <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div style={{ maxWidth: 560, margin: '24px auto 0' }}>
            <p className="g-label" style={{ textAlign: 'center', marginBottom: 8 }}>
              {p.tasks.length
                ? `${counts.done}/${p.tasks.length} done${nextUp ? ` · next: ${nextUp.title.slice(0, 60)}` : ''}`
                : 'nothing planned yet'}
            </p>
            {nextUp && (
              <button className="g-chip" style={{ width: '100%', justifyContent: 'space-between', display: 'flex' }} onClick={() => setTab('today')}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nextUp.title}</span>
                <span className="muted tiny" style={{ flexShrink: 0, marginLeft: 8 }}>{nextUp.status}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'today' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="planner-tab-today">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>Today</h2>
              <span>{counts.todo} todo • {counts.doing} doing • {counts.done} done</span>
            </div>
            {p.tasks.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div className="bar-track" role="progressbar" aria-valuenow={pctDone} aria-valuemin={0} aria-valuemax={100} aria-label="tasks done">
                  <span className="bar-fill" style={{ width: `${pctDone}%` }} />
                </div>
                {nextUp && <p className="muted tiny" style={{ marginTop: 8 }}>next up: {nextUp.title}</p>}
              </div>
            )}
            {p.error && <div className="alert error" style={{ marginBottom: 12 }}>{p.error}</div>}
            <div className="g-list">
              {p.tasks.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><ListTodo size={22} aria-hidden="true" /></div>
                  <p className="empty-title">nothing planned yet</p>
                  <p className="empty-sub">add one small task, or let nano suggest from what you saved.</p>
                  <button className="g-btn g-btn-dark" onClick={() => setTab('add')}>add a task</button>
                </div>
              )}
              {p.tasks.map((t) => (
                <motion.article
                  key={t.id}
                  className={`g-row planner-row status-${t.status}`}
                  onClick={() => p.cycle(t.id)}
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 1, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                  whileTap={reduced ? undefined : { scale: 0.99 }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter') p.cycle(t.id) }}
                  aria-label={`${t.title}, ${t.status}, ${t.priority}. Tap to advance.`}
                >
                  <div className="planner-row-main">
                    <span className={`planner-dot dot-${t.priority}`} title={t.priority} />
                    <div className="flex-1">
                      <strong>{t.title}</strong>
                      {t.note && <p className="muted small" style={{ margin: '4px 0 0' }}>{t.note}</p>}
                      <div className="g-row-meta">{t.status} • {t.priority}</div>
                    </div>
                    <button className="g-x" onClick={(e) => { e.stopPropagation(); p.remove(t.id) }} aria-label="Remove"><Trash2 size={14} aria-hidden="true" /></button>
                  </div>
                </motion.article>
              ))}
            </div>
            {counts.done > 0 && (
              <button className="link" onClick={() => p.setTasks(p.tasks.filter((t) => t.status !== 'done'))}>clear finished ({counts.done})</button>
            )}
            {p.tasks.length > 0 && (
              <button className="link" onClick={() => { if (confirm('Clear all tasks?')) { p.setTasks([]) } }}>clear all</button>
            )}
          </div>
        </div>
      )}

      {tab === 'add' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="planner-tab-add">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>New task</h2>
              <span>one small step</span>
            </div>
            <div className="g-askbar">
              <input
                value={p.title}
                onChange={(e) => p.setTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void p.add()}
                placeholder="New task — e.g. Draft planner notes"
                className="g-ask-input"
              />
              <select
                value={p.priority}
                onChange={(e) => p.setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="g-mini-select"
                aria-label="Priority"
              >
                <option value="high">high</option>
                <option value="medium">medium</option>
                <option value="low">low</option>
              </select>
              <button className="g-ask-btn" onClick={() => void p.add()} disabled={!canAdd}>Add</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'ideas' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="planner-tab-ideas">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>How it works</h2>
            </div>
            <ol className="planner-how">
              <li>Your <strong>notebook</strong> + <strong>chats</strong> are the source</li>
              <li>Nano proposes concrete todos with priority</li>
              <li>You tap to move forward — stays on this device</li>
            </ol>
            <div className="g-actions">
              <button className="g-btn g-btn-dark" onClick={() => void p.suggest()} disabled={p.busy}>
                {p.busy ? 'Suggesting…' : 'Ask Nano for suggestions'}
              </button>
            </div>
            <p className="muted tiny" style={{ marginTop: 12 }}>Private — runs locally via Gemini Nano • free, no key.</p>
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="planner-tab-stats">
          <StatsPanel
            stats={[
              { label: 'tasks', value: p.tasks.length },
              { label: 'todo', value: counts.todo },
              { label: 'doing', value: counts.doing },
              { label: 'done', value: counts.done },
            ]}
            bars={[
              { label: 'todo', pct: p.tasks.length ? (counts.todo / p.tasks.length) * 100 : 0 },
              { label: 'doing', pct: p.tasks.length ? (counts.doing / p.tasks.length) * 100 : 0 },
              { label: 'done', pct: pctDone },
            ]}
            note="tap a task to move it forward — no extra app needed"
          />
        </div>
      )}
      </AppTabs>
    </motion.div>
  )
}
