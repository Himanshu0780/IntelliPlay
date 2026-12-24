import { PIECE_LOOK, PIECE_SHAPES } from './chessPieces'

/** One chess piece, as an SVG that scales to whatever square it's in. `piece` is the FEN letter:
 * uppercase = white ("P", "N", "B", "R", "Q", "K"), lowercase = black. */
export default function ChessPiece({ piece, className = '' }) {
  const { fill, line } = PIECE_LOOK[piece === piece.toUpperCase() ? 'white' : 'black']
  return (
    <svg viewBox="0 0 45 45" className={className} data-piece={piece} aria-hidden="true" focusable="false">
      {PIECE_SHAPES[piece.toLowerCase()].map(([Shape, attributes, role], index) => (
        <Shape
          key={index}
          {...attributes}
          fill={role === 'detail' ? 'none' : role === 'eye' ? line : fill}
          stroke={line}
          strokeWidth={role === 'detail' ? 1.4 : 1.8}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ))}
    </svg>
  )
}
