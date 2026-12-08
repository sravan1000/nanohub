import { useCallback, useState } from 'react'
import type { AgentRun } from '../../domain/entities/Agent'
import { getContainer } from '../container'

export function useAgent() {
  const [runs, setRuns] = useState<AgentRun[]>(() => {
    try { return getContainer().agentService.loadRuns() } catch { return [] }
  })
  const [goal, setGoal] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    const { agentService } = getContainer()
    setRuns(agentService.loadRuns())
  }, [])

  const run = useCallback(async () => {
    const g = goal.trim()
    if (!g || busy) return
    setError('')
    setBusy(true)
    try {
      const { agentService, journalRepo, chatRepo } = getContainer()
      const notes = journalRepo.loadEntries()
      const chats = chatRepo.loadSessions()
      const created = await agentService.run(g, notes, chats)
      setRuns(agentService.loadRuns())
      setGoal('')
      return created
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
    } finally { setBusy(false) }
  }, [goal, busy])

  const remove = useCallback((id: string) => {
    const { agentService } = getContainer()
    agentService.delete(id)
    setRuns(agentService.loadRuns())
  }, [])

  return { runs, goal, setGoal, busy, error, run, remove, refresh }
}
