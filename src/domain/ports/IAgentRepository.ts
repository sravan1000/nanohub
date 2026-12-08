import type { AgentRun } from '../entities/Agent'

export interface AgentResult { ok: boolean; error?: string }

export interface IAgentRepository {
  loadRuns(): AgentRun[]
  saveRuns(runs: AgentRun[]): AgentResult
  getRun(id: string): AgentRun | undefined
  clearRuns(): AgentResult
}
