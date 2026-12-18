/** CRIT-042 — the one undo window for every delete in every app.
 *  The `deleted` toast lives this long, and hook/component snapshots
 *  expire on the same clock, so "how long can I undo?" has exactly
 *  one answer (6s) on every surface. */
export const UNDO_WINDOW_MS = 6000
