export type AppView = 'home' | 'apps' | 'settings' | 'reports' | 'notebook' | 'chat' | 'summary' | 'export'

export function resolveViewFromHash(hash: string): AppView {
  if (hash === '#/notebook') return 'notebook'
  if (hash === '#/chat') return 'chat'
  if (hash === '#/summary') return 'summary'
  if (hash === '#/export') return 'export'
  // Legacy names for the export board (it was Nano Video first).
  if (hash === '#/video') return 'export'
  if (hash === '#/settings') return 'settings'
  if (hash === '#/reports') return 'reports'
  if (hash === '#/apps') return 'apps'
  if (hash === '#/day1') return 'notebook'
  if (hash === '#/day2') return 'chat'
  return 'home'
}

export function viewToHash(view: AppView): string {
  if (view === 'notebook') return '#/notebook'
  if (view === 'chat') return '#/chat'
  if (view === 'summary') return '#/summary'
  if (view === 'export') return '#/export'
  if (view === 'settings') return '#/settings'
  if (view === 'reports') return '#/reports'
  if (view === 'apps') return '#/apps'
  return ''
}
