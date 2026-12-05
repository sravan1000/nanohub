import { MOODS } from '../../domain/entities/JournalEntry'
import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import { useJournal } from '../../application/hooks/useJournal'
import { useEffect } from 'react'

interface Props {
  onBack: () => void
  onExplore: () => void
}

export default function Day1Journal({ onBack, onExplore }: Props) {
  const j = useJournal()
  const appInfo = APPS.find((a) => a.id === 'journal')!

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        void j.handleSave()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [j.handleSave])

  return (
    <div className="day1">
      <div className="day1-head">
        <div className="day1-head-left">
          <button className="btn btn-ghost" onClick={onBack}>← nano hub</button>
          <button className="btn btn-ghost" onClick={onExplore}>all apps →</button>
        </div>
        <div style={{ flex: 1 }} />
        <AppHelp app={appInfo} />
      </div>

      <div className="title-area">
        <span className="tag">Day 01 • Live • Gemini Nano on-device</span>
        <h1>Memory Journal</h1>
        <p className="muted lead-small">Write daily. Nano summarizes locally and remembers — ask your past sel anything.</p>
        <div className="stats stats-inline">
          <span><strong>{j.stats.total}</strong> entries</span>
          <span className="meta-dot">•</span>
          <span><strong>{j.stats.words.toLocaleString()}</strong> words</span>
          <span className="meta-dot">•</span>
          <span><strong>{j.stats.distinctDays}</strong> days</span>
        </div>
      </div>

      <div className="day1-grid">
        <div className="panel write-panel">
          <h2>today's write</h2>
          {j.saveError && <div className="alert error">{j.saveError}</div>}
          <label>title</label>
          <input value={j.title} onChange={(e) => j.setTitle(e.target.value)} placeholder="e.g. what I learned about focus today" className="input" />
          <div className="row">
            <label className="flex-1">mood</label>
            <span className="muted small">{j.content.trim().split(/\s+/).filter(Boolean).length} words • ⌘S to save</span>
          </div>
          <div className="moods">
            {MOODS.map((m) => (
              <button key={m} onClick={() => j.setMood(m)} className={`chip ${j.mood === m ? 'chip-active' : ''}`}>{m}</button>
            ))}
          </div>
          <textarea ref={j.textareaRef} rows={9} value={j.content} onChange={(e) => j.setContent(e.target.value)} placeholder="write today... what happened? what did you think? what should you remember?" className="textarea" />
          <div className="summary-box">
            <div className="row">
              <strong>auto-summary (Nano)</strong>
              <button className="btn btn-small btn-secondary" onClick={() => void j.handleSummarize()} disabled={!j.content.trim() || j.summarizing}>
                {j.summarizing ? 'summarizing…' : 'summarize with Nano'}
              </button>
            </div>
            {j.summary ? <p className="summary-text">{j.summary}</p> : <p className="muted small">Summary appears here. Nano runs locally — no cloud.</p>}
          </div>
          <div className="actions">
            <button className="btn btn-primary btn-lg" onClick={() => void j.handleSave()}>save to memory</button>
            <button className="btn btn-ghost" onClick={() => { j.setTitle(''); j.setContent(''); j.setSummary('') }}>clear</button>
          </div>
          <p className="muted small">Saved to localStorage on this device. Export anytime →</p>
        </div>

        <div className="right-col">
          <div className="panel ask-panel">
            <h2>ask your memory</h2>
            <p className="muted small">Ask anything from past journals. Nano answers from on-device memory.</p>
            <div className="ask-row">
              <input value={j.question} onChange={(e) => j.setQuestion(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void j.handleAsk()} placeholder="what did I think about automations?" className="input flex-1" />
              <button className="btn btn-primary" onClick={() => void j.handleAsk()} disabled={j.asking || !j.question.trim()}>
                {j.asking ? 'asking…' : 'ask Nano'}
              </button>
            </div>
            <div className="quick-asks">
              <button className="chip" onClick={() => j.setQuestion('What did I think about automations?')}>automations?</button>
              <button className="chip" onClick={() => j.setQuestion('Summarize my week')}>summarize week</button>
              <button className="chip" onClick={() => j.setQuestion('What excited me recently?')}>what excited me?</button>
            </div>
            {j.answer && (
              <div className="answer-box">
                <div className="answer-label">{j.answer.fallback ? 'Local retrieval' : 'Nano on-device'} • {j.entries.length} memories searched</div>
                <p className="answer-text">{j.answer.answer}</p>
              </div>
            )}
          </div>

          <div className="panel list-panel">
            <div className="row">
              <h2>memories ({j.filtered.length})</h2>
              <div className="row gap">
                <input value={j.filter} onChange={(e) => j.setFilter(e.target.value)} placeholder="search…" className="input input-sm" style={{ width: 140 }} />
                <button className="btn btn-small btn-ghost" onClick={j.handleExport}>export JSON</button>
              </div>
            </div>
            <div className="entries">
              {j.filtered.length === 0 && <p className="muted">No entries yet. Write your first today.</p>}
              {j.filtered.map((e) => (
                <article key={e.id} className="entry">
                  <div className="entry-head">
                    <div>
                      <h3>{e.title}</h3>
                      <span className="muted small">{e.date} • {e.mood} • {e.content.trim().split(/\s+/).filter(Boolean).length} words</span>
                    </div>
                    <button className="btn btn-icon" onClick={() => j.handleDelete(e.id)} title="Delete">×</button>
                  </div>
                  <p className="entry-summary"><strong>Summary:</strong> {e.summary || e.content.slice(0, 160)}</p>
                  <p className="entry-content">{e.content.length > 400 ? e.content.slice(0, 400) + '…' : e.content}</p>
                </article>
              ))}
            </div>
            {j.entries.length > 0 && (
              <p className="muted small" style={{ marginTop: 8 }}>
                Storage: localStorage • {JSON.stringify(j.entries).length} bytes used • <button className="link" onClick={j.handleClearAll}>clear all</button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
