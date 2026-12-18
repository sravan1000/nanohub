import MeterBar from './MeterBar'
import { SurfaceCard } from './Surface'

export interface StatItem {
  label: string
  value: string | number
  sub?: string
}

export interface BarItem {
  label: string
  pct: number
}

export default function StatsPanel({ stats, bars, note }: { stats: StatItem[]; bars?: BarItem[]; note?: string }) {
  return (
    <div className="stats-panel">
      <div className="stats-grid">
        {stats.map((s) => (
          <SurfaceCard key={s.label} inset className="stat-card">
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
            {s.sub && <div className="muted tiny">{s.sub}</div>}
          </SurfaceCard>
        ))}
      </div>
      {bars && bars.length > 0 && (
        <SurfaceCard inset className="stats-bars">
          {bars.map((b) => {
            const pct = Math.round(b.pct)
            return (
              <MeterBar
                key={b.label}
                label={b.label}
                pct={b.pct}
                valueLabel={`${pct}%`}
                ariaLabel={`${b.label}: ${pct} percent`}
              />
            )
          })}
        </SurfaceCard>
      )}
      {note && <p className="muted tiny" style={{ marginTop: 12, marginBottom: 0 }}>{note}</p>}
    </div>
  )
}
