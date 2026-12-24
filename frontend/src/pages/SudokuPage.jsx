import { useCallback, useEffect, useRef, useState } from 'react'
import { Eye, Lightbulb, RotateCcw, ShieldCheck, Sparkles, SquarePen, Wand2 } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import { Card, CardContent } from '../components/ui/Card'
import Button from '../components/ui/Button'
import Badge from '../components/ui/Badge'
import SudokuGrid from '../components/games/SudokuGrid'
import NumberPad from '../components/games/NumberPad'
import SudokuVisualization from '../components/games/SudokuVisualization'
import AchievementToastStack from '../components/common/AchievementToastStack'
import { useAchievementToasts } from '../hooks/useAchievementToasts'
import { useSettings } from '../context/settingsContext'
import { useSound } from '../hooks/useSound'
import api from '../services/api'

const DIFFICULTIES = ['easy', 'medium', 'hard', 'expert']
const EMPTY_GRID = Array.from({ length: 9 }, () => Array(9).fill(0))

function cloneGrid(grid) {
  return grid.map((row) => [...row])
}

function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function messageForError(err) {
  if (err.response?.status === 400) return err.response.data?.detail || 'Invalid puzzle.'
  if (err.response?.status === 422) return 'That grid is not shaped like a valid Sudoku board.'
  if (err.response) return 'Something went wrong. Please try again.'
  if (err.request) return 'Unable to connect to the server.'
  return 'Something went wrong. Please try again.'
}

