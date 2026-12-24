import { Grid3x3 } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Badge from '../ui/Badge'
import Skeleton from '../ui/Skeleton'
import { algorithmLabel, sudokuOutcome } from '../../utils/labels'


function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function RecentSudokuList({ sessions, loading }) {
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

  if (sessions.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
          <Grid3x3 className="h-6 w-6 text-content-muted" />
          <p className="font-medium text-content">No puzzles yet</p>
          <p className="text-sm text-content-muted">Solve your first Sudoku and it&rsquo;ll show up here.</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="divide-y divide-border p-0">
        {sessions.map((session, i) => (
          <div key={i} className="flex items-center justify-between gap-3 px-5 py-3.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium capitalize text-content">{session.difficulty}</p>
              <p className="truncate text-xs text-content-muted">
                {algorithmLabel(session.algorithm)} · {formatDuration(session.solving_time_seconds)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <Badge variant={sudokuOutcome(session).variant}>{sudokuOutcome(session).label}</Badge>
              <span className="text-xs text-content-muted">{formatDate(session.created_at)}</span>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
