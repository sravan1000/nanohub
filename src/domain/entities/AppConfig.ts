export type AppId = 'notebook' | 'chat' | 'idea-inbox' | 'coach' | 'focus' | 'briefing' | 'planner'

export interface AppInfo {
  id: AppId
  title: string
  desc: string
  tag: string // user label: 'today' or 'soon' — no day numbers in UI
  status: 'live' | 'soon'
  icon: string
  why?: string
}

export const APPS: AppInfo[] = [
  {
    id: 'notebook',
    title: 'Nano NoteBook',
    desc: 'Add anything — a link, a note, an idea — and ask Nano about it. Google-like notebook that stays on your device.',
    tag: 'today',
    status: 'live',
    icon: '⊞',
    why: 'Your private notebook — every other app builds on what you add here',
  },
  {
    id: 'chat',
    title: 'Nano Chat',
    desc: 'Chat like ChatGPT — watches your notebook and answers on-device. Free, private, no key.',
    tag: 'today',
    status: 'live',
    icon: '◎',
    why: 'Your chat that remembers — every other app can call its memory',
  },
  { id: 'idea-inbox', title: 'Inbox → Ideas', desc: 'Capture raw notes, Nano clusters them into projects and next steps.', tag: 'soon', status: 'soon', icon: '≡' },
  { id: 'coach', title: 'Writer Coach', desc: 'Daily writing prompts and rewrite with Nano. Learns your voice from your notebook.', tag: 'soon', status: 'soon', icon: '✎' },
  { id: 'focus', title: 'Focus Tracker', desc: 'Track focus, mood, sleep — Nano spots patterns from your notebook.', tag: 'soon', status: 'soon', icon: '⬣' },
  { id: 'briefing', title: 'Daily Briefing', desc: 'Morning briefing that reads your notebook and prepares today.', tag: 'soon', status: 'soon', icon: '∴' },
  { id: 'planner', title: 'Automation Planner', desc: 'Schedule small workflows that run daily: 9am summary, idea generator, task planner.', tag: 'soon', status: 'soon', icon: '◷' },
]
