export type AppView = 'home' | 'apps' | 'day1' | 'day2'

export function resolveViewFromHash(hash: string): AppView {
  if (hash === '#/day1') return 'day1'
  if (hash === '#/day2') return 'day2'
  if (hash === '#/chat') return 'day2'
  if (hash === '#/apps') return 'apps'
  return 'home'
}

export function viewToHash(view: AppView): string {
  if (view === 'day1') return '#/day1'
  if (view === 'day2') return '#/day2'
  if (view === 'apps') return '#/apps'
  return ''
}
