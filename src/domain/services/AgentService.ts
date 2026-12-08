import type { IAgentRepository } from '../ports/IAgentRepository'
import type { INanoService } from '../ports/INanoService'
import type { AgentRun, AgentStep } from '../entities/Agent'
import { createRunId, makeTitle } from '../entities/Agent'
import type { JournalEntry } from '../entities/JournalEntry'
import type { ChatSession } from '../entities/Chat'

function stepId(): string { return Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }

export class AgentService {
  constructor(
    private readonly repo: IAgentRepository,
    private readonly nano: INanoService,
  ) {}

  loadRuns(): AgentRun[] { return this.repo.loadRuns() }
  getRun(id: string) { return this.repo.getRun(id) }

  async run(goal: string, notes: JournalEntry[], chats: ChatSession[]): Promise<AgentRun> {
    const trimmed = goal.trim()
    if (!trimmed) throw new Error('Goal required')

    const runId = createRunId()
    const now = new Date().toISOString()
    const base: AgentRun = { id: runId, goal: trimmed, status: 'running', steps: [], createdAt: now, updatedAt: now }
    const all = this.repo.loadRuns()
    this.repo.saveRuns([base, ...all])

    const context = [
      `Goal: ${trimmed}`,
      '',
      'NOTEBOOK (last):',
      notes.slice(-5).map((n) => `- ${n.title}: ${n.summary || n.content.slice(0, 200)}`).join('\n') || 'none',
      '',
      'RECENT CHATS:',
      chats.flatMap((s) => s.messages.slice(-3).map((m) => `${m.role}: ${m.content.slice(0, 140)}`)).join('\n') || 'none',
    ].join('\n')

    let planRaw = ''
    try {
      planRaw = await this.nano.prompt(
        `${context}\n\nBreak this goal into 3 numbered steps (plan). One step per line as "1. ...". Keep each under 18 words. No extra text.`
      )
    } catch {
      // Fallback — still produce steps so agent loop keeps working offline
      planRaw = `1. Review notebook & chats for ${trimmed.slice(0, 50)}\n2. Draft a tiny first action\n3. Check what changed and pick next step`
    }

    const planLines = planRaw.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3)
    const steps: AgentStep[] = []
    const t0 = new Date().toISOString()
    steps.push({ id: stepId(), type: 'plan', content: planLines.join('\n') || 'Plan ready', createdAt: t0 })

    // act — first step as action
    let actRaw = ''
    try {
      actRaw = await this.nano.prompt(`${context}\n\nAction for step 1: ${planLines[0] || 'Start'}. One concrete action, under 30 words.`)
    } catch {
      actRaw = `Start with the first step from your plan.`
    }
    steps.push({ id: stepId(), type: 'act', content: actRaw.trim() || 'Action draft ready', createdAt: new Date().toISOString() })

    // reflect
    let reflectRaw = ''
    try {
      reflectRaw = await this.nano.prompt(`${context}\n\nReflect: after acting, what would you check next? One short sentence.`)
    } catch {
      reflectRaw = `Check if the first step moved things forward — then repeat.`
    }
    steps.push({ id: stepId(), type: 'reflect', content: reflectRaw.trim() || 'Reflection done', createdAt: new Date().toISOString() })

    const done: AgentRun = {
      id: runId,
      goal: trimmed,
      title: makeTitle(trimmed),
      status: 'done',
      steps,
      createdAt: t0,
      updatedAt: new Date().toISOString(),
    } as AgentRun

    const current = this.repo.loadRuns()
    const idx = current.findIndex((r) => r.id === runId)
    const next = idx === -1 ? [done, ...current] : current.map((r) => (r.id === runId ? { ...r, ...done } : r))
    const res = this.repo.saveRuns(next)
    if (!res.ok) throw new Error(res.error || 'Save failed')
    return done
  }

  delete(id: string) {
    const next = this.loadRuns().filter((r) => r.id !== id)
    return this.repo.saveRuns(next)
  }

  clear() { return this.repo.clearRuns() }
}
