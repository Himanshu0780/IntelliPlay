import { Eraser } from 'lucide-react'

export default function NumberPad({ onEnter, onErase, disabled }) {
  return (
    <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
      {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled}
          onClick={() => onEnter(n)}
          className="flex aspect-square items-center justify-center rounded-xl border border-border bg-surface-alt/60 font-display text-lg font-semibold text-content transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        disabled={disabled}
        onClick={onErase}
        aria-label="Erase cell"
        className="flex aspect-square items-center justify-center rounded-xl border border-border bg-surface-alt/60 text-content-muted transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Eraser className="h-5 w-5" />
      </button>
    </div>
  )
}
