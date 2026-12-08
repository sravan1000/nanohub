import { useCallback, useState } from 'react'
import type { TaskItem, Priority } from '../../domain/entities/Task'
import { getContainer } from '../container'

export function usePlanner() {
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try { return getContainer().plannerService.loadTasks() } catch { return [] }
  })
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState<Priority>('medium')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const refresh = useCallback(() => {
    const { plannerService } = getContainer()
    setTasks(plannerService.loadTasks())
  }, [])

  const add = useCallback(async () => {
    if (!title.trim()) return
    setError('')
    try {
      const { plannerService } = getContainer()
      const next = plannerService.addManual(title, priority)
      setTasks(next)
      setTitle('')
    } catch (e: unknown) { setError(String(e)) }
  }, [title, priority])

  const cycle = useCallback((id: string) => {
    const { plannerService } = getContainer()
    setTasks(plannerService.toggleStatus(id))
  }, [])

  const remove = useCallback((id: string) => {
    const { plannerService } = getContainer()
    setTasks(plannerService.remove(id))
  }, [])

  const suggest = useCallback(async () => {
    setBusy(true); setError('')
    try {
      const { plannerService, journalRepo, chatRepo } = getContainer()
      const notes = journalRepo.loadEntries()
      const chats = chatRepo.loadSessions()
      const next = await plannerService.suggestFromNotebook(notes, chats)
      setTasks(next)
    } catch (e: unknown) { setError(String(e)) } finally { setBusy(false) }
  }, [])

  return { tasks, setTasks, title, setTitle, priority, setPriority, busy, error, add, cycle, remove, suggest, refresh }
}
