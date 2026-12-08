import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import { usePlanner } from '../../application/hooks/usePlanner'

interface Props {
  onBack: () => void
}

export default function NanoPlanner({ onBack }: Props) {
  const p = usePlanner()
  const appInfo = APPS.find((a) => a.id === 'planner')!
  const canAdd = p.title.trim()

  const counts = {
    todo: p.tasks.filter((t) => t.status === 'todo').length,
    doing: p.tasks.filter((t) => t.status === 'doing').length,
    done: p.tasks.filter((t) => t.status === 'done').length,
  }

  return (
    <div className="g-notebook">
      <div className="g-appbar g-appbar-centered">
        <button className="g-back" onClick={onBack} aria-label="Back to Nano Hub">←</button>
        <div className="g-title-center">{appInfo.title}</div>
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
        <div className="g-chips">
          <button className="g-chip" onClick={() => void p.suggest()} disabled={p.busy}>
            {p.busy ? 'Asking Nano…' : 'Suggest from Nano'}
          </button>
          <span className="muted tiny" style={{ alignSelf: 'center' }}>
            {counts.todo} todo • {counts.doing} doing • {counts.done} done
          </span>
        </div>
        {p.error && <div className="alert error" style={{ marginTop: 12 }}>{p.error}</div>}
      </div>

      <div className="g-grid planner-grid">
        <div className="g-panel">
          <div className="g-panel-head">
            <h2>Today</h2>
            <span>tap to move: todo → doing → done</span>
          </div>

          <div className="g-list">
            {p.tasks.length === 0 && <p className="muted small" style={{ padding: 8 }}>No tasks yet — add one above or ask Nano to suggest from your notebook.</p>}
            {p.tasks.map((t) => (
              <article key={t.id} className={`g-row planner-row status-${t.status}`} onClick={() => p.cycle(t.id)}>
                <div className="planner-row-main">
                  <span className={`planner-dot dot-${t.priority}`} title={t.priority} />
                  <div className="flex-1">
                    <strong>{t.title}</strong>
                    {t.note && <p className="muted small" style={{ margin: '4px 0 0' }}>{t.note}</p>}
                    <div className="g-row-meta">{t.status} • {t.priority}{t.note ? ' • from Nano' : ' • manual'}</div>
                  </div>
                  <button className="g-x" onClick={(e) => { e.stopPropagation(); p.remove(t.id) }} aria-label="Remove">×</button>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="g-panel">
          <div className="g-panel-head">
            <h2>Why these?</h2>
            <span>how Nano builds today</span>
          </div>
          <ol className="planner-how">
            <li><strong>Notebook</strong> — links/notes you saved</li>
            <li><strong>Chats</strong> — last asks from Nano Chat</li>
            <li><strong>On-device</strong> — Nano lists concrete todos, high/medium/low</li>
          </ol>
          <p className="muted small">No cloud, no key. Stored in <code>nano-hub:tasks:v1</code> on this device. Tap a task to move it forward.</p>
          <div className="g-actions">
            <button className="g-btn g-btn-light" onClick={() => void p.suggest()} disabled={p.busy}>
              {p.busy ? 'Suggesting…' : 'Get new suggestions'}
            </button>
            {p.tasks.length > 0 && <button className="link" onClick={() => { if (confirm('Clear all tasks?')) { p.setTasks([]); } }}>clear all</button>}
          </div>
          <p className="muted tiny center">Stored locally — localStorage, private.</p>
        </div>
      </div>
    </div>
  )
}
