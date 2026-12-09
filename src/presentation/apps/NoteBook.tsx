import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import AppTabs from '../components/AppTabs'
import StatsPanel from '../components/StatsPanel'
import { useJournal } from '../../application/hooks/useJournal'
import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight, ArrowUpRight, ChartColumn, CircleQuestionMark, House, Link2, Plus, StickyNote, NotebookPen, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

type Tab = 'home' | 'add' | 'notes' | 'ask' | 'stats'

export default function NoteBook({ onBack }: Props) {
  const j = useJournal()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'notebook')!
  const [tab, setTab] = useState<Tab>('home')
  const [savedFlash, setSavedFlash] = useState<string | null>(null)
  const linkRef = useRef<HTMLInputElement | null>(null)
  const prevCount = useRef(j.entries.length)
  const noteRef = useRef<HTMLTextAreaElement | null>(null)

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

  // Confirm a landed save with a jump line; stays quiet on delete/clear.
  useEffect(() => {
    if (j.entries.length > prevCount.current) {
      const latest = [...j.entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0]
      setSavedFlash(latest ? `saved “${latest.title.slice(0, 40)}”` : 'saved')
      window.setTimeout(() => setSavedFlash(null), 5000)
    }
    prevCount.current = j.entries.length
  }, [j.entries])

  const canSave = j.title.trim() || j.content.trim() || j.link.trim()

  const quickAddLink = () => {
    setTab('add')
    window.setTimeout(() => linkRef.current?.focus(), 50)
  }

  const quickAddNote = () => {
    setTab('add')
    window.setTimeout(() => noteRef.current?.focus(), 50)
  }

  const linkCount = j.entries.filter((e) => e.link).length
  const noteCount = j.entries.length - linkCount
  const withSummary = j.entries.filter((e) => e.summary).length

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
        ariaLabel="notebook sections"
        storageId="notebook"
        value={tab}
        onChange={(id) => setTab(id as Tab)}
        tabs={[
          { id: 'home', label: 'home', icon: House },
          { id: 'add', label: 'add', icon: Plus },
          { id: 'notes', label: `notes (${j.entries.length})`, icon: StickyNote },
          { id: 'ask', label: 'ask', icon: CircleQuestionMark },
          { id: 'stats', label: 'stats', icon: ChartColumn },
        ]}
      >

      {tab === 'home' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="notebook-tab-home">
          <div className="g-hero">
            <h1>clip anything. ask later.</h1>
            <p>save a link or a few lines, then ask what you saved.</p>
            <button className="btn btn-primary btn-xl btn-pill" onClick={() => setTab('add')} style={{ marginTop: 8 }}>
              add a note <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div style={{ maxWidth: 560, margin: '24px auto 0' }}>
            <p className="g-label" style={{ textAlign: 'center', marginBottom: 8 }}>
              {j.entries.length ? `${j.entries.length} saved · latest` : 'latest'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[...j.entries].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 3).map((e) => (
                <button key={e.id} className="g-chip" style={{ width: '100%', justifyContent: 'space-between', display: 'flex' }} onClick={() => setTab('notes')}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</span>
                  <span className="muted tiny" style={{ flexShrink: 0, marginLeft: 8 }}>{e.date}</span>
                </button>
              ))}
              {j.entries.length === 0 && <p className="muted small center">nothing saved yet — your first save will show up here.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === 'add' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="notebook-tab-add">
          <div className="g-panel" style={{ maxWidth: 640, margin: '0 auto' }}>
            <div className="g-panel-head">
              <h2>Add something</h2>
              <span>link or text — either works</span>
            </div>

            <div className="g-quick">
              <button className="g-quick-btn" onClick={quickAddLink} type="button">
                <span className="g-quick-ico"><ArrowUpRight size={15} aria-hidden="true" /></span>
                <span>
                  <strong>Add link</strong>
                  <span className="muted tiny">paste a URL</span>
                </span>
              </button>
              <button className="g-quick-btn" onClick={quickAddNote} type="button">
                <span className="g-quick-ico"><NotebookPen size={15} aria-hidden="true" /></span>
                <span>
                  <strong>Add note</strong>
                  <span className="muted tiny">write a thought</span>
                </span>
              </button>
            </div>

            {j.saveError && <div className="alert error" style={{ marginBottom: 12 }}>{j.saveError}</div>}
            {savedFlash && (
              <button className="saved-flash" onClick={() => setTab('notes')} style={{ marginBottom: 12 }}>
                ✓ {savedFlash} — see it in notes
              </button>
            )}

            <label className="g-label">title <span className="muted">(optional)</span></label>
            <input value={j.title} onChange={(e) => j.setTitle(e.target.value)} placeholder="e.g. web.dev on Gemini Nano" className="g-input" />

            <label className="g-label">link</label>
            <div className="g-link-row">
              <span className="g-link-ico"><Link2 size={14} aria-hidden="true" /></span>
              <input
                ref={linkRef}
                value={j.link}
                onChange={(e) => j.setLink(e.target.value)}
                placeholder="https://…"
                inputMode="url"
                className="g-input mono"
                onKeyDown={(e) => e.key === 'Enter' && void j.handleSave()}
              />
            </div>

            <label className="g-label">note</label>
            <textarea
              ref={noteRef}
              rows={5}
              value={j.content}
              onChange={(e) => j.setContent(e.target.value)}
              placeholder="paste text or what this link is about…"
              className="g-input g-textarea"
            />

            {j.summary && (
              <div className="g-summary">
                <strong>Summary</strong>
                <p>{j.summary}</p>
              </div>
            )}

            <div className="g-actions">
              <button className="g-btn g-btn-light" onClick={() => void j.handleSummarize()} disabled={j.summarizing || (!j.content.trim() && !j.link.trim())}>
                {j.summarizing ? 'Summarizing…' : 'Summarize'}
              </button>
              <button className="g-btn g-btn-dark" onClick={() => void j.handleSave()} disabled={!canSave}>
                Save <kbd>⌘S</kbd>
              </button>
              <button className="g-btn g-btn-text" onClick={() => { j.setTitle(''); j.setContent(''); j.setLink(''); j.setSummary('') }}>Clear</button>
            </div>
          </div>
        </div>
      )}

      {tab === 'notes' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="notebook-tab-notes">
          <div className="g-panel" style={{ maxWidth: 760, margin: '0 auto' }}>
            <div className="g-panel-head spread">
              <h2>Sources ({j.filtered.length})</h2>
              <div className="g-sources-tools">
                <input
                  value={j.filter}
                  onChange={(e) => j.setFilter(e.target.value)}
                  placeholder="Search sources"
                  className="g-input g-input-sm"
                  style={{ width: 150 }}
                />
                <button className="g-btn g-btn-light g-btn-small" onClick={j.handleExport}>Export</button>
              </div>
            </div>

            <div className="g-list">
              {j.filtered.length === 0 && (
                <div className="empty-state">
                  <div className="empty-icon"><StickyNote size={22} aria-hidden="true" /></div>
                  <p className="empty-title">nothing saved yet</p>
                  <p className="empty-sub">drop a link or a few lines — you’ll find everything here.</p>
                  <button className="g-btn g-btn-dark" onClick={() => setTab('add')}>add something</button>
                </div>
              )}
              {j.filtered.map((e) => (
                <motion.article
                  key={e.id}
                  className="g-row"
                  layout={!reduced}
                  initial={reduced ? false : { opacity: 1, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className="g-row-top">
                    <strong>{e.title}</strong>
                    <button className="g-x" onClick={() => j.handleDelete(e.id)} aria-label={`Delete ${e.title}`}><Trash2 size={14} aria-hidden="true" /></button>
                  </div>
                  {e.link && (
                    <a className="g-link" href={e.link} target="_blank" rel="noreferrer">
                      {new URL(e.link).hostname}
                    </a>
                  )}
                  {e.summary ? <p className="g-row-summary">{e.summary}</p> : <p className="g-row-body">{e.content}</p>}
                  <div className="g-row-meta">{e.date} • {e.link ? 'link + note' : 'note'}</div>
                </motion.article>
              ))}
            </div>
            {j.entries.length > 0 && <button className="link" onClick={j.handleClearAll}>clear all sources</button>}
            <p className="muted tiny center">Stored locally — localStorage, private.</p>
          </div>
        </div>
      )}

      {tab === 'ask' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="notebook-tab-ask">
          <div className="g-hero" style={{ paddingTop: 4 }}>
            <div className="g-askbar">
              <input
                value={j.question}
                onChange={(e) => j.setQuestion(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void j.handleAsk()}
                placeholder="ask about your notebook… try “what links did I save?”"
                className="g-ask-input"
              />
              <button className="g-ask-btn" onClick={() => void j.handleAsk()} disabled={j.asking || !j.question.trim()}>
                {j.asking ? 'Asking…' : 'Ask Nano'}
              </button>
            </div>

            <div className="g-chips">
              <button className="g-chip" onClick={() => j.setQuestion('what links did I save?')}>what links did I save?</button>
              <button className="g-chip" onClick={() => j.setQuestion('summarize my notebook')}>summarize my notebook</button>
              <button className="g-chip" onClick={() => j.setQuestion('what are the key ideas?')}>key ideas?</button>
            </div>

            {j.answer && (
              <div className="g-answer">
                <div className="g-answer-label">{j.answer.fallback ? 'From your notes' : 'From Nano • on-device'}</div>
                <p>{j.answer.answer}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'stats' && (
        <div className="tab-panel" role="tabpanel" aria-labelledby="notebook-tab-stats">
          <StatsPanel
            stats={[
              { label: 'notes saved', value: j.entries.length },
              { label: 'links', value: linkCount },
              { label: 'plain notes', value: noteCount },
              { label: 'words written', value: j.stats.words },
            ]}
            bars={[
              { label: 'links', pct: j.entries.length ? (linkCount / j.entries.length) * 100 : 0 },
              { label: 'notes', pct: j.entries.length ? (noteCount / j.entries.length) * 100 : 0 },
              { label: 'summarized', pct: j.entries.length ? (withSummary / j.entries.length) * 100 : 0 },
            ]}
            note={`${j.stats.distinctDays} day${j.stats.distinctDays === 1 ? '' : 's'} of saving · stored locally, private`}
          />
        </div>
      )}
      </AppTabs>
    </motion.div>
  )
}
