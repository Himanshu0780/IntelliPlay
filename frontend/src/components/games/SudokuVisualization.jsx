import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import Button from '../ui/Button'
import { useSettings } from '../../context/settingsContext'

// How long each solver step stays on screen. "normal" is the original fixed pace.
const PLAY_INTERVAL_MS = { slow: 300, normal: 120, fast: 40 }

function boardAtStep(puzzle, steps, stepIndex) {
  const board = puzzle.map((row) => [...row])
  for (let i = 0; i <= stepIndex; i++) {
    const step = steps[i]
    if (step.type === 'placed') board[step.cell[0]][step.cell[1]] = step.value
    else if (step.type === 'backtrack') board[step.cell[0]][step.cell[1]] = 0
  }
  return board
}

function describeStep(step) {
  if (!step) return ''
  const at = step.cell ? `(row ${step.cell[0] + 1}, col ${step.cell[1] + 1})` : ''
  switch (step.type) {
    case 'checking':
      return `Checking cell ${at} — candidates: ${step.candidates.join(', ')}`
    case 'trying':
      return `Trying ${step.value} at ${at}`
    case 'placed':
      return `Placed ${step.value} at ${at}`
    case 'violation':
      return `No candidates remain at ${at} — constraint violation`
    case 'backtrack':
      return `Backtracking from ${at}`
    case 'solved':
      return 'Solution found'
    default:
      return ''
  }
}

function VisualizationCell({ value, row, col, isActive, stepType }) {
  const borderRight = col === 8 ? '' : col % 3 === 2 ? 'border-r-2 border-content/25' : 'border-r border-border'
  const borderBottom = row === 8 ? '' : row % 3 === 2 ? 'border-b-2 border-content/25' : 'border-b border-border'

  let bg = 'bg-transparent'
  let text = 'text-content'
  if (isActive) {
    if (stepType === 'backtrack' || stepType === 'violation') {
      bg = 'bg-danger/15'
      text = 'text-danger'
    } else {
      bg = 'bg-primary/20'
      text = 'text-primary'
    }
  }

  return (
    <div className={`flex aspect-square items-center justify-center text-sm font-medium sm:text-base ${borderRight} ${borderBottom} ${bg} ${text}`}>
      {value !== 0 ? value : ''}
    </div>
  )
}

export default function SudokuVisualization({ puzzle, steps, onClose }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const { settings } = useSettings()
  const intervalMs = PLAY_INTERVAL_MS[settings.animation_speed] ?? PLAY_INTERVAL_MS.normal

  const board = useMemo(() => boardAtStep(puzzle, steps, stepIndex), [puzzle, steps, stepIndex])
  const currentStep = steps[stepIndex]
  const atEnd = stepIndex >= steps.length - 1

  useEffect(() => {
    if (!isPlaying || atEnd) {
      if (atEnd) setIsPlaying(false)
      return
    }
    const timeout = setTimeout(() => setStepIndex((i) => Math.min(i + 1, steps.length - 1)), intervalMs)
    return () => clearTimeout(timeout)
  }, [isPlaying, atEnd, steps.length, intervalMs])

  function goTo(index) {
    setIsPlaying(false)
    setStepIndex(Math.max(0, Math.min(steps.length - 1, index)))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-content">
          Step {stepIndex + 1} of {steps.length}
        </p>
        <button onClick={onClose} className="rounded-lg p-1.5 text-content-muted hover:bg-surface-alt hover:text-content" aria-label="Close visualization">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid w-full grid-cols-9 overflow-hidden rounded-2xl border-2 border-content/25 bg-surface">
        {board.map((rowValues, r) =>
          rowValues.map((value, c) => (
            <VisualizationCell
              key={`${r},${c}`}
              row={r}
              col={c}
              value={value}
              isActive={Boolean(currentStep?.cell) && currentStep.cell[0] === r && currentStep.cell[1] === c}
              stepType={currentStep?.type}
            />
          )),
        )}
      </div>

      <p className="min-h-[2.5rem] text-center text-sm text-content-muted">{describeStep(currentStep)}</p>

      <div className="flex items-center justify-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => goTo(stepIndex - 1)} disabled={stepIndex === 0}>
          <ChevronLeft className="h-4 w-4" /> Previous
        </Button>
        <Button variant="primary" size="sm" onClick={() => setIsPlaying((p) => !p)} disabled={atEnd && !isPlaying}>
          {isPlaying ? (
            <>
              <Pause className="h-4 w-4" /> Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Auto Play
            </>
          )}
        </Button>
        <Button variant="secondary" size="sm" onClick={() => goTo(stepIndex + 1)} disabled={atEnd}>
          Next <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <input
        type="range"
        min={0}
        max={steps.length - 1}
        value={stepIndex}
        onChange={(e) => goTo(Number(e.target.value))}
        className="w-full accent-primary"
        aria-label="Step scrubber"
      />
    </div>
  )
}
