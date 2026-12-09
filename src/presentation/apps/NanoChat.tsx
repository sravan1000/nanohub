import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import { useChat } from '../../application/hooks/useChat'
import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUp, MessageSquare, Plus, Trash2 } from 'lucide-react'

interface Props {
  onBack: () => void
}

export default function NanoChat({ onBack }: Props) {
  const c = useChat()
  const reduced = useReducedMotion()
  const appInfo = APPS.find((a) => a.id === 'chat')!
  // Start collapsed on phones so the composer is visible without scrolling past a tall list
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth > 860
  )

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 860) setSidebarOpen(false)
      else setSidebarOpen(true)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const canSend = c.input.trim() && !c.loading

  return (
    <motion.div
      className="gpt"
      initial={reduced ? false : { opacity: 1, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {/* Header */}
      <div className="g-appbar g-appbar-centered">
        <button className="g-back" onClick={onBack} aria-label="Back to Nano Hub">←</button>
        <div className="g-title-center">Nano Chat</div>
        <div className="g-right g-right-tight">
          <button className="g-btn g-btn-light g-btn-small" onClick={() => setSidebarOpen((v) => !v)} aria-label="Toggle sessions">
            {sidebarOpen ? 'Hide' : 'Chats'}
          </button>
          <AppHelp app={appInfo} />
        </div>
      </div>

      <div className="gpt-body">
        {/* Sidebar — ChatGPT style multi-session list */}
        {sidebarOpen && (
          <aside className="gpt-sidebar">
            <button className="gpt-new" onClick={c.newChat}>
              <Plus size={16} aria-hidden="true" /> New chat
            </button>
            <div className="gpt-sessions">
              {c.sessions.length === 0 && <p className="muted small" style={{ padding: 10 }}>No chats yet.</p>}
              {c.sessions.map((s) => {
                const active = s.id === c.activeId
                const preview = s.messages[s.messages.length - 1]?.content?.slice(0, 64) || s.title
                return (
                  <div
                    key={s.id}
                    className={`gpt-session ${active ? 'is-active' : ''}`}
                    onClick={() => c.selectSession(s.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => { if (e.key === 'Enter') c.selectSession(s.id) }}
                  >
                    <div className="gpt-session-title">{s.title}</div>
                    <div className="gpt-session-preview muted">{preview || '—'}</div>
                    <div className="gpt-session-meta muted tiny">
                      {s.messages.length} messages • {new Date(s.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    {active && s.messages.length > 0 && (
                      <button
                        className="gpt-del"
                        aria-label={`Delete ${s.title}`}
                        onClick={(e) => { e.stopPropagation(); c.deleteSession(s.id) }}
                      >
                        <Trash2 size={12} aria-hidden="true" style={{ verticalAlign: -2, marginRight: 4 }} /> Delete
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
            <div className="gpt-side-foot">
              <span className="muted tiny">Stored locally • nano-hub:chat:sessions:v1</span>
              {c.sessions.length > 0 && (
                <button className="link" onClick={() => { if (confirm('Clear all chats?')) { c.clearActive(); } }}>Clear active</button>
              )}
            </div>
          </aside>
        )}

        {/* Main chat area */}
        <main className="gpt-main">
          <div className="chat-messages gpt-main-msgs">
            {c.messages.length === 0 ? (
              <div className="chat-empty">
                <div className="chat-empty-icon"><MessageSquare size={26} aria-hidden="true" /></div>
                <h2>How can I help?</h2>
                <p>Chatting with Gemini Nano on this device. I see your notebook (links + notes) so answers feel personal. Create a new chat or pick one from the left.</p>
                <div className="gpt-starters">
                  <button className="gpt-starter" onClick={() => c.setInput('What links did I save about Nano?')}>
                    <strong>Notebook</strong><span>what links did I save?</span>
                  </button>
                  <button className="gpt-starter" onClick={() => c.setInput('Summarize what I saved today')}>
                    <strong>Summarize</strong><span>what I saved today</span>
                  </button>
                  <button className="gpt-starter" onClick={() => c.setInput('Help me plan tomorrow')}>
                    <strong>Plan</strong><span>help me plan tomorrow</span>
                  </button>
                </div>
              </div>
            ) : (
              c.messages.map((m) => (
                <motion.div
                  key={m.id}
                  className={`chat-row ${m.role}`}
                  initial={reduced ? false : { opacity: 1, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.15 }}
                >
                  <div className={`chat-bubble ${m.role}`}>
                    <div className="chat-bubble-label">{m.role === 'user' ? 'You' : 'Nano Chat'}</div>
                    <p>{m.content}</p>
                    <div className="chat-bubble-time muted tiny">{new Date(m.createdAt).toLocaleTimeString()}</div>
                  </div>
                </motion.div>
              ))
            )}

            {c.loading && (
              <div className="chat-row assistant">
                <div className="chat-bubble assistant">
                  <div className="chat-bubble-label">Nano Chat</div>
                  <p className="typing">Thinking on-device…</p>
                </div>
              </div>
            )}
            <div ref={c.bottomRef} />
          </div>

          {c.error && <div className="alert error" style={{ margin: '0 16px 8px' }}>{c.error}</div>}
          {c.fallbackNote && c.messages.length > 0 && (
            <div className="chat-note">On-device Nano isn’t downloaded yet — answer is from local mirror so you can keep chatting.</div>
          )}

          <form className="gpt-composer" onSubmit={(e) => { e.preventDefault(); void c.send() }}>
            <input
              value={c.input}
              onChange={(e) => c.setInput(e.target.value)}
              placeholder={c.messages.length ? 'Message Nano Chat…' : 'Message Nano Chat — pick a starter or type…'}
              className="g-ask-input gpt-input"
              disabled={c.loading}
              autoFocus={typeof window !== 'undefined' && window.innerWidth > 860}
            />
            <button type="submit" className="g-ask-btn gpt-send" disabled={!canSend} aria-label="Send">
              {c.loading ? '…' : <ArrowUp size={18} aria-hidden="true" />}
            </button>
          </form>
          <div className="muted tiny center" style={{ padding: '8px 12px' }}>Free open model • No key • Saved per chat on this device</div>
        </main>
      </div>
    </motion.div>
  )
}
