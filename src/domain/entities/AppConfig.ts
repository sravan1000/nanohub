export type AppId = 'notebook' | 'chat' | 'summary' | 'export'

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
    id: 'export',
    title: 'Nano Export',
    desc: 'turn saved notes into a video, slides, or a podcast episode — review the script, then it makes the file.',
    icon: '▣',
    why: 'your notes, exported — a film, a deck, or an episode, on one board',
  },
]
