import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import PlayerCard from '../components/PlayerCard'
import RewardToast from '../components/RewardToast'
import StatsPanel from '../components/StatsPanel'
import { usePlanner } from '../../application/hooks/usePlanner'
import { useGamification } from '../../application/hooks/useGamification'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

type Tab = 'today' | 'add' | 'ideas' | 'stats'

export default function NanoPlanner({ onBack }: Props) {
  const p = usePlanner()
  const gain = useGamification()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'planner')!
  const [tab, setTab] = useState<Tab>('today')
  const canAdd = p.title.trim()

  const doneCount = p.tasks.filter((t) => t.status === 'done').length
  const prevDone = useRef(doneCount)
  useEffect(() => {
    if (doneCount > prevDone.current) {
      gain.award({
        xp: 10,
        achievement: doneCount === 1 ? 'first-task' : undefined,
        questId: 'q-task',
      })
    }
    prevDone.current = doneCount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneCount])

  const counts = {
    todo: p.tasks.filter((t) => t.status === 'todo').length,
    doing: p.tasks.filter((t) => t.status === 'doing').length,
    done: doneCount,
  }
  const pctDone = p.tasks.length ? (counts.done / p.tasks.length) * 100 : 0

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

      <div className="g-hero">
        <h1>your today, made clear.</h1>
        <p>tap a task to move it forward: todo → doing → done.</p>
      </div>

      <PlayerCard profile={gain.profile} progress={gain.progress} app="planner" />

      <AppTabs
        ariaLabel="planner sections"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'today', label: `today (${p.tasks.length})` },
          { id: 'add', label: 'add' },
          { id: 'ideas', label: 'ideas' },
          { id: 'stats', label: 'stats' },
        ]}
      />

      {tab === 'today' && (
        <div className="tab-panel" role="tabpanel">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>Today</h2>
              <span>{counts.todo} todo • {counts.doing} doing • {counts.done} done</span>
            </div>
            {p.error && <div className="alert error" style={{ marginBottom: 12 }}>{p.error}</div>}
            <div className="g-list">
              {p.tasks.length === 0 && <p className="muted small" style={{ padding: 8 }}>No tasks yet — add one or ask Nano to suggest from your notebook.</p>}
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
            {p.tasks.length > 0 && (
              <button className="link" onClick={() => { if (confirm('Clear all tasks?')) { p.setTasks([]) } }}>clear all</button>
            )}
          </div>
        </div>
      )}

      {tab === 'add' && (
        <div className="tab-panel" role="tabpanel">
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
            <p className="muted tiny" style={{ marginTop: 10 }}>Finishing a task earns +10 xp.</p>
          </div>
        </div>
      )}

      {tab === 'ideas' && (
        <div className="tab-panel" role="tabpanel">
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
        <div className="tab-panel" role="tabpanel">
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
            note="finish a task and you earn +10 xp"
          />
        </div>
      )}

      <RewardToast event={gain.event} onDismiss={gain.dismissEvent} />
    </motion.div>
  )
}
