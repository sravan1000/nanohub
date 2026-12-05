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
        className="info-btn info-btn-soft"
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
                <p className="muted small">{friendlyTag} • made for you</p>
              </div>
              <button className="btn btn-icon" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="modal-body">
              <p className="modal-lead">{app.desc}</p>
              {app.why && <p className="muted">{app.why}</p>}
              <ul className="help-list-simple">
                <li>quiet & private — stays on your device</li>
                <li>remembers what you wrote, so you don’t have to</li>
                <li>takes seconds, not setup</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
