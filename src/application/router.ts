export type AppView = 'home' | 'apps' | 'notebook' | 'chat'

export function resolveViewFromHash(hash: string): AppView {
  if (hash === '#/notebook') return 'notebook'
  if (hash === '#/chat') return 'chat'
  if (hash === '#/apps') return 'apps'
  // legacy hashes — silent redirect to new nice names
  if (hash === '#/day1') return 'notebook'
  if (hash === '#/day2') return 'chat'
  return 'home'
}

export function viewToHash(view: AppView): string {
  if (view === 'notebook') return '#/notebook'
  if (view === 'chat') return '#/chat'
  if (view === 'apps') return '#/apps'
  return ''
}
