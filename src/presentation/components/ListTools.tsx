import { Button, TextField } from '@mui/material'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import type { SortKey, SortSpec } from '../../domain/services/dateRange'

export type DateChip = 'all' | 'today' | 'yesterday' | 'last7' | 'custom'

const PRESETS: Array<{ id: Exclude<DateChip, 'custom'>; label: string }> = [
  { id: 'all', label: 'all' },
  { id: 'today', label: 'today' },
  { id: 'yesterday', label: 'yesterday' },
  { id: 'last7', label: 'last week' },
]

interface DateSegProps {
  chip: DateChip
  onPreset: (preset: 'all' | 'today' | 'yesterday' | 'last7') => void
  onCustom: () => void
  from: string
  to: string
  onFrom: (v: string) => void
  onTo: (v: string) => void
  idPrefix: string
  fromLabel: string
  toLabel: string
  groupLabel: string
}

/** The one date filter for every list: all / today / yesterday / last week /
 *  custom (from–to inputs appear only for custom). */
export function DateSeg({ chip, onPreset, onCustom, from, to, onFrom, onTo, idPrefix, fromLabel, toLabel, groupLabel }: DateSegProps) {
  return (
    <>
      <div className="bo-seg" role="group" aria-label={groupLabel}>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="bo-seg-btn"
            aria-pressed={chip === p.id}
            onClick={() => onPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="bo-seg-btn"
          aria-pressed={chip === 'custom'}
          onClick={onCustom}
        >
          custom
        </button>
      </div>
      {chip === 'custom' && (
        <span className="bo-custom-dates">
          <label className="tiny muted" htmlFor={`${idPrefix}-from`}>from</label>
          <TextField id={`${idPrefix}-from`} type="date" size="small" value={from} onChange={(e) => onFrom(e.target.value)} className="g-input-sm bo-date-input" slotProps={{ input: { 'aria-label': fromLabel } }} />
          <label className="tiny muted" htmlFor={`${idPrefix}-to`}>to</label>
          <TextField id={`${idPrefix}-to`} type="date" size="small" value={to} onChange={(e) => onTo(e.target.value)} className="g-input-sm bo-date-input" slotProps={{ input: { 'aria-label': toLabel } }} />
        </span>
      )}
    </>
  )
}

interface SortThProps {
  label: string
  sortKey: SortKey
  spec: SortSpec
  onSort: (key: SortKey) => void
  className?: string
}

/** Sortable table column header: click to sort, click again to flip. */
export function SortTh({ label, sortKey, spec, onSort, className }: SortThProps) {
  const active = spec.key === sortKey
  const Icon = active ? (spec.dir === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown
  return (
    <button
      type="button"
      className={active ? `bo-th is-sorted${className ? ` ${className}` : ''}` : `bo-th${className ? ` ${className}` : ''}`}
      onClick={() => onSort(sortKey)}
      aria-label={`Sort by ${label}${active ? `, currently ${spec.dir === 'asc' ? 'ascending' : 'descending'}` : ''}`}
      title={`Sort by ${label}`}
    >
      {label} <Icon size={13} aria-hidden="true" />
    </button>
  )
}

/** Quiet footer action row under a list table (export / import / clear). */
export function BoActions({ children }: { children: React.ReactNode }) {
  return <div className="bo-actions">{children}</div>
}

export function QuietButton({ children, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="text" className="g-btn g-btn-text g-btn-small" {...props}>
      {children}
    </Button>
  )
}
