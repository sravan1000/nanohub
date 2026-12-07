import { useState } from 'react'
import type { AppInfo } from '../../domain/entities/AppConfig'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)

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
                <p className="muted small">made for you</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p className="modal-lead">{app.desc}</p>
              <p className="muted">{app.why}</p>
              <ul className="help-list-simple">
                <li><strong>Private by design</strong> — nothing leaves this browser, stored only in localStorage.</li>
                <li><strong>On-device AI</strong> — Google Nano (Chrome Built-in) runs locally, no cloud, no API key.</li>
                <li>Free open model — no license, no key needed.</li>
              </ul>
              <p className="muted tiny">No account, no tracking. Tap ← to exit.</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
