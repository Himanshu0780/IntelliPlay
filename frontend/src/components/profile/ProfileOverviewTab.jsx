import { Gamepad2, Percent, Grid3x3, Flame } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Badge from '../ui/Badge'
import StatCard from '../dashboard/StatCard'

function formatWinRate(rate) {
  return `${Math.round((rate ?? 0) * 100)}%`
}

export default function ProfileOverviewTab({ profile, isLoading }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 py-6">
          <Badge variant="primary" className="text-sm">
            {profile?.achievement_level ?? '—'}
          </Badge>
          <p className="text-sm text-content-muted">
            {profile?.achievements_unlocked ?? 0} of {profile?.achievements_total ?? 0} achievements unlocked
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={Gamepad2} label="Games Played" value={profile?.games_played ?? 0} loading={isLoading} />
        <StatCard icon={Percent} label="Win Rate" value={formatWinRate(profile?.win_rate)} loading={isLoading} />
        <StatCard icon={Grid3x3} label="Sudoku Solved" value={profile?.sudoku_solved ?? 0} loading={isLoading} />
        <StatCard icon={Flame} label="Current Streak" value={profile?.current_streak ?? 0} loading={isLoading} />
      </div>
    </div>
  )
}
