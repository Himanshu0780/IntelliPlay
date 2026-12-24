import { useState } from 'react'
import { Gamepad2 } from 'lucide-react'
import { Card, CardContent } from '../ui/Card'
import Badge from '../ui/Badge'
import FilterSelect from './FilterSelect'
import { useMatches } from '../../hooks/useMatches'
import { gameLabel, titleCase } from '../../utils/labels'

const RESULT_VARIANT = { win: 'success', loss: 'danger', draw: 'default' }

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function MatchHistoryTab() {
  const [gameType, setGameType] = useState('')
  const [result, setResult] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const { data: matches, isLoading } = useMatches({ gameType, result, difficulty })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <FilterSelect label="Game" value={gameType} onChange={setGameType} options={[{ value: 'chess', label: gameLabel('chess') }, { value: 'tictactoe', label: gameLabel('tictactoe') }]} />
        <FilterSelect label="Result" value={result} onChange={setResult} options={['win', 'loss', 'draw']} />
        <FilterSelect label="Difficulty" value={difficulty} onChange={setDifficulty} options={['easy', 'medium', 'hard']} />
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-content-muted">Loading…</CardContent>
        </Card>
      ) : matches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Gamepad2 className="h-6 w-6 text-content-muted" />
            <p className="font-medium text-content">No matches found</p>
            <p className="text-sm text-content-muted">Try different filters, or play a game.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0">
            {matches.map((match) => (
              <div key={match.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-content">{gameLabel(match.game_type)}</p>
                  <p className="truncate text-xs text-content-muted">
                    vs {match.opponent} · {titleCase(match.difficulty)} · {formatDuration(match.duration_seconds)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Badge variant={RESULT_VARIANT[match.result]} className="capitalize">
                    {match.result}
                  </Badge>
                  <span className="text-xs text-content-muted">{formatDate(match.created_at)}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  )
}
