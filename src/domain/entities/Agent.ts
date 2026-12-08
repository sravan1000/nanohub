export type AgentStepType = 'plan' | 'act' | 'reflect'

export interface AgentStep {
  id: string
  type: AgentStepType
  content: string
  createdAt: string
}

export interface AgentRun {
  id: string
  goal: string
  status: 'idle' | 'running' | 'done' | 'error'
  steps: AgentStep[]
  createdAt: string
  updatedAt: string
}

export function createRunId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function makeTitle(goal: string): string {
  const t = goal.trim().replace(/\s+/g, ' ')
  if (!t) return 'New run'
  return t.length > 48 ? t.slice(0, 48) + '…' : t
}
