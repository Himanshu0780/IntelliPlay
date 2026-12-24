import { useCallback, useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import { Card, CardContent } from '../components/ui/Card'
import Button from '../components/ui/Button'
import TicTacToeBoard from '../components/games/TicTacToeBoard'
import AiThinkingIndicator from '../components/games/AiThinkingIndicator'
import AchievementToastStack from '../components/common/AchievementToastStack'
import { useAchievementToasts } from '../hooks/useAchievementToasts'
import { useSettings } from '../context/settingsContext'
import { useSound } from '../hooks/useSound'
import api from '../services/api'

const DIFFICULTIES = ['easy', 'medium', 'hard']
const EMPTY_BOARD = Array(9).fill('')

const RESULT_COPY = {
  win: { text: 'You won! 🎉', className: 'text-success' },
  loss: { text: 'AI won this round', className: 'text-danger' },
  draw: { text: "It's a draw", className: 'text-content-muted' },
}

function messageForError(err) {
  if (err.response?.status === 400) return err.response.data?.detail || 'Illegal move.'
  if (err.response) return 'Something went wrong. Please try again.'
  if (err.request) return 'Unable to connect to the server.'
  return 'Something went wrong. Please try again.'
}

function DifficultySelector({ value, onChange, disabled }) {
  return (
    <div className="inline-flex rounded-xl border border-border bg-surface-alt/60 p-1">
      {DIFFICULTIES.map((d) => (
        <button
          key={d}
          onClick={() => onChange(d)}
          aria-pressed={value === d}
          disabled={disabled}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            value === d ? 'bg-primary text-on-primary' : 'text-content-muted hover:text-content'
          }`}
        >
          {d}
        </button>
      ))}
    </div>
  )
}

function ScorePill({ label, value, className }) {
  return (
    <div className="text-center">
      <p className={`font-display text-xl font-bold ${className}`}>{value}</p>
      <p className="text-xs text-content-muted">{label}</p>
    </div>
  )
}

export default function TicTacToePage() {
  const { settings } = useSettings()
  const playSound = useSound()
  const { queue: achievementQueue, announce: announceAchievements, dismiss: dismissAchievement } = useAchievementToasts()
  const [difficulty, setDifficulty] = useState(settings.default_difficulty)
  const [board, setBoard] = useState(EMPTY_BOARD)
  const [status, setStatus] = useState('in_progress')
  const [winningLine, setWinningLine] = useState(null)
  const [startedAt, setStartedAt] = useState(null)
  const [aiMoveTimesMs, setAiMoveTimesMs] = useState([])
  const [isAiThinking, setIsAiThinking] = useState(false)
  const [error, setError] = useState('')
  const [sessionScore, setSessionScore] = useState({ win: 0, loss: 0, draw: 0 })

  const startNewGame = useCallback(async (nextDifficulty) => {
    setError('')
    try {
      const { data } = await api.post('/tictactoe/game')
      setBoard(data.board)
      setStatus('in_progress')
      setWinningLine(null)
      setStartedAt(data.started_at)
      setAiMoveTimesMs([])
      if (nextDifficulty) setDifficulty(nextDifficulty)
    } catch (err) {
      setError(messageForError(err))
    }
  }, [])

  useEffect(() => {
    startNewGame()
    // Intentionally runs once on mount only — difficulty changes call
    // startNewGame explicitly via handleDifficultyChange instead, so
    // picking a difficulty mid-game doesn't fight with this effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleDifficultyChange(next) {
    if (next === difficulty || isAiThinking) return
    startNewGame(next)
  }

  async function handleCellClick(position) {
    if (status !== 'in_progress' || board[position] !== '' || isAiThinking) return

    const boardBeforeMove = board
    const optimisticBoard = [...board]
    optimisticBoard[position] = 'X'
    setBoard(optimisticBoard)
    setIsAiThinking(true)
    setError('')

    try {
      const { data } = await api.post('/tictactoe/move', {
        board: boardBeforeMove,
        position,
        difficulty,
        started_at: startedAt,
        ai_move_times_ms: aiMoveTimesMs,
      })
      setBoard(data.board)
      setStatus(data.status)
      setWinningLine(data.winning_line)
      setAiMoveTimesMs(data.ai_move_times_ms)
      announceAchievements(data.newly_unlocked_achievements)
      playSound(data.status === 'in_progress' ? 'move' : data.status)
      if (data.status !== 'in_progress') {
        setSessionScore((prev) => ({ ...prev, [data.status]: prev[data.status] + 1 }))
      }
    } catch (err) {
      setBoard(boardBeforeMove)
      setError(messageForError(err))
    } finally {
      setIsAiThinking(false)
    }
  }

  const result = RESULT_COPY[status]

  return (
    <PageContainer className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <ScorePill label="You" value={sessionScore.win} className="text-success" />
          <ScorePill label="AI" value={sessionScore.loss} className="text-danger" />
          <ScorePill label="Draws" value={sessionScore.draw} className="text-content-muted" />
        </div>
        <DifficultySelector value={difficulty} onChange={handleDifficultyChange} disabled={isAiThinking} />
      </div>

      <div className="mx-auto w-full max-w-sm">
        <Card>
          <CardContent className="flex flex-col items-center gap-5 py-8">
            <div className="flex h-5 items-center">
              {isAiThinking ? (
                <AiThinkingIndicator />
              ) : result ? (
                <p className={`text-sm font-medium ${result.className}`}>{result.text}</p>
              ) : (
                <p className="text-sm text-content-muted">Your turn</p>
              )}
            </div>

            <TicTacToeBoard
              board={board}
              onCellClick={handleCellClick}
              disabled={status !== 'in_progress' || isAiThinking}
              winningLine={winningLine}
            />

            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}

            <Button variant="secondary" onClick={() => startNewGame()}>
              <RotateCcw className="h-4 w-4" /> {status === 'in_progress' ? 'Restart' : 'Play Again'}
            </Button>
          </CardContent>
        </Card>
      </div>
      <AchievementToastStack queue={achievementQueue} onDismiss={dismissAchievement} />
    </PageContainer>
  )
}
