import { useState } from 'react'
import { Grid3x3 } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Badge from '../ui/Badge'
import FilterSelect from './FilterSelect'
import { useSudokuHistory } from '../../hooks/useSudokuHistory'
import { algorithmLabel, sudokuOutcome } from '../../utils/labels'


function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function SudokuHistoryTab() {
  const [difficulty, setDifficulty] = useState('')
  const [completionStatus, setCompletionStatus] = useState('')
  const { data: sessions, isLoading } = useSudokuHistory({ difficulty, completionStatus })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <FilterSelect label="Difficulty" value={difficulty} onChange={setDifficulty} options={['easy', 'medium', 'hard', 'expert']} />
        <FilterSelect label="Status" value={completionStatus} onChange={setCompletionStatus} options={['completed', 'abandoned']} />
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-content-muted">Loading…</CardContent>
        </Card>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Grid3x3 className="h-6 w-6 text-content-muted" />
            <p className="font-medium text-content">No sessions found</p>
            <p className="text-sm text-content-muted">Try different filters, or solve a puzzle.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {sessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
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
      )}
    </div>
  )
}
