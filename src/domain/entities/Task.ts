export type TaskStatus = 'todo' | 'doing' | 'done'
export type Priority = 'low' | 'medium' | 'high'

export interface TaskItem {
  id: string
  title: string
  note?: string
  priority: Priority
  status: TaskStatus
  createdAt: string
  updatedAt: string
}

export function createTaskId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function createTask(title: string, priority: Priority = 'medium', note = ''): TaskItem {
  const now = new Date().toISOString()
  return { id: createTaskId(), title: title.trim(), priority, status: 'todo', note: note.trim(), createdAt: now, updatedAt: now }
}