function DifficultySelector({ value, onChange, disabled }) {
  return (
    <div className="inline-flex flex-wrap rounded-xl border border-border bg-surface-alt/60 p-1">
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

export default function SudokuPage() {
  const { settings } = useSettings()
  const playSound = useSound()
  const { queue: achievementQueue, announce: announceAchievements, dismiss: dismissAchievement } = useAchievementToasts()
  const [mode, setMode] = useState('playing') // 'playing' | 'custom-input'
  const [difficulty, setDifficulty] = useState(settings.default_difficulty)

  const [puzzle, setPuzzle] = useState(null) // original clues, 9x9, never mutated once set
  const [grid, setGrid] = useState(null) // current state
  const [selectedCell, setSelectedCell] = useState(null)
  const [conflicts, setConflicts] = useState(new Set())
  const [hintedCells, setHintedCells] = useState(new Set())
  const [completionAlgorithm, setCompletionAlgorithm] = useState('manual')

  const [startedAt, setStartedAt] = useState(null)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [isSolved, setIsSolved] = useState(false)
  const [solvedBy, setSolvedBy] = useState(null) // 'manual' if the player solved it; otherwise the solver that did
  const historySavedRef = useRef(false)

  const [customGrid, setCustomGrid] = useState(EMPTY_GRID)
  const [customError, setCustomError] = useState('')

  const [visualizationSteps, setVisualizationSteps] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  // --- puzzle lifecycle -------------------------------------------------------

  const loadPuzzle = useCallback(async (nextDifficulty) => {
    setError('')
    setIsLoading(true)
    try {
      const { data } = await api.post('/sudoku/generate', { difficulty: nextDifficulty })
      setPuzzle(data.puzzle)
      setGrid(cloneGrid(data.puzzle))
      setDifficulty(data.difficulty)
      setSelectedCell(null)
      setConflicts(new Set())
      setHintedCells(new Set())
      setCompletionAlgorithm('manual')
      setStartedAt(new Date().toISOString())
      setElapsedSeconds(0)
      setIsSolved(false)
      setSolvedBy(null)
      historySavedRef.current = false
      setMode('playing')
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPuzzle(difficulty)
    // Runs once on mount only — difficulty changes go through
    // handleDifficultyChange explicitly instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Timer — ticks once a second, freezes the moment the puzzle is solved.
  useEffect(() => {
    if (!startedAt || isSolved) return
    const start = new Date(startedAt).getTime()
    const tick = () => setElapsedSeconds(Math.floor((Date.now() - start) / 1000))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [startedAt, isSolved])

  const checkCompletion = useCallback(
    async (currentGrid, algorithmUsed) => {
      try {
        const payload = { grid: currentGrid }
        if (!historySavedRef.current) {
          payload.difficulty = difficulty
          payload.started_at = startedAt
          payload.algorithm = algorithmUsed
        }
        const firstCompletion = !historySavedRef.current
        const { data } = await api.post('/sudoku/validate', payload)
        setConflicts(new Set(data.conflicts.map(([r, c]) => `${r},${c}`)))
        setIsSolved(data.is_solved)
        if (data.is_solved && firstCompletion) {
          setSolvedBy(algorithmUsed) // whoever finished it first gets the credit — the player, or the Solve button
          if (algorithmUsed === 'manual') playSound('win') // no fanfare for a puzzle the machine solved
        }
        if (data.history_saved) historySavedRef.current = true
        announceAchievements(data.newly_unlocked_achievements)
      } catch (err) {
        setError(messageForError(err))
      }
    },
    [difficulty, startedAt, announceAchievements, playSound],
  )

  // --- cell editing -------------------------------------------------------------

  function handleSelectCell(row, col) {
    setSelectedCell({ row, col })
  }

  function handleEnterValue(value) {
    if (!selectedCell || isSolved) return
    const { row, col } = selectedCell
    if (puzzle[row][col] !== 0) return // clues aren't editable

    const next = cloneGrid(grid)
    next[row][col] = value
    setGrid(next)
    checkCompletion(next, completionAlgorithm)
  }

  function handleErase() {
    if (!selectedCell) return
    const { row, col } = selectedCell
    if (puzzle[row][col] !== 0) return
    const next = cloneGrid(grid)
    next[row][col] = 0
    setGrid(next)
    setHintedCells((prev) => {
      const copy = new Set(prev)
      copy.delete(`${row},${col}`)
      return copy
    })
    checkCompletion(next, completionAlgorithm)
  }

  useEffect(() => {
    function handleKeydown(e) {
      if (mode !== 'playing' || !selectedCell) return
      if (e.key >= '1' && e.key <= '9') handleEnterValue(Number(e.key))
      else if (e.key === 'Backspace' || e.key === 'Delete') handleErase()
    }
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedCell, grid, isSolved])

  // --- actions --------------------------------------------------------------------

  async function handleValidateClick() {
    setError('')
    await checkCompletion(grid, completionAlgorithm)
  }

  async function handleHint() {
    if (!selectedCell && !grid) return
    setError('')
    setIsLoading(true)
    try {
      const { data } = await api.post('/sudoku/hint', { puzzle, current: grid })
      const next = cloneGrid(grid)
      next[data.row][data.col] = data.value
      setGrid(next)
      setHintedCells((prev) => new Set(prev).add(`${data.row},${data.col}`))
      setSelectedCell({ row: data.row, col: data.col })
      await checkCompletion(next, completionAlgorithm)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsLoading(false)
    }
  }

  async function handleSolve() {
    setError('')
    setIsLoading(true)
    try {
      const { data } = await api.post('/sudoku/solve', { puzzle, algorithm: 'backtracking' })
      setGrid(data.solution)
      setCompletionAlgorithm('backtracking')
      await checkCompletion(data.solution, 'backtracking')
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsLoading(false)
    }
  }

  async function handleVisualize() {
    setError('')
    setIsLoading(true)
    try {
      const { data } = await api.post('/sudoku/solve', { puzzle, algorithm: 'csp', include_steps: true })
      setVisualizationSteps(data.steps)
    } catch (err) {
      setError(messageForError(err))
    } finally {
      setIsLoading(false)
    }
  }

  function handleReset() {
    setGrid(cloneGrid(puzzle))
    setSelectedCell(null)
    setConflicts(new Set())
    setHintedCells(new Set())
    setCompletionAlgorithm('manual')
    setStartedAt(new Date().toISOString())
    setElapsedSeconds(0)
    setIsSolved(false)
    setSolvedBy(null)
    historySavedRef.current = false
    setError('')
  }

  function handleDifficultyChange(next) {
    if (next === difficulty || isLoading) return
    loadPuzzle(next)
  }

  // --- custom puzzle input ---------------------------------------------------------

  function handleCustomSelectCell(row, col) {
    setSelectedCell({ row, col })
  }

  function handleCustomEnterValue(value) {
    if (!selectedCell) return
    const { row, col } = selectedCell
    const next = cloneGrid(customGrid)
    next[row][col] = value
    setCustomGrid(next)
  }

  function handleCustomErase() {
    if (!selectedCell) return
    const { row, col } = selectedCell
    const next = cloneGrid(customGrid)
    next[row][col] = 0
    setCustomGrid(next)
  }

  function handleClearCustom() {
    setCustomGrid(EMPTY_GRID)
    setCustomError('')
    setSelectedCell(null)
  }

  function enterCustomMode() {
    setMode('custom-input')
    setCustomGrid(EMPTY_GRID)
    setCustomError('')
    setSelectedCell(null)
  }

  async function handleStartCustomPuzzle() {
    setCustomError('')
    setIsLoading(true)
    try {
      const validation = await api.post('/sudoku/validate', { grid: customGrid })
      if (!validation.data.valid) {
        setCustomError('That puzzle has conflicting numbers — check the highlighted cells.')
        setConflicts(new Set(validation.data.conflicts.map(([r, c]) => `${r},${c}`)))
        return
      }
      // Confirms the puzzle is actually solvable before committing to it.
      await api.post('/sudoku/solve', { puzzle: customGrid, algorithm: 'backtracking' })

      setPuzzle(customGrid)
      setGrid(cloneGrid(customGrid))
      setSelectedCell(null)
      setConflicts(new Set())
      setHintedCells(new Set())
      setCompletionAlgorithm('manual')
      setStartedAt(new Date().toISOString())
      setElapsedSeconds(0)
      setIsSolved(false)
      setSolvedBy(null)
      historySavedRef.current = false
      setMode('playing')
    } catch (err) {
      if (err.response?.status === 400) {
        setCustomError('That puzzle has no valid solution.')
      } else {
        setCustomError(messageForError(err))
      }
    } finally {
      setIsLoading(false)
    }
  }

  // --- render ------------------------------------------------------------------------

  if (!grid && mode === 'playing') {
    return (
      <PageContainer>
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-content-muted">Loading puzzle…</div>
      </PageContainer>
    )
  }

  const clueCount = puzzle ? puzzle.flat().filter((v) => v !== 0).length : 0
  const filledCount = grid ? grid.flat().filter((v) => v !== 0).length : 0
  const progress = clueCount < 81 ? Math.round(((filledCount - clueCount) / (81 - clueCount)) * 100) : 100

  return (
    <PageContainer className="space-y-6">
      {mode === 'playing' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <span className="text-content-muted">
                Difficulty: <span className="font-medium capitalize text-content">{difficulty}</span>
              </span>
              <span className="text-content-muted">
                Time: <span className="font-mono font-medium text-content">{formatTime(elapsedSeconds)}</span>
              </span>
              <span className="text-content-muted">
                <span className="font-medium text-content">{progress}%</span> complete
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DifficultySelector value={difficulty} onChange={handleDifficultyChange} disabled={isLoading} />
              <Button variant="ghost" size="sm" onClick={enterCustomMode}>
                <SquarePen className="h-3.5 w-3.5" /> Custom Puzzle
              </Button>
            </div>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-alt">
            <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_auto]">
            <div className="mx-auto w-full max-w-md space-y-4">
              <SudokuGrid
                grid={grid}
                clues={puzzle}
                selectedCell={selectedCell}
                onSelectCell={handleSelectCell}
                conflicts={conflicts}
                hintedCells={hintedCells}
              />
              <NumberPad onEnter={handleEnterValue} onErase={handleErase} disabled={isSolved} />

              {isSolved &&
                (solvedBy === 'manual' ? (
                  <p className="text-center text-sm font-medium text-success">
                    Solved in {formatTime(elapsedSeconds)}! 🎉
                  </p>
                ) : (
                  <p className="text-center text-sm text-content-muted">
                    The solver finished this one. It&rsquo;s in your history, but it doesn&rsquo;t count toward your
                    solved puzzles or achievements.
                  </p>
                ))}
              {!isSolved && conflicts.size > 0 && (
                <p className="text-center text-sm text-danger">Some numbers conflict — check the highlighted cells.</p>
              )}
              {error && (
                <p role="alert" className="text-center text-sm text-danger">
                  {error}
                </p>
              )}
            </div>

            <div className="flex flex-row flex-wrap gap-2 lg:w-48 lg:flex-col">
              <Button variant="secondary" onClick={handleHint} loading={isLoading} disabled={isSolved}>
                <Lightbulb className="h-4 w-4" /> Hint
              </Button>
              <Button variant="secondary" onClick={handleValidateClick} disabled={isLoading}>
                <ShieldCheck className="h-4 w-4" /> Validate
              </Button>
              <Button variant="secondary" onClick={handleSolve} loading={isLoading} disabled={isSolved}>
                <Wand2 className="h-4 w-4" /> Solve
              </Button>
              <Button variant="ghost" onClick={handleReset} disabled={isLoading}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              <Button variant="ghost" onClick={handleVisualize} loading={isLoading}>
                <Eye className="h-4 w-4" /> Visualize (CSP)
              </Button>
            </div>
          </div>
        </>
      )}

      {mode === 'custom-input' && (
        <div className="mx-auto w-full max-w-md space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-content">Enter Your Own Puzzle</h2>
            <Badge variant="primary">
              <Sparkles className="mr-1 h-3 w-3 inline" /> Custom
            </Badge>
          </div>
          <p className="text-sm text-content-muted">
            Fill in the numbers you want as starting clues, then start the puzzle — it's checked for conflicts and
            confirmed solvable before you begin.
          </p>

          <SudokuGrid
            grid={customGrid}
            clues={EMPTY_GRID}
            selectedCell={selectedCell}
            onSelectCell={handleCustomSelectCell}
            conflicts={conflicts}
            hintedCells={new Set()}
          />
          <NumberPad onEnter={handleCustomEnterValue} onErase={handleCustomErase} disabled={false} />

          {customError && (
            <p role="alert" className="text-center text-sm text-danger">
              {customError}
            </p>
          )}

          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={handleClearCustom} disabled={isLoading}>
              Clear
            </Button>
            <Button variant="secondary" className="flex-1" onClick={() => setMode('playing')} disabled={isLoading}>
              Cancel
            </Button>
            <Button variant="primary" className="flex-1" onClick={handleStartCustomPuzzle} loading={isLoading}>
              Start Puzzle
            </Button>
          </div>
        </div>
      )}

      {visualizationSteps && (
        <Card>
          <CardContent>
            <SudokuVisualization puzzle={puzzle} steps={visualizationSteps} onClose={() => setVisualizationSteps(null)} />
          </CardContent>
        </Card>
      )}
      <AchievementToastStack queue={achievementQueue} onDismiss={dismissAchievement} />
    </PageContainer>
  )
}
