import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { X as XIcon, Circle } from 'lucide-react'

function cellCenter(index) {
  return {
    x: ((index % 3) + 0.5) * (100 / 3),
    y: (Math.floor(index / 3) + 0.5) * (100 / 3),
  }
}

function Cell({ value, onClick, disabled, isWinning, index }) {
  const clickable = !disabled && value === ''

  return (
    <button
      onClick={onClick}
      disabled={!clickable}
      aria-label={`Cell ${index + 1}${value ? `, ${value}` : ', empty'}`}
      className={`relative flex aspect-square items-center justify-center rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${
        isWinning ? 'border-primary bg-primary/10' : 'border-border bg-surface-alt/60'
      } ${clickable ? 'cursor-pointer hover:bg-surface-alt' : 'cursor-default'}`}
    >
      <AnimatePresence>
        {value && (
          <motion.span
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className={value === 'X' ? 'text-primary' : 'text-secondary'}
          >
            {value === 'X' ? (
              <XIcon className="h-9 w-9 sm:h-11 sm:w-11" strokeWidth={2.5} />
            ) : (
              <Circle className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={2.5} />
            )}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  )
}

function WinningLineOverlay({ winningLine }) {
  const prefersReducedMotion = useReducedMotion()
  if (!winningLine) return null

  const [start, , end] = winningLine
  const p1 = cellCenter(start)
  const p2 = cellCenter(end)

  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" aria-hidden="true">
      <motion.line
        x1={p1.x}
        y1={p1.y}
        initial={prefersReducedMotion ? { x2: p2.x, y2: p2.y } : { x2: p1.x, y2: p1.y }}
        animate={{ x2: p2.x, y2: p2.y }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        stroke="rgb(var(--color-primary))"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

export default function TicTacToeBoard({ board, onCellClick, disabled, winningLine }) {
  return (
    <div className="relative w-full max-w-xs sm:max-w-sm">
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {board.map((value, i) => (
          <Cell
            key={i}
            index={i}
            value={value}
            onClick={() => onCellClick(i)}
            disabled={disabled}
            isWinning={Boolean(winningLine?.includes(i))}
          />
        ))}
      </div>
      <WinningLineOverlay winningLine={winningLine} />
    </div>
  )
}
