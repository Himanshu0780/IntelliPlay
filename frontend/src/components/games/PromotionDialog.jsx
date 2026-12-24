import ChessPiece from './ChessPiece'
import { BOARD_COLORS, pieceName } from './chessPieces'

// You always play White, so these are white pieces — on a light square so they read clearly.
const PROMOTION_OPTIONS = ['Q', 'R', 'B', 'N']

export default function PromotionDialog({ onChoose, onCancel }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-deep/70 px-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Choose a piece to promote to"
        onClick={(e) => e.stopPropagation()}
        className="rounded-2xl border border-border bg-surface p-6 shadow-soft"
      >
        <p className="mb-4 text-center text-sm font-medium text-content">Promote to</p>
        <div className="flex gap-3">
          {PROMOTION_OPTIONS.map((piece) => (
            <button
              key={piece}
              onClick={() => onChoose(piece.toLowerCase())}
              aria-label={pieceName(piece).replace('white ', '')}
              className="flex h-16 w-16 items-center justify-center rounded-xl border-2 border-border-strong transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              style={{ backgroundColor: BOARD_COLORS.lightSquare }}
            >
              <ChessPiece piece={piece} className="h-12 w-12" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
