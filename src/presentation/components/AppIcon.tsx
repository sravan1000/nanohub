import { NotebookPen, MessagesSquare, AudioLines, Clapperboard } from 'lucide-react'
import type { AppId } from '../../domain/entities/AppConfig'

const MAP: Record<AppId, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  notebook: NotebookPen,
  chat: MessagesSquare,
  summary: AudioLines,
  export: Clapperboard,
}

export default function AppIcon({ id, fallback }: { id: AppId; fallback?: string }) {
  const Icon = MAP[id]
  if (!Icon) return <span>{fallback ?? '◈'}</span>
  return <Icon size={20} strokeWidth={2} aria-hidden="true" />
}
