import type { TaskItem } from '../entities/Task'

export interface TaskResult { ok: boolean; error?: string }

export interface ITaskRepository {
  loadTasks(): TaskItem[]
  saveTasks(tasks: TaskItem[]): TaskResult
  clearTasks(): TaskResult
}
