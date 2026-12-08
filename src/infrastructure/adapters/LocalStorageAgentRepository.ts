import type { AgentRun } from '../../domain/entities/Agent'
import type { IAgentRepository, AgentResult } from '../../domain/ports/IAgentRepository'

const KEY = 'nano-hub:agent:v1'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

export class LocalStorageAgentRepository implements IAgentRepository {
  loadRuns(): AgentRun[] {
    try { return safeParse<AgentRun[]>(localStorage.getItem(KEY), []) } catch { return [] }
  }

  saveRuns(runs: AgentRun[]): AgentResult {
    try {
      const sorted = [...runs].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      localStorage.setItem(KEY, JSON.stringify(sorted))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed' }
    }
  }

  getRun(id: string): AgentRun | undefined {
    return this.loadRuns().find((r) => r.id === id)
  }

  clearRuns(): AgentResult {
    try { localStorage.removeItem(KEY); return { ok: true } } catch (e: unknown) { return { ok: false, error: String(e) } }
  }
}
