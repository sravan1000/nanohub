import { useState } from 'react'
import { Button, IconButton, InputAdornment, Menu, MenuItem, TextField } from '@mui/material'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, MoreVertical, X } from 'lucide-react'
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
  // CRIT-092 — a dropdown, not five pills: one value, five static
  // options, and the listbar row stays compact at every width.
  return (
    <>
      <TextField
        select
        size="small"
        value={chip}
        onChange={(e) => {
          const v = e.target.value as DateChip
          if (v === 'custom') onCustom()
          else onPreset(v)
        }}
        style={{ width: 'auto' }}
        slotProps={{ select: { 'aria-label': groupLabel } }}
      >
        {PRESETS.map((p) => (
          <MenuItem key={p.id} value={p.id}>{p.label}</MenuItem>
        ))}
        <MenuItem value="custom">custom</MenuItem>
      </TextField>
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

interface SearchFieldProps {
  value: string
  onChange: (v: string) => void
  placeholder: string
  ariaLabel: string
}

/** The one list search for every app (CRIT-080): a clear ✕ appears
 *  whenever text is present, so touch users never backspace a filter
 *  away character by character. */
export function SearchField({ value, onChange, placeholder, ariaLabel }: SearchFieldProps) {
  return (
    <TextField
      size="small"
      className="bo-search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      slotProps={{
        input: {
          'aria-label': ariaLabel,
          endAdornment: value ? (
            <InputAdornment position="end">
              <IconButton size="small" aria-label="Clear search" onClick={() => onChange('')}>
                <X size={15} aria-hidden="true" />
              </IconButton>
            </InputAdornment>
          ) : undefined,
        },
      }}
    />
  )
}

interface SortSelectProps {
  spec: SortSpec
  onSortKey: (key: SortKey) => void
  options: Array<{ key: SortKey; label: string }>
  ariaLabel: string
}

/** Phone-only sort control (CRIT-079): the sortable thead is hidden
 *  ≤759px, so lists carry this select in the listbar instead — same
 *  keys/labels as the desktop SortTh headers, same nextSort semantics
 *  (re-selecting the active key flips direction). */
export function SortSelect({ spec, onSortKey, options, ariaLabel }: SortSelectProps) {
  return (
    <span className="bo-phone-sort">
      <TextField
        select
        size="small"
        value={spec.key}
        onChange={(e) => onSortKey(e.target.value as SortKey)}
        style={{ width: 'auto' }}
        slotProps={{ select: { 'aria-label': ariaLabel } }}
      >
        {options.map((o) => (
          <MenuItem key={o.key} value={o.key}>{o.label}</MenuItem>
        ))}
      </TextField>
    </span>
  )
}

interface ExportMenuItem {
  label: string
  onClick: () => void
  title?: string
  /** Greys the item out (nothing in this scope to export yet) — the
   *  label carries the count/state so no tooltip is needed. */
  disabled?: boolean
}

/** CRIT-093 — export-family actions behind one export menu in the
 *  listbar instead of a horizontal queue of download buttons. Import
 *  and destructive clears stay visible in the footer itself. The
 *  trigger is a ⋮ icon button by default; pass `label` (notebook) to
 *  render a labelled "export" button with a chevron instead. */
export function ExportMenu({ items, disabled, label, ariaLabel = 'Export options' }: { items: ExportMenuItem[]; disabled?: boolean; label?: string; ariaLabel?: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      {label ? (
        <Button
          variant="outlined"
          size="small"
          className="bo-toolbar-btn"
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          disabled={disabled}
          title={ariaLabel}
          onClick={(e) => setAnchor(e.currentTarget)}
          endIcon={<ChevronDown size={15} aria-hidden="true" />}
        >
          {label}
        </Button>
      ) : (
        <IconButton
          size="small"
          aria-label={ariaLabel}
          aria-haspopup="menu"
          aria-expanded={anchor !== null}
          disabled={disabled}
          title={ariaLabel}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ width: 34, height: 34, borderRadius: '10px', color: 'text.secondary', '&:hover': { bgcolor: 'action.hover', color: 'text.primary' } }}
        >
          <MoreVertical size={17} aria-hidden="true" />
        </IconButton>
      )}
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
        {items.map((item) => (
          <MenuItem
            key={item.label}
            title={item.title}
            disabled={item.disabled}
            onClick={() => { setAnchor(null); item.onClick() }}
          >
            {item.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  )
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

