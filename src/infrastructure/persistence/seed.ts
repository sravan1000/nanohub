import type { JournalEntry, Mood } from '../../domain/entities/JournalEntry'

export function sampleEntries(): JournalEntry[] {
  const today = new Date().toISOString().slice(0, 10)
  const e1: JournalEntry = {
    id: 'seed-2',
    title: 'Article I want to remember',
    links: ['https://web.dev/articles/gemini-nano'],
    content: 'Gemini Nano in Chrome runs on-device. It can summarize, rewrite, and answer from local context without sending data to cloud. I want my notebook to do that — save the link plus a line or two, then ask “what was that web.dev piece about?” and get an answer.',
    mood: 'thoughtful' as Mood,
    summary: 'Saved web.dev Gemini Nano article — wants notebook to answer about saved links on-device.',
    date: today,
    createdAt: new Date().toISOString(),
  }
  const e2: JournalEntry = {
    id: 'seed-1',
    title: 'Started nano hub',
    links: [],
    content: 'Started a small hub. One page, one link or one thought, then ask “what did I save about X?” It should feel like a notebook, not a dashboard. Quick to add, easy to search.',
    mood: 'excited' as Mood,
    summary: 'Wants a tiny private notebook: drop a link or a line, ask Nano about it later.',
    date: today,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  }
  return [e1, e2].reverse()
}
