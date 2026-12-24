export function parseFen(fen) {
  const placement = fen.split(' ')[0]
  return placement.split('/').map((rankStr) => {
    const row = []
    for (const ch of rankStr) {
      if (/\d/.test(ch)) {
        for (let i = 0; i < Number(ch); i++) row.push(null)
      } else {
        row.push(ch)
      }
    }
    return row
  }) // board[0] = rank 8 (top row, white's-perspective), board[7] = rank 1
}

export function squareName(row, col) {
  return `${String.fromCharCode(97 + col)}${8 - row}`
}

/** The piece on a square ("e2") of a FEN position — "P" for a white pawn, "p" for black, null if empty. */
export function pieceAt(fen, square) {
  const board = parseFen(fen)
  const col = square.charCodeAt(0) - 97
  const row = 8 - Number(square[1])
  return board[row]?.[col] ?? null
}

/** Where the piece on `square` can go, given the API's legal moves ("e2e4", "a7a8q").
 * A promotion has four legal moves to the same square (=Q, =R, =B, =N); it's listed once. */
export function destinationsFrom(square, legalMoves) {
  const destinations = legalMoves.filter((uci) => uci.startsWith(square)).map((uci) => uci.slice(2, 4))
  return [...new Set(destinations)]
}

/** Does moving from → to need a promotion piece chosen? (Those moves carry a 5th character: "a7a8q".) */
export function isPromotionMove(from, to, legalMoves) {
  return legalMoves.some((uci) => uci.startsWith(from) && uci.slice(2, 4) === to && uci.length === 5)
}
