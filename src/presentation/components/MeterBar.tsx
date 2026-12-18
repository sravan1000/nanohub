interface MeterBarProps {
  label: string
  pct: number
  valueLabel: string
  ariaLabel: string
}

/**
 * Shared proportion bar used in both Reports (StatsPanel) and Settings (Storage).
 */
export default function MeterBar({ label, pct, valueLabel, ariaLabel }: MeterBarProps) {
  const clamped = Math.max(0, Math.min(100, pct))
  return (
    <div className="bar-row" role="img" aria-label={ariaLabel}>
      <span className="bar-label" aria-hidden="true">{label}</span>
      <span className="bar-track" aria-hidden="true">
        <span className="bar-fill" style={{ width: `${clamped}%` }} />
      </span>
      <span className="bar-pct muted tiny" aria-hidden="true">{valueLabel}</span>
    </div>
  )
}
