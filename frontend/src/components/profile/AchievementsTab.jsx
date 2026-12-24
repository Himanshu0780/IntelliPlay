import { Trophy, Lock } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import { useAchievements } from '../../hooks/useAchievements'

function AchievementCard({ achievement }) {
  const { unlocked, title, description, progress, threshold } = achievement
  const percent = Math.min(100, Math.round((progress / threshold) * 100))

  return (
    <Card className={unlocked ? 'border-warning/30' : ''}>
      <CardContent className="flex items-start gap-3 py-4">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            unlocked ? 'bg-warning/15' : 'bg-surface-alt'
          }`}
        >
          {unlocked ? <Trophy className="h-5 w-5 text-warning" /> : <Lock className="h-4 w-4 text-content-muted" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className={`font-display font-semibold ${unlocked ? 'text-content' : 'text-content-muted'}`}>{title}</p>
          <p className="mt-0.5 text-xs text-content-muted">{description}</p>
          {!unlocked && (
            <div className="mt-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
                <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-content-muted">
                {progress}/{threshold}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default function AchievementsTab() {
  const { data: achievements, isLoading } = useAchievements()

  if (isLoading || !achievements) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-content-muted">Loading…</CardContent>
      </Card>
    )
  }

  const unlockedCount = achievements.filter((a) => a.unlocked).length

  return (
    <div className="space-y-4">
      <p className="text-sm text-content-muted">
        {unlockedCount} of {achievements.length} unlocked
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {achievements.map((a) => (
          <AchievementCard key={a.key} achievement={a} />
        ))}
      </div>
    </div>
  )
}
