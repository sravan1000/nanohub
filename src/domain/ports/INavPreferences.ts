export type NavPosition = 'left' | 'right' | 'bottom'

// Navigation bar placement behind a port so presentation never touches
// localStorage directly (AGENTS §3). The user picks left / right /
// bottom in settings; the choice applies to the hub and every app.
export interface INavPreferences {
  load(): NavPosition
  save(position: NavPosition): void
}
