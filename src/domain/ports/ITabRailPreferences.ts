// ENG-029 — tab-rail persistence behind a port so AppTabs never
// touches localStorage directly (AGENTS §3).
export interface ITabRailPreferences {
  loadCollapsed(storageId: string): boolean | null
  saveCollapsed(storageId: string, collapsed: boolean): void
}
