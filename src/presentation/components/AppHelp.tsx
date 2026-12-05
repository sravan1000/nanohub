import { useState } from 'react'
import type { AppInfo } from '../../domain/entities/AppConfig'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        className="info-btn"
        onClick={() => setOpen(true)}
        title={`About ${app.title}`}
        aria-label={`About ${app.title}`}
      >
        i
      </button>
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="app-icon small-icon">{app.icon}</span>
              <div className="flex-1">
                <h3>Day {app.day} — {app.title}</h3>
                <p className="muted small">{app.status === 'live' ? 'Live • on-device' : 'Coming soon'} • Gemini Nano</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p><strong>What it does:</strong> {app.desc}</p>
              {app.why && <p><strong>Why it exists:</strong> {app.why}</p>}
              <ul className="help-list">
                <li>Runs 100% on-device (Chrome Built-in AI) — no cloud, no API key</li>
                <li>Reuses Day 1 memory (localStorage) so agents remember context</li>
                <li>Private by design — your data never leaves this browser</li>
              </ul>
              <p className="muted small">This info lives in <code>src/domain/entities/AppConfig.ts</code>. Edit there to update every app's help.</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
