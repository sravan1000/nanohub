import { useState } from 'react'
import type { AppInfo } from '../../domain/entities/AppConfig'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)
  const tag = app.tag === 'today' ? 'today' : (app.tag || 'soon')

  return (
    <>
      <button className="g-info" onClick={() => setOpen(true)} title={`About ${app.title}`} aria-label={`About ${app.title}`}>
        i
      </button>
      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal-card modal-card-simple" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="app-icon small-icon">{app.icon}</span>
              <div className="flex-1">
                <h3>{app.title}</h3>
                <p className="muted small">{tag} • {app.status === 'live' ? 'live' : 'soon'}</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p className="modal-lead">{app.desc}</p>
              <p className="muted">{app.why}</p>
              <ul className="help-list-simple">
                <li><strong>Private by design</strong> — nothing leaves this browser, stored only in localStorage.</li>
                <li><strong>On-device AI</strong> — Google Nano (Chrome Built-in) runs locally, no cloud, no API key.</li>
                <li>Keeps links + text together per source; ask Nano and it answers only from what you saved.</li>
                <li>Quick-add link or note, search and export stay plain and fast.</li>
              </ul>
              <p className="muted tiny">No account, no tracking. Remove Nano Hub via ←.</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
