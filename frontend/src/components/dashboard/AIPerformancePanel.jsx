import { Timer, Cpu, Clock } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Skeleton from '../ui/Skeleton'

function formatMs(ms) {
  return ms == null ? '—' : `${Math.round(ms)}ms`
}

function formatDuration(seconds) {
  if (seconds == null) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function AIPerformancePanel({ data, loading }) {
  const metrics = [
    { icon: Timer, label: 'Avg AI Response Time', value: formatMs(data?.avg_ai_move_time_ms) },
    { icon: Cpu, label: 'Total AI Moves', value: data?.total_ai_moves ?? 0 },
    { icon: Clock, label: 'Avg Game Duration', value: formatDuration(data?.avg_game_duration_seconds) },
  ]

  return (
    <Card>
      <CardContent className="grid grid-cols-1 divide-y divide-border py-1 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-3 px-4 py-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt">
              <m.icon className="h-4 w-4 text-content-muted" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-content-muted">{m.label}</p>
              {loading ? (
                <Skeleton className="mt-1 h-5 w-14" />
              ) : (
                <p className="font-display font-semibold text-content">{m.value}</p>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
