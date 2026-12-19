import { ButtonBase } from '@mui/material'
import { ArrowUpRight } from 'lucide-react'
import { APPS, type AppId, type AppInfo } from '../../domain/entities/AppConfig'
import AppIcon from './AppIcon'
import { SurfaceCard } from './Surface'

interface AppIndexListProps {
  apps?: AppInfo[]
  onOpenApp: (id: AppId) => void
  ariaLabel?: string
}

/**
 * Numbered app directory rows for the Explore page (`#/apps`) — the single
 * app directory. Home carries no duplicate preview; `explore apps` leads here.
 */
export default function AppIndexList({ apps = APPS, onOpenApp, ariaLabel = 'Your apps' }: AppIndexListProps) {
  return (
    <SurfaceCard className="ui-app-index-card" role="region" aria-label={ariaLabel}>
      <div className="app-index">
        {apps.map((app, index) => (
          <ButtonBase
            key={app.id}
            type="button"
            className="app-row"
            onClick={() => onOpenApp(app.id)}
            aria-label={`Open ${app.title}`}
            sx={{ width: '100%', textAlign: 'left', justifyContent: 'flex-start', borderRadius: 0 }}
          >
            <span className="app-row-num" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
            <span className="app-row-icon" aria-hidden="true"><AppIcon id={app.id} fallback={app.icon} /></span>
            <span className="app-row-text">
              <span className="app-row-title" style={{ display: 'block' }}>{app.title}</span>
              <span className="app-row-desc" style={{ display: 'block' }}>{app.desc}</span>
              {app.why && <span className="app-row-why" style={{ display: 'block' }}>{app.why}</span>}
            </span>
            <span className="app-row-open">open <ArrowUpRight size={16} aria-hidden="true" /></span>
          </ButtonBase>
        ))}
      </div>
    </SurfaceCard>
  )
}
