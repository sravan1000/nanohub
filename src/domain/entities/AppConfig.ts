export interface AppInfo {
  day: number
  id: string
  title: string
  desc: string
  status: 'live' | 'soon'
  icon: string
  why?: string
}

export const APPS: AppInfo[] = [
  {
    day: 1,
    id: 'journal',
    title: 'Local Notebook LLM',
    desc: 'Save a link, a note, or both — then ask Gemini Nano about it. Private notebook that actually answers.',
    status: 'live',
    icon: '▣',
    why: 'Your first on-device AI notebook — every other app builds on these notes',
  },
  { day: 2, id: 'planner', title: 'Automation Planner', desc: 'Schedule agent workflows that run daily: 9am summary, idea generator, task planner.', status: 'soon', icon: '◷' },
  { day: 3, id: 'chat', title: 'Agent Chat + Tasks', desc: 'Persistent chat with memory + tasks. Remembers who you are and what you care about.', status: 'soon', icon: '◉' },
  { day: 4, id: 'notes', title: 'Inbox → Ideas', desc: 'Capture raw notes, Nano clusters them into projects and next steps.', status: 'soon', icon: '≡' },
  { day: 5, id: 'writer', title: 'Writer Coach', desc: 'Daily writing prompts and rewrite with Nano. Learns your voice from journals.', status: 'soon', icon: '✎' },
  { day: 6, id: 'health', title: 'Focus Tracker', desc: 'Track focus, mood, sleep - Nano spots patterns from journals.', status: 'soon', icon: '⬣' },
  { day: 7, id: 'brief', title: 'Daily Briefing', desc: 'Morning briefing that reads your memory and prepares today.', status: 'soon', icon: '∴' },
]
