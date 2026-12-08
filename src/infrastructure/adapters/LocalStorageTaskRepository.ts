import type { TaskItem } from '../../domain/entities/Task'
import type { ITaskRepository, TaskResult } from '../../domain/ports/ITaskRepository'

const KEY = 'nano-hub:tasks:v1'

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try { return JSON.parse(raw) as T } catch { return fallback }
}

export class LocalStorageTaskRepository implements ITaskRepository {
  loadTasks(): TaskItem[] {
    try { return safeParse<TaskItem[]>(localStorage.getItem(KEY), []) } catch { return [] }
  }

  saveTasks(tasks: TaskItem[]): TaskResult {
    try {
      const sorted = [...tasks].sort((a, b) => {
        const order: Record<string, number> = { todo: 0, doing: 1, done: 2 }
        const d = (order[a.status] ?? 9) - (order[b.status] ?? 9)
        return d !== 0 ? d : new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      })
      localStorage.setItem(KEY, JSON.stringify(sorted))
      return { ok: true }
    } catch (e: unknown) {
      return { ok: false, error: e instanceof Error ? e.message : 'Save failed' }
    }
  }

  clearTasks(): TaskResult {
    try { localStorage.removeItem(KEY); return { ok: true } } catch (e: unknown) { return { ok: false, error: String(e) } }
  }
}
