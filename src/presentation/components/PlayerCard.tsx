import { Flame, Target } from 'lucide-react'
import type { AppId } from '../../domain/entities/AppConfig'
import { QUESTS } from '../../domain/entities/Gamification'
import type { GamificationProfile, XpProgress } from '../../domain/entities/Gamification'

interface Props {
  profile: GamificationProfile
  progress: XpProgress
  app: AppId
}

export default function PlayerCard({ profile, progress, app }: Props) {
  const quest = QUESTS.find((q) => q.app === app)
  const questCount = quest ? Math.min(profile.questCounts[quest.id] ?? 0, quest.target) : 0
  const questDone = quest ? questCount >= quest.target : false
  return (
    <div className="player-card" aria-label="your progress">
      <div className="player-level">
        <span className="lvl-badge">lvl {progress.level}</span>
        <span className="muted tiny">{profile.xp} xp{progress.next ? ` · next ${progress.next}` : ' · max'}</span>
      </div>
      <div className="xp-bar" role="progressbar" aria-valuenow={progress.pct} aria-valuemin={0} aria-valuemax={100} aria-label="level progress">
        <div className="xp-fill" style={{ width: `${progress.pct}%` }} />
      </div>
      <div className="player-meta">
        <span className="streak" title="day streak"><Flame size={13} aria-hidden="true" /> {profile.streak} day streak</span>
        {quest && (
          <span className={questDone ? 'quest-chip is-done' : 'quest-chip'} title="today's quest">
            <Target size={13} aria-hidden="true" /> {quest.title}
            <span className="muted"> · {questCount}/{quest.target}</span>
          </span>
        )}
      </div>
    </div>
  )
}
