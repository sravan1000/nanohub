export type AppId = 'notebook' | 'chat' | 'summary' | 'video'

export interface AppInfo {
  id: AppId
  title: string
  desc: string
  icon: string
  why?: string
}

// CRIT-029 — hub voice (§1: lowercase, plain, user-perspective, no dev
// jargon). This copy renders on home, explore, and in AppHelp, so it
// must read like the hero, not like docs.
export const APPS: AppInfo[] = [
  {
    id: 'notebook',
    title: 'Nano NoteBook',
    desc: 'add a link, a note, or an idea — then ask about it later, right here.',
    icon: '⊞',
    why: 'your private notebook — the memory every other app builds on',
  },
  {
    id: 'chat',
    title: 'Nano Chat',
    desc: 'chat with something that remembers your notebook. ask, and it answers from what you saved.',
    icon: '◎',
    why: 'your chat that remembers — every other app can call its memory',
  },
  {
    id: 'summary',
    title: 'Nano Summary',
    desc: 'talk, and it keeps notes for you — transcript, a short summary, and action items, right here.',
    icon: '◐',
    why: 'your listen-and-note helper — talk, it keeps notes right here',
  },
  {
    id: 'video',
    title: 'Nano Video',
    desc: 'turn saved notes into short videos — pick a few notes, choose a size, and watch it made.',
    icon: '▣',
    why: 'your notes as little films — made here, from what you saved',
  },
]
