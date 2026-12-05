import { useState } from 'react'
import type { AppInfo } from '../../domain/entities/AppConfig'

interface Props {
  app: AppInfo
}

export default function AppHelp({ app }: Props) {
  const [open, setOpen] = useState(false)
  const tag = app.day === 1 ? 'today' : `day ${app.day}`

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
                <p className="muted small">{tag} • made for you</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p className="modal-lead">{app.desc}</p>
              <p className="muted">Add links or notes here, then ask Nano — it answers only from what you saved, on this device.</p>
              <ul className="help-list-simple">
                <li>keeps links + text together per source</li>
                <li>asks Google Nano on this device, no cloud</li>
                <li>quick-add link or note, search, export</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
