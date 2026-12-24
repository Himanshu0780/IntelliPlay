import { Gamepad2 } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Badge from '../ui/Badge'
import Skeleton from '../ui/Skeleton'
import { gameLabel, titleCase } from '../../utils/labels'

const RESULT_VARIANT = { win: 'success', loss: 'danger', draw: 'default' }

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function RecentGamesList({ games, loading }) {
  if (loading) {
    return (
      <Card>
        <CardContent className="space-y-3 py-5">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </CardContent>
      </Card>
    )
  }

  if (games.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
          <Gamepad2 className="h-6 w-6 text-content-muted" />
          <p className="font-medium text-content">No games yet</p>
          <p className="text-sm text-content-muted">Start your first challenge and it&rsquo;ll show up here.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="divide-y divide-border p-0">
        {games.map((game, i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-content">{gameLabel(game.game_type)}</p>
              <p className="truncate text-xs text-content-muted">
                {titleCase(game.difficulty)} · {formatDuration(game.duration_seconds)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Badge variant={RESULT_VARIANT[game.result]} className="capitalize">
                {game.result}
              </Badge>
              <span className="text-xs text-content-muted">{formatDate(game.created_at)}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
