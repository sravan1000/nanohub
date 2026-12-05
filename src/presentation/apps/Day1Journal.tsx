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

  const canSave = j.title.trim() || j.content.trim() || j.link.trim()

  return (
    <div className="notebook">
      <div className="notebook-head">
        <div className="day1-head-left">
          <button className="btn btn-ghost btn-pill" onClick={onBack}>← nano hub</button>
          <button className="btn btn-ghost btn-pill" onClick={onExplore}>all apps</button>
        </div>
        <AppHelp app={appInfo} />
      </div>

      <div className="notebook-title">
        <span className="eyebrow-soft">today</span>
        <h1>Local Notebook LLM</h1>
        <p>drop a link or a note. then ask Gemini Nano about it — right here, on this device.</p>
      </div>

      <div className="notebook-grid">
        {/* LEFT — Clip / write */}
        <div className="card clean-card">
          <div className="card-head">
            <strong>clip</strong>
            <span className="muted small">link or text — either one works</span>
          </div>

          {j.saveError && <div className="alert error">{j.saveError}</div>}

          <label className="label">title</label>
          <input
            value={j.title}
            onChange={(e) => j.setTitle(e.target.value)}
            placeholder="give it a name (optional)"
            className="input input-clean"
          />

          <label className="label">link</label>
          <input
            value={j.link}
            onChange={(e) => j.setLink(e.target.value)}
            placeholder="https://…"
            inputMode="url"
            className="input input-clean mono"
            onKeyDown={(e) => e.key === 'Enter' && void j.handleSave()}
          />

          <label className="label">note</label>
          <textarea
            ref={j.textareaRef}
            rows={6}
            value={j.content}
            onChange={(e) => j.setContent(e.target.value)}
            placeholder="paste text, an idea, or what this link is about…"
            className="textarea input-clean"
          />

          {j.summary && (
            <div className="summary-plain">
              <strong>summary</strong>
              <p>{j.summary}</p>
            </div>
          )}

          <div className="actions-clean">
            <button className="btn btn-primary btn-pill" onClick={() => void j.handleSummarize()} disabled={j.summarizing || (!j.content.trim() && !j.link.trim())}>
              {j.summarizing ? 'summarizing…' : 'summarize'}
            </button>
            <button className="btn btn-primary btn-pill btn-dark" onClick={() => void j.handleSave()} disabled={!canSave}>
              save note
            </button>
            <button className="btn btn-ghost btn-pill" onClick={() => { j.setTitle(''); j.setContent(''); j.setLink(''); j.setSummary('') }}>
              clear
            </button>
            <span className="muted tiny">⌘S to save</span>
          </div>
        </div>

        {/* RIGHT — ask + list */}
        <div className="stack">
          <div className="card clean-card ask-card">
            <div className="card-head">
              <strong>ask your notebook</strong>
              <span className="muted small">{j.entries.length} saved • answers from those only</span>
            </div>

            <div className="ask-row-dense">
              <input
                value={j.question}
                onChange={(e) => j.setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void j.handleAsk()}
                placeholder="what did I save about … ?"
                className="input input-clean flex-1"
              />
              <button className="btn btn-primary btn-pill" onClick={() => void j.handleAsk()} disabled={j.asking || !j.question.trim()}>
                {j.asking ? 'asking…' : 'ask Nano'}
              </button>
            </div>

            {j.answer && (
              <div className="answer-plain">
                <div className="muted tiny">{j.answer.fallback ? 'from your notes' : 'from Gemini Nano • on-device'}</div>
                <p>{j.answer.answer}</p>
              </div>
            )}
            {!j.answer && <p className="muted small muted-empty">ask examples: “what links did I save?”, “summarize my notebook”, “what about Nano?”</p>}
          </div>

          <div className="card clean-card">
            <div className="card-head spread">
              <strong>notes ({j.filtered.length})</strong>
              <div className="row gap">
                <input value={j.filter} onChange={(e) => j.setFilter(e.target.value)} placeholder="search" className="input input-clean input-sm" style={{ width: 130 }} />
                <button className="btn btn-ghost btn-pill btn-small" onClick={j.handleExport}>export</button>
              </div>
            </div>

            <div className="notes-list">
              {j.filtered.length === 0 && <p className="muted small">no notes yet — clip your first link or line.</p>}
              {j.filtered.map((e) => (
                <article key={e.id} className="note-row">
                  <div className="note-row-head">
                    <strong>{e.title}</strong>
                    <button className="mini-x" onClick={() => j.handleDelete(e.id)} aria-label="Delete">×</button>
                  </div>
                  <div className="note-meta">{e.date}{e.link ? <> • <a href={e.link} target="_blank" rel="noreferrer">{new URL(e.link).hostname}{e.link.replace(/https?:\/\//, '').length > 28 ? '…' : ''}</a></> : null}</div>
                  {e.summary && <p className="note-summary">{e.summary}</p>}
                  <p className="note-body">{e.content}</p>
                </article>
              ))}
            </div>
            {j.entries.length > 0 && (
              <button className="link link-danger" onClick={j.handleClearAll}>clear all notes</button>
            )}
            <p className="muted tiny tiny-center">stored only on this browser — localStorage.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
