export type AppId = 'notebook' | 'chat' | 'summary'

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
    id: 'summary',
    title: 'Nano Summary',
    desc: 'Live mic → transcript → notes + short summary. Talk, it keeps notes on this device.',
    icon: '◐',
    why: 'Your listen-and-note helper — no cloud, no key, private by design',
  },
]
