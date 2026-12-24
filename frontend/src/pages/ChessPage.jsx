import { useCallback, useEffect, useState } from 'react'
import { RotateCcw, Undo2, Flag } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import { Card, CardContent } from '../components/ui/Card'
import Button from '../components/ui/Button'
import ChessBoard from '../components/games/ChessBoard'
import ChessMoveHistory from '../components/games/ChessMoveHistory'
import PromotionDialog from '../components/games/PromotionDialog'
import AiThinkingIndicator from '../components/games/AiThinkingIndicator'
import AchievementToastStack from '../components/common/AchievementToastStack'
import { useAchievementToasts } from '../hooks/useAchievementToasts'
import { useSettings } from '../context/settingsContext'
import { useSound } from '../hooks/useSound'
import { destinationsFrom, isPromotionMove, pieceAt } from '../utils/chess'
import api from '../services/api'

const DIFFICULTIES = ['easy', 'medium', 'hard']

function resultText(status, winner) {
  if (status === 'checkmate') return winner === 'human' ? 'Checkmate — you won! 🎉' : 'Checkmate — AI wins'
  if (status === 'stalemate') return 'Stalemate — draw'
  if (status === 'draw') return "It's a draw"
  if (status === 'resigned') return 'You resigned — AI wins'
  return null
}

