import type { JournalEntry, Mood } from '../../domain/entities/JournalEntry'

export function sampleEntries(): JournalEntry[] {
  const today = new Date().toISOString().slice(0, 10)
  const e1: JournalEntry = {
    id: 'seed-2',
    title: 'Automation Idea',
    content: 'Thought about automations. If the hub remembers journals, tomorrow\'s app could be automation planner - schedule "tomorrow 9am summarize yesterday and suggest 3 tasks". That + email? Or quick actions. I like idea of agents that run on time and recall memory.',
    mood: 'thoughtful' as Mood,
    summary: 'Ideated automation planner: daily 9am summary + suggested tasks using remembered journals.',
    date: today,
    createdAt: new Date().toISOString(),
  }
  const e2: JournalEntry = {
    id: 'seed-1',
    title: 'Day 1 - Started Nano Hub',
    content: 'Today I started building a daily hub for Gemini Nano in the browser. Idea is simple: one app per day, all on-device, remembers everything. Day 1 is memory journal - I want to be able to write daily and ask "what did I think about Nano last week?" and get an answer without cloud. I\'m excited because on-device feels private and fast.',
    mood: 'excited' as Mood,
    summary: 'Started Nano Hub daily apps idea. Focus is on-device private AI that remembers. Day 1 is memory journal for future Q&A.',
    date: today,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  }
  return [e1, e2].reverse()
}
