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
          <div key={s.label} className="stat-card">
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
            {s.sub && <div className="muted tiny">{s.sub}</div>}
          </div>
        ))}
      </div>
      {bars && bars.length > 0 && (
        <div className="stats-bars">
          {bars.map((b) => {
            const pct = Math.round(b.pct)
            return (
              <div key={b.label} className="bar-row" role="img" aria-label={`${b.label}: ${pct} percent`}>
                <span className="bar-label" aria-hidden="true">{b.label}</span>
                <span className="bar-track" aria-hidden="true"><span className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, b.pct))}%` }} /></span>
                <span className="bar-pct muted tiny" aria-hidden="true">{pct}%</span>
              </div>
            )
          })}
        </div>
      )}
      {note && <p className="muted tiny center" style={{ marginTop: 12 }}>{note}</p>}
    </div>
  )
}
