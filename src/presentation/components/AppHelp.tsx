import { useState } from 'react'
import type { AppInfo } from '../../domain/entities/AppConfig'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)

  const friendlyTag = app.day === 1 ? 'today' : `day ${app.day}`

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
          <div className="modal-card modal-card-simple" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="app-icon small-icon">{app.icon}</span>
              <div className="flex-1">
                <h3>{app.title}</h3>
                <p className="muted small">{friendlyTag} • private notebook</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p className="modal-lead">{app.desc}</p>
              <p className="muted">Add a title, a link, or a few lines. Save once. Later ask Nano — “what did I save about links?” — and it answers from your notes only.</p>
              <ul className="help-list-simple">
                <li>keeps links + text together per note</li>
                <li>asks Google Nano on this device, no cloud</li>
                <li>search + export stays plain and fast</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
