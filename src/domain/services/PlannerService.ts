import type { ITaskRepository } from '../ports/ITaskRepository'
import type { INanoService } from '../ports/INanoService'
import type { TaskItem, Priority } from '../entities/Task'
import { createTask, createTaskId } from '../entities/Task'
import type { JournalEntry } from '../entities/JournalEntry'
import type { ChatSession } from '../entities/Chat'

export class PlannerService {
  constructor(
    private readonly tasks: ITaskRepository,
    private readonly nano: INanoService,
  ) {}

  loadTasks(): TaskItem[] { return this.tasks.loadTasks() }

  save(tasks: TaskItem[]) {
    const r = this.tasks.saveTasks(tasks)
    if (!r.ok) throw new Error(r.error || 'Save failed')
    return tasks
  }

  toggleStatus(id: string) {
    const tasks = this.loadTasks()
    const next = tasks.map((t) => {
      if (t.id !== id) return t
      const nextStatus: TaskItem['status'] = t.status === 'todo' ? 'doing' : t.status === 'doing' ? 'done' : 'todo'
      return { ...t, status: nextStatus, updatedAt: new Date().toISOString() }
    })
    return this.save(next)
  }

  addManual(title: string, priority: Priority = 'medium', note = ''): TaskItem[] {
    if (!title.trim()) throw new Error('Title required')
    const tasks = [...this.loadTasks(), createTask(title, priority, note)]
    return this.save(tasks)
  }

  remove(id: string) {
    const next = this.loadTasks().filter((t) => t.id !== id)
    return this.save(next)
  }

  async suggestFromNotebook(notes: JournalEntry[], chats: ChatSession[]): Promise<TaskItem[]> {
    const context = [
      'NOTEBOOK',
      notes.slice(-6).map((n) => `- ${n.title}: ${n.summary || n.content.slice(0, 240)}`).join('\n'),
      '',
      'CHATS',
      chats.flatMap((s) => s.messages.slice(-4).map((m) => `- [${s.title}] ${m.role}: ${m.content.slice(0, 180)}`)).join('\n'),
      '',
      'Ask: list 3-5 concrete todos with priority. Format one per line as "• HIGH/ MEDIUM/ LOW — title". No extra text.',
    ].join('\n')

    let raw = ''
    try { raw = await this.nano.prompt(context) } catch {
      // Fallback — make one generic task if offline
      return this.addManual('Review latest notebook & chat and pick one focus', 'medium', 'Nano offline — fallback. Enable Nano for smart suggestions.')
    }

    const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 6)
    const now = new Date().toISOString()
    const suggested: TaskItem[] = lines.map((line, i) => {
      const m = line.match(/^(?:•|-|\*)\s*(HIGH|MEDIUM|LOW|1|2|3)?\s*[-—:]?\s*(.*)$/i)
      let pri: Priority = 'medium'
      let title = line
      if (m) {
        const p = (m[1] || '').toUpperCase()
        if (p === 'HIGH' || p === '1') pri = 'high'
        else if (p === 'LOW' || p === '3') pri = 'low'
        title = (m[2] || line).trim()
      } else {
        // look for inline HIGH
        if (/high/i.test(line)) pri = 'high'
        else if (/low/i.test(line)) pri = 'low'
        title = line.replace(/^(?:•|-|\*)\s*/, '').trim()
      }
      if (!title) title = `Suggested task ${i + 1}`
      return { id: createTaskId(), title: title.slice(0, 120), priority: pri, status: 'todo' as const, note: 'From Nano suggest', createdAt: now, updatedAt: now }
    }).filter((t) => t.title.length > 2)

    if (!suggested.length) {
      return this.addManual('Tidy sources and pick one next step', 'medium', 'Nano returned no clear tasks — try rephrasing notebook notes.')
    }
    const merged = [...suggested, ...this.loadTasks()]
    return this.save(merged)
  }

  async closeAll(): Promise<TaskItem[]> {
    const next = this.loadTasks().map((t) => (t.status === 'done' ? t : { ...t, status: 'done' as const, updatedAt: new Date().toISOString() }))
    return this.save(next)
  }
}
