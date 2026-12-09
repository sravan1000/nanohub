export type AppId = 'notebook' | 'chat' | 'planner' | 'agent' | 'summary'

export interface AppInfo {
  id: AppId
  title: string
  desc: string
  icon: string
  why?: string
}

export const APPS: AppInfo[] = [
  {
    id: 'notebook',
    title: 'Nano NoteBook',
    desc: 'Add a link, a note, or an idea — then ask Nano about it. Fast, private, always on this device.',
    icon: '⊞',
    why: 'Your private notebook — the memory every other app builds on',
  },
  {
    id: 'chat',
    title: 'Nano Chat',
    desc: 'Chat with Nano like ChatGPT. It watches your notebook and answers on-device — free, no key.',
    icon: '◎',
    why: 'Your chat that remembers — every other app can call its memory',
  },
  {
    id: 'planner',
    title: 'Nano Planner',
    desc: 'Turn notebook + chats into a clear today — Nano suggests tasks, you check them off.',
    icon: '☑',
    why: 'Your today-plan from everything you already saved — no extra app',
  },
  {
    id: 'agent',
    title: 'Nano Agent',
    desc: 'Give it a goal — it plans, acts, and reflects step by step, using your notebook + chats. Off-the-shelf loop, no key.',
    icon: '⬢',
    why: 'Your small on-device agent — put a goal in, it does the steps',
  },
  {
    id: 'summary',
    title: 'Nano Summary',
    desc: 'Live mic → transcript → notes + short summary. Talk, it keeps notes on this device.',
    icon: '◐',
    why: 'Your listen-and-note helper — no cloud, no key, private by design',
  },
]
