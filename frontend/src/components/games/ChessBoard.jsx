import ChessPiece from './ChessPiece'
import { BOARD_COLORS, pieceName } from './chessPieces'
import { parseFen, squareName } from '../../utils/chess'

const FILES = 'abcdefgh'

/** The board: permanently black and white (it deliberately ignores the dark/light theme), White at
 * the bottom. Purely presentational — ChessPage decides what a click means. */
export default function ChessBoard({ fen, selectedSquare, legalDestinations, lastMove, isCheck, onSquareClick }) {
  const board = parseFen(fen)
  const sideToMove = fen.split(' ')[1]
  const checkedKing = isCheck ? (sideToMove === 'w' ? 'K' : 'k') : null

  return (
    <div
      role="group"
      aria-label="Chess board"
      className="overflow-hidden rounded-xl border-2 shadow-soft"
      style={{ borderColor: BOARD_COLORS.frame }}
    >
      <div className="grid grid-cols-8">
        {board.flatMap((rank, row) =>
          rank.map((piece, col) => {
            const square = squareName(row, col)
            const isLight = (row + col) % 2 === 0 // a8 is a light square; a1 is dark
            const ink = isLight ? BOARD_COLORS.darkSquare : BOARD_COLORS.lightSquare // for the coordinates
            const isDestination = legalDestinations.includes(square)

            return (
              <button
                key={square}
                type="button"
                onClick={() => onSquareClick(square)}
                aria-label={piece ? `${square}, ${pieceName(piece)}` : square}
                className="relative aspect-square select-none focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#FACC15]"
                style={{ backgroundColor: isLight ? BOARD_COLORS.lightSquare : BOARD_COLORS.darkSquare }}
              >
                {(lastMove?.from === square || lastMove?.to === square) && (
                  <span data-highlight="last-move" className="absolute inset-0" style={{ backgroundColor: BOARD_COLORS.lastMove }} />
                )}
                {selectedSquare === square && (
                  <span data-highlight="selected" className="absolute inset-0" style={{ backgroundColor: BOARD_COLORS.selected }} />
                )}
                {piece && piece === checkedKing && (
                  <span
                    data-highlight="check"
                    className="absolute inset-0"
                    style={{ background: BOARD_COLORS.checkGlow }}
                  />
                )}

                {piece && <ChessPiece piece={piece} className="pointer-events-none relative h-full w-full p-[6%]" />}

                {isDestination && !piece && (
                  <span
                    data-hint="move"
                    className="pointer-events-none absolute left-1/2 top-1/2 h-[28%] w-[28%] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ backgroundColor: BOARD_COLORS.hint }}
                  />
                )}
                {isDestination && piece && (
                  <span
                    data-hint="capture"
                    className="pointer-events-none absolute inset-[5%] rounded-full border-[5px]"
                    style={{ borderColor: BOARD_COLORS.hint }}
                  />
                )}

                {col === 0 && (
                  <span aria-hidden="true" className="pointer-events-none absolute left-[5%] top-[3%] text-[10px] font-bold leading-none sm:text-xs" style={{ color: ink, opacity: 0.8 }}>
                    {8 - row}
                  </span>
                )}
                {row === 7 && (
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-[3%] right-[6%] text-[10px] font-bold leading-none sm:text-xs" style={{ color: ink, opacity: 0.8 }}>
                    {FILES[col]}
                  </span>
                )}
              </button>
            )
          }),
        )}
      </div>
    </div>
  )
}
