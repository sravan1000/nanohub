import type { NavPosition } from '../ports/INavPreferences'

/** Back-office default: the sidebar on the left. */
export const DEFAULT_NAV_POSITION: NavPosition = 'left'

export function normalizeNavPosition(value: string | null | undefined): NavPosition {
  // 'top' was the first-shipped header position; it is no longer
  // offered, so legacy values fall back to the left-sidebar default.
  return value === 'right' || value === 'bottom' || value === 'left' ? value : DEFAULT_NAV_POSITION
}
