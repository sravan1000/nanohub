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
    title: 'Nano NoteBook',
    desc: 'Add anything — a link, a note, an idea — and ask Nano about it. Google-like notebook that stays on your device.',
    status: 'live',
    icon: '⊞',
    why: 'Your private notebook — every other app builds on what you add here',
  },
  { day: 2, id: 'chat', title: 'Nano Chat', desc: 'Chat like ChatGPT — asks watch your notebook and answers on-device. Free, private, no key.', status: 'live', icon: '◎', why: 'Your chat that remembers — every other app can call its memory' },
  { day: 3, id: 'chat', title: 'Agent Chat + Tasks', desc: 'Persistent chat with memory + tasks. Remembers who you are and what you care about.', status: 'soon', icon: '◉' },
  { day: 4, id: 'notes', title: 'Inbox → Ideas', desc: 'Capture raw notes, Nano clusters them into projects and next steps.', status: 'soon', icon: '≡' },
  { day: 5, id: 'writer', title: 'Writer Coach', desc: 'Daily writing prompts and rewrite with Nano. Learns your voice from journals.', status: 'soon', icon: '✎' },
  { day: 6, id: 'health', title: 'Focus Tracker', desc: 'Track focus, mood, sleep - Nano spots patterns from journals.', status: 'soon', icon: '⬣' },
  { day: 7, id: 'brief', title: 'Daily Briefing', desc: 'Morning briefing that reads your memory and prepares today.', status: 'soon', icon: '∴' },
]
