import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import { usePlanner } from '../../application/hooks/usePlanner'
import { motion, useReducedMotion } from 'framer-motion'
import { Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

export default function NanoPlanner({ onBack }: Props) {
  const p = usePlanner()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'planner')!
  const canAdd = p.title.trim()

  const counts = {
    todo: p.tasks.filter((t) => t.status === 'todo').length,
    doing: p.tasks.filter((t) => t.status === 'doing').length,
    done: p.tasks.filter((t) => t.status === 'done').length,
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
        <div className="g-title-center">Nano Planner</div>
        <div className="g-right">
          <AppHelp app={appInfo} />
        </div>
      </div>

      <div className="g-hero">
        <h1>Your today, made clear.</h1>
        <p>Nano reads your notebook + chats and suggests what’s next. Add a task, tap to move it.</p>
        <div className="g-askbar">
          <input
            value={p.title}
            onChange={(e) => p.setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void p.add()}
            placeholder="New task — e.g. Draft Nano Planner notes"
            className="g-ask-input"
          />
          <select
            value={p.priority}
            onChange={(e) => p.setPriority(e.target.value as 'low' | 'medium' | 'high')}
            className="g-mini-select"
            aria-label="Priority"
            style={{ border: 'none', background: '#f8f9fa', borderRadius: 999, padding: '8px 10px', fontSize: 13 }}
          >
            <option value="high">high</option>
            <option value="medium">medium</option>
            <option value="low">low</option>
          </select>
          <button className="g-ask-btn" onClick={() => void p.add()} disabled={!canAdd}>Add</button>
        </div>
        {p.tasks.length > 0 && <p className="muted tiny" style={{ marginTop: 8 }}>{counts.todo} todo • {counts.doing} doing • {counts.done} done</p>}
        {p.error && <div className="alert error" style={{ marginTop: 12 }}>{p.error}</div>}
      </div>

      <div className="g-grid planner-grid">
        <div className="g-panel">
          <div className="g-panel-head">
            <h2>Today</h2>
            <span>tap: todo → doing → done</span>
          </div>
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

        <div className="g-panel">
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
    </motion.div>
  )
}