function soundForResult(data) {
  if (data.status === 'checkmate') return data.winner === 'human' ? 'win' : 'loss'
  if (data.status === 'resigned') return 'loss'
  if (data.status === 'stalemate' || data.status === 'draw') return 'draw'
  return 'move'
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

export default function ChessPage() {
  const { settings } = useSettings()
  const playSound = useSound()
  const { queue: achievementQueue, announce: announceAchievements, dismiss: dismissAchievement } = useAchievementToasts()
  const [difficulty, setDifficulty] = useState(settings.default_difficulty)

  const [fen, setFen] = useState(null)
  const [legalMoves, setLegalMoves] = useState([])
  const [isCheck, setIsCheck] = useState(false)
  const [selectedSquare, setSelectedSquare] = useState(null)
  const [lastMove, setLastMove] = useState(null)
  const [pendingPromotion, setPendingPromotion] = useState(null)

  const [startedAt, setStartedAt] = useState(null)
  const [aiMoveTimesMs, setAiMoveTimesMs] = useState([])
  const [fenHistory, setFenHistory] = useState([])
  const [moveHistory, setMoveHistory] = useState([])

  const [status, setStatus] = useState('in_progress')
  const [winner, setWinner] = useState(null)
  const [sessionScore, setSessionScore] = useState({ win: 0, loss: 0, draw: 0 })

  const [isAiThinking, setIsAiThinking] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [confirmingResign, setConfirmingResign] = useState(false)
  const [error, setError] = useState('')

  const startNewGame = useCallback(async (nextDifficulty) => {
    setError('')
    setIsLoading(true)
    try {
      const { data } = await api.post('/chess/game')
      setFen(data.fen)
      setLegalMoves(data.legal_moves)
      setIsCheck(data.is_check)
      setStartedAt(data.started_at)
      setAiMoveTimesMs([])
      setFenHistory([])
      setMoveHistory([])
      setSelectedSquare(null)
      setLastMove(null)
      setPendingPromotion(null)
      setStatus('in_progress')
      setWinner(null)
      setConfirmingResign(false)
      if (nextDifficulty) setDifficulty(nextDifficulty)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    startNewGame()
    // Runs once on mount only — difficulty changes go through
    // handleDifficultyChange explicitly instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function applyMoveResult(data, humanUci) {
    setFen(data.fen)
    setLegalMoves(data.legal_moves)
    setIsCheck(data.is_check)
    setAiMoveTimesMs(data.ai_move_times_ms)
    setStatus(data.status)
    setWinner(data.winner)
    announceAchievements(data.newly_unlocked_achievements)
    playSound(soundForResult(data))

    const newLastMove = data.ai_move
      ? { from: data.ai_move.uci.slice(0, 2), to: data.ai_move.uci.slice(2, 4) }
      : humanUci
        ? { from: humanUci.slice(0, 2), to: humanUci.slice(2, 4) }
        : null
    setLastMove(newLastMove)

    setMoveHistory((prev) => [...prev, data.human_move, data.ai_move].filter(Boolean))
    setFenHistory((prev) => [...prev, data.fen])

    if (data.status !== 'in_progress') {
      setSessionScore((prev) => {
        if (data.winner === 'human') return { ...prev, win: prev.win + 1 }
        if (data.winner === 'ai') return { ...prev, loss: prev.loss + 1 }
        return { ...prev, draw: prev.draw + 1 }
      })
    }
  }

  async function submitMove(uci) {
    setSelectedSquare(null)
    setPendingPromotion(null)
    setError('')
    setIsAiThinking(true)
    try {
      const { data } = await api.post('/chess/move', {
        fen,
        move: uci,
        difficulty,
        started_at: startedAt,
        ai_move_times_ms: aiMoveTimesMs,
      })
      applyMoveResult(data, uci)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsAiThinking(false)
    }
  }

  function handleSquareClick(square) {
    if (status !== 'in_progress' || isAiThinking) return
    setError('')

    if (selectedSquare) {
      const destinations = destinationsFrom(selectedSquare, legalMoves)
      if (destinations.includes(square)) {
        if (isPromotionMove(selectedSquare, square, legalMoves)) {
          setPendingPromotion({ from: selectedSquare, to: square })
        } else {
          submitMove(selectedSquare + square)
        }
        return
      }
    }

    const piece = pieceAt(fen, square)
    const isHumanTurn = fen.split(' ')[1] === 'w'
    if (piece && piece === piece.toUpperCase() && isHumanTurn) {
      setSelectedSquare(square)
    } else {
      setSelectedSquare(null)
    }
  }

  function handlePromotionChoice(pieceChar) {
    if (!pendingPromotion) return
    const { from, to } = pendingPromotion
    submitMove(`${from}${to}${pieceChar}`)
  }

  async function handleUndo() {
    if (fenHistory.length === 0 || isAiThinking) return
    setError('')
    try {
      const { data } = await api.post('/chess/undo', { fen_history: fenHistory })
      setFen(data.fen)
      setLegalMoves(data.legal_moves)
      setIsCheck(data.is_check)
      setFenHistory((prev) => prev.slice(0, -1))
      setMoveHistory((prev) => prev.slice(0, -2))
      setSelectedSquare(null)
      setLastMove(null)
      setStatus('in_progress')
      setWinner(null)
    } catch (err) {
      setError(messageForError(err))
    }
  }

  function handleResignClick() {
    if (status !== 'in_progress') return
    if (!confirmingResign) {
      setConfirmingResign(true)
      return
    }
    submitResign()
  }

  async function submitResign() {
    setConfirmingResign(false)
    setError('')
    try {
      const { data } = await api.post('/chess/move', {
        fen,
        difficulty,
        started_at: startedAt,
        ai_move_times_ms: aiMoveTimesMs,
        resign: true,
      })
      applyMoveResult(data, null)
    } catch (err) {
      setError(messageForError(err))
    }
  }

  function handleDifficultyChange(next) {
    if (next === difficulty || isLoading) return
    startNewGame(next)
  }

  if (!fen) {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-content-muted">Loading game…</div>
      </PageContainer>
    )
  }

  const result = resultText(status, winner)
  const selectedDestinations = selectedSquare ? destinationsFrom(selectedSquare, legalMoves) : []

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

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="mx-auto w-full max-w-lg space-y-4">
          <ChessBoard
            fen={fen}
            selectedSquare={selectedSquare}
            legalDestinations={selectedDestinations}
            lastMove={lastMove}
            isCheck={isCheck}
            onSquareClick={handleSquareClick}
          />
          {error && (
            <p role="alert" className="text-center text-sm text-danger">
              {error}
            </p>
          )}
        </div>

        <Card className="h-fit">
          <CardContent className="space-y-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-content-muted">AI Opponent</p>
              <p className="mt-1 font-display font-semibold capitalize text-content">{difficulty}</p>
            </div>

            <div className="flex h-5 items-center">
              {isAiThinking ? (
                <AiThinkingIndicator />
              ) : result ? (
                <p className="text-sm font-medium text-content">{result}</p>
              ) : isCheck ? (
                <p className="text-sm font-medium text-warning">Check!</p>
              ) : (
                <p className="text-sm text-content-muted">{fen.split(' ')[1] === 'w' ? 'Your turn' : "AI's turn"}</p>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-content-muted">Move History</p>
              <ChessMoveHistory moves={moveHistory} />
            </div>

            <div className="flex flex-col gap-2">
              <Button variant="secondary" size="sm" onClick={handleUndo} disabled={fenHistory.length === 0 || isAiThinking}>
                <Undo2 className="h-4 w-4" /> Undo
              </Button>
              <Button variant="ghost" size="sm" onClick={() => startNewGame()} disabled={isLoading}>
                <RotateCcw className="h-4 w-4" /> Restart
              </Button>
              <Button
                variant={confirmingResign ? 'danger' : 'ghost'}
                size="sm"
                onClick={handleResignClick}
                disabled={status !== 'in_progress'}
              >
                <Flag className="h-4 w-4" /> {confirmingResign ? 'Confirm Resign' : 'Resign'}
              </Button>
              {confirmingResign && (
                <button
                  onClick={() => setConfirmingResign(false)}
                  className="text-xs text-content-muted hover:text-content"
                >
                  Cancel
                </button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {pendingPromotion && (
        <PromotionDialog onChoose={handlePromotionChoice} onCancel={() => setPendingPromotion(null)} />
      )}
      <AchievementToastStack queue={achievementQueue} onDismiss={dismissAchievement} />
    </PageContainer>
  )
}
