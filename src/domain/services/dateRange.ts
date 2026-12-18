// Shared date-range filter for every back-office list (notes, chats,
// recordings): inclusive YYYY-MM-DD bounds in local time.

export interface DateRange {
  /** Inclusive YYYY-MM-DD lower bound; empty = unbounded. */
  from?: string
  /** Inclusive YYYY-MM-DD upper bound; empty = unbounded. */
  to?: string
}

/** Local YYYY-MM-DD for a Date (never UTC-sliced — lists are local-day UI). */
export function localDayString(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Local YYYY-MM-DD for an ISO timestamp; '' when unparseable. */
export function isoLocalDay(iso: string): string {
  const t = Date.parse(iso ?? '')
  if (Number.isNaN(t)) return ''
  return localDayString(new Date(t))
}

/** True when the timestamp's local day falls inside the inclusive range. */
export function withinDateRange(iso: string, range: DateRange): boolean {
  const from = range.from?.trim()
  const to = range.to?.trim()
  if (!from && !to) return true
  const day = isoLocalDay(iso)
  if (!day) return false
  if (from && day < from) return false
  if (to && day > to) return false
  return true
}

/** Convenience bounds for the list date filter (all / today / yesterday / last week). */
export function dateRangePreset(preset: 'today' | 'yesterday' | 'last7' | 'all', now: Date = new Date()): DateRange {
  if (preset === 'all') return {}
  const to = localDayString(now)
  if (preset === 'today') return { from: to, to }
  if (preset === 'yesterday') {
    const y = new Date(now)
    y.setDate(y.getDate() - 1)
    const day = localDayString(y)
    return { from: day, to: day }
  }
  const start = new Date(now)
  start.setDate(start.getDate() - 6)
  return { from: localDayString(start), to }
}

/** Sort modes shared by the three lists (newest by the given timestamp). */
export type ListSort = 'newest' | 'oldest' | 'title'

export function sortByTimestamp<T>(items: T[], mode: ListSort, timeOf: (item: T) => string, titleOf: (item: T) => string): T[] {
  const copy = [...items]
  if (mode === 'title') return copy.sort((a, b) => titleOf(a).localeCompare(titleOf(b)))
  return copy.sort((a, b) => {
    const diff = (timeOf(a) ?? '').localeCompare(timeOf(b) ?? '')
    return mode === 'oldest' ? diff : -diff
  })
}

/** Table-header sorting shared by the three lists: click a column to sort,
 *  click again to flip direction. Dates default newest-first, titles A–Z,
 *  counts high-first. */
export type SortKey = 'date' | 'title' | 'count'
export type SortDir = 'asc' | 'desc'
export interface SortSpec {
  key: SortKey
  dir: SortDir
}

export function nextSort(cur: SortSpec, key: SortKey): SortSpec {
  if (cur.key === key) return { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' }
  return { key, dir: key === 'title' ? 'asc' : 'desc' }
}

export function sortItems<T>(
  items: T[],
  spec: SortSpec,
  timeOf: (item: T) => string,
  titleOf: (item: T) => string,
  countOf: (item: T) => number = () => 0,
): T[] {
  const copy = [...items]
  const cmp = (a: T, b: T): number => {
    if (spec.key === 'title') return titleOf(a).localeCompare(titleOf(b))
    if (spec.key === 'count') return countOf(a) - countOf(b)
    return (timeOf(a) ?? '').localeCompare(timeOf(b) ?? '')
  }
  return copy.sort((a, b) => (spec.dir === 'asc' ? cmp(a, b) : -cmp(a, b)))
}
