export interface GamificationProfile {
  xp: number
  lastActiveDay: string | null
  streak: number
  unlocked: string[]
  questCounts: Record<string, number>
  questDay: string | null
  summarySaves: number
}

export interface AchievementDef {
  id: string
  title: string
  hint: string
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-note', title: 'first note', hint: 'save your first note' },
  { id: 'ten-notes', title: 'note keeper', hint: 'save 10 notes' },
  { id: 'first-chat', title: 'first hello', hint: 'send your first chat' },
  { id: 'first-task', title: 'task done', hint: 'finish your first task' },
  { id: 'first-agent', title: 'agent run', hint: 'complete your first agent run' },
  { id: 'first-summary', title: 'first listen', hint: 'save a summary to your notebook' },
  { id: 'streak-3', title: '3-day streak', hint: 'show up 3 days in a row' },
]

export interface QuestDef {
  id: string
  app: 'notebook' | 'chat' | 'planner' | 'agent' | 'summary'
  title: string
  target: number
  xp: number
}

export const QUESTS: QuestDef[] = [
  { id: 'q-note', app: 'notebook', title: 'save 1 note today', target: 1, xp: 8 },
  { id: 'q-chat', app: 'chat', title: 'send 1 chat today', target: 1, xp: 6 },
  { id: 'q-task', app: 'planner', title: 'finish 1 task today', target: 1, xp: 8 },
  { id: 'q-agent', app: 'agent', title: 'run the agent today', target: 1, xp: 12 },
  { id: 'q-listen', app: 'summary', title: 'save 1 listen today', target: 1, xp: 10 },
]

export const LEVEL_THRESHOLDS = [0, 50, 150, 300, 500, 800, 1200, 1800, 2600, 3800, 5500]

export function questsForApp(app?: QuestDef['app']): { def: QuestDef; count: number }[] {
  return QUESTS.filter((q) => !app || q.app === app).map((def) => ({ def, count: 0 }))
}

export function levelForXp(xp: number): number {
  let lvl = 1
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (xp >= LEVEL_THRESHOLDS[i]!) lvl = i + 1
  }
  return lvl
}

export interface XpProgress {
  level: number
  current: number
  next: number | null
  pct: number
}

export function progressForXp(xp: number): XpProgress {
  const level = levelForXp(xp)
  const current = LEVEL_THRESHOLDS[level - 1]!
  const next = level < LEVEL_THRESHOLDS.length ? LEVEL_THRESHOLDS[level]! : null
  const pct = next ? Math.min(100, Math.round(((xp - current) / (next - current)) * 100)) : 100
  return { level, current, next, pct }
}

export function emptyProfile(): GamificationProfile {
  return {
    xp: 0,
    lastActiveDay: null,
    streak: 0,
    unlocked: [],
    questCounts: {},
    questDay: null,
    summarySaves: 0,
  }
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function dayAfter(day: string): string {
  const [y, m, dd] = day.split('-').map(Number)
  return todayKey(new Date(y!, m! - 1, dd! + 1))
}

export interface AwardInput {
  xp: number
  achievement?: string
  questId?: string
  summarySave?: boolean
}

export interface AwardEvent {
  kind: 'levelup' | 'achievement' | 'quest'
  title: string
  detail?: string
}

export interface AwardResult {
  profile: GamificationProfile
  levelUp: boolean
  achievement: string | null
  questDone: string | null
  streakMilestone?: string
}

export function applyAction(prev: GamificationProfile, input: AwardInput, day: string): AwardResult {
  const prevLevel = levelForXp(prev.xp)
  let streak = prev.streak
  if (prev.lastActiveDay !== day) {
    streak = prev.lastActiveDay && dayAfter(prev.lastActiveDay) === day ? prev.streak + 1 : 1
  }
  let unlocked = [...prev.unlocked]
  let achievement: string | null = null
  const tryUnlock = (id: string) => {
    if (!unlocked.includes(id)) {
      unlocked.push(id)
      achievement ??= id
    }
  }
  if (input.achievement) tryUnlock(input.achievement)
  if (streak >= 3) tryUnlock('streak-3')

  const questCounts = prev.questDay === day ? { ...prev.questCounts } : {}
  let questDone: string | null = null
  const def = QUESTS.find((q) => q.id === input.questId)
  if (def) {
    const count = (questCounts[def.id] ?? 0) + 1
    questCounts[def.id] = count
    if (count >= def.target && (prev.questCounts[def.id] ?? 0) < def.target) questDone = def.id
  }

  const xp = prev.xp + input.xp + (questDone ? QUESTS.find((q) => q.id === questDone)!.xp : 0)
  const profile: GamificationProfile = {
    xp,
    lastActiveDay: day,
    streak,
    unlocked,
    questCounts,
    questDay: day,
    summarySaves: prev.summarySaves + (input.summarySave ? 1 : 0),
  }
  return {
    profile,
    levelUp: levelForXp(xp) > prevLevel,
    achievement,
    questDone,
    streakMilestone: streak >= 3 && prev.streak < 3 ? 'streak-3' : undefined,
  }
}
