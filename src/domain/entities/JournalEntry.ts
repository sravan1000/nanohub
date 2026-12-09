export type Mood = 'excited' | 'focused' | 'calm' | 'thoughtful' | 'tired' | 'grateful' | 'neutral'

export interface JournalEntry {
  id: string
  title: string
  content: string
  link?: string // optional URL the user saved with the note
  starred?: boolean // user favourite — filterable in saved notes
  mood: Mood
  summary: string
  date: string // YYYY-MM-DD
  createdAt: string // ISO
  updatedAt?: string
}

export interface CreateJournalEntryInput {
  title?: string
  content: string
  link?: string
  starred?: boolean
  mood?: Mood
  summary?: string
  date?: string
}

export const MOODS: Mood[] = ['excited', 'focused', 'calm', 'thoughtful', 'tired', 'grateful', 'neutral']

export function createJournalEntryId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

export function toJournalEntry(input: CreateJournalEntryInput): JournalEntry {
  const id = createJournalEntryId()
  const now = new Date().toISOString()
  return {
    id,
    title: input.title?.trim() || `Note ${new Date().toLocaleDateString()}`,
    content: input.content.trim(),
    link: input.link?.trim() || undefined,
    mood: input.mood || 'neutral',
    summary: input.summary || '',
    date: input.date || now.slice(0, 10),
    createdAt: now,
  }
}
