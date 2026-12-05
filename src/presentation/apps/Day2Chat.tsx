import { APPS } from '../../domain/entities/AppConfig'
import AppHelp from '../components/AppHelp'
import { useChat } from '../../application/hooks/useChat'

interface Props {
  onBack: () => void
}

export default function Day2Chat({ onBack }: Props) {
  const c = useChat()
  const appInfo = APPS.find((a) => a.id === 'chat')!

  const canSend = c.input.trim() && !c.loading

  return (
    <div className="g-chat">
      <div className="g-appbar g-appbar-centered">
        <button className="g-back" onClick={onBack} aria-label="Back to Nano Hub">←</button>
        <div className="g-title-center">Nano Chat</div>
        <div className="g-right">
          <AppHelp app={appInfo} />
        </div>
      </div>

      <div className="chat-shell">
        <div className="chat-messages">
          {c.messages.length === 0 && (
            <div className="chat-empty">
              <div className="chat-empty-icon">◎</div>
              <h2>Ask anything — like ChatGPT</h2>
              <p>Chatting with Gemini Nano on this device. It also sees your notebook (links + notes) so answers feel personal.</p>
              <div className="g-chips center-chips">
                <button className="g-chip" onClick={() => c.setInput('What links did I save about Nano?')}>what links did I save?</button>
                <button className="g-chip" onClick={() => c.setInput('Summarize what I saved today')}>summarize today</button>
                <button className="g-chip" onClick={() => c.setInput('Help me plan tomorrow')}>plan tomorrow</button>
              </div>
            </div>
          )}

          {c.messages.map((m) => (
            <div key={m.id} className={`chat-row ${m.role}`}>
              <div className={`chat-bubble ${m.role}`}>
                <div className="chat-bubble-label">{m.role === 'user' ? 'You' : 'Nano Chat'}</div>
                <p>{m.content}</p>
              </div>
            </div>
          ))}

          {c.loading && (
            <div className="chat-row assistant">
              <div className="chat-bubble assistant">
                <div className="chat-bubble-label">Nano Chat</div>
                <p className="typing">Thinking on-device…</p>
              </div>
            </div>
          )}

          {c.fallbackNote && c.messages.length > 0 && (
            <div className="chat-note">On-device Nano isn’t downloaded yet — answer is from local fallback so you can keep chatting.</div>
          )}

          <div ref={c.bottomRef} />
        </div>

        {c.error && <div className="alert error" style={{ margin: '0 16px 8px' }}>{c.error}</div>}

        <form
          className="chat-inputbar"
          onSubmit={(e) => { e.preventDefault(); void c.send() }}
        >
          <input
            value={c.input}
            onChange={(e) => c.setInput(e.target.value)}
            placeholder="Message Nano Chat…"
            className="g-ask-input chat-input"
            disabled={c.loading}
            autoFocus
          />
          <button type="submit" className="g-ask-btn" disabled={!canSend}>
            {c.loading ? '…' : 'Send'}
          </button>
        </form>
        <div className="chat-foot">
          <span className="muted tiny">Private — runs locally via Gemini Nano • {c.messages.length} turns saved on this device</span>
          {c.messages.length > 0 && <button className="link" onClick={c.clear}>clear chat</button>}
        </div>
      </div>
    </div>
  )
}
