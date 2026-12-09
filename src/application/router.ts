export type AppView = 'home' | 'apps' | 'notebook' | 'chat' | 'planner' | 'agent' | 'summary'

export function resolveViewFromHash(hash: string): AppView {
  if (hash === '#/notebook') return 'notebook'
  if (hash === '#/chat') return 'chat'
  if (hash === '#/planner') return 'planner'
  if (hash === '#/agent') return 'agent'
  if (hash === '#/summary') return 'summary'
  if (hash === '#/apps') return 'apps'
  if (hash === '#/day1') return 'notebook'
  if (hash === '#/day2') return 'chat'
  if (hash === '#/day3') return 'planner'
  return 'home'
}

export function viewToHash(view: AppView): string {
  if (view === 'notebook') return '#/notebook'
  if (view === 'chat') return '#/chat'
  if (view === 'planner') return '#/planner'
  if (view === 'agent') return '#/agent'
  if (view === 'summary') return '#/summary'
  if (view === 'apps') return '#/apps'
  return ''
}
