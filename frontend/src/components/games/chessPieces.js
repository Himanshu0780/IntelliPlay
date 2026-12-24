// The chess pieces, drawn as plain data on a 45×45 grid — original artwork, so there's no
// third-party asset or licence to carry. Each shape is [svg tag, attributes, role]:
//   'body'   — filled with the piece's colour and outlined
//   'detail' — a line drawn in the outline colour (folds, slits, mane)
//   'eye'    — a dot in the outline colour
// Keys are lowercase; the colour comes from the piece's case (see ChessPiece.jsx).

const BASE = [
  ['path', { d: 'M9 40.5 H36 V37.8 C36 36.4 35 35.4 33.6 35.4 H11.4 C10 35.4 9 36.4 9 37.8 Z' }, 'body'],
]

export const PIECE_SHAPES = {
  p: [
    ['circle', { cx: 22.5, cy: 12.6, r: 5.7 }, 'body'],
    ['path', { d: 'M16.2 20.6 H28.8 L26.4 24.2 H18.6 Z' }, 'body'],
    ['path', { d: 'M18.6 24.2 C18.6 29.4 15.4 31.4 14.2 35.4 H30.8 C29.6 31.4 26.4 29.4 26.4 24.2 Z' }, 'body'],
    ...BASE,
  ],
  r: [
    ['path', { d: 'M12.2 8.4 H17.1 V12.2 H20.4 V8.4 H24.6 V12.2 H27.9 V8.4 H32.8 V17.4 H12.2 Z' }, 'body'],
    ['path', { d: 'M14.8 17.4 H30.2 L28.6 21.6 H16.4 Z' }, 'body'],
    ['path', { d: 'M16.4 21.6 H28.6 L29.8 31.6 H15.2 Z' }, 'body'],
    ['path', { d: 'M12.8 31.6 H32.2 V35.4 H12.8 Z' }, 'body'],
    ...BASE,
  ],
  b: [
    ['circle', { cx: 22.5, cy: 6.9, r: 2.7 }, 'body'],
    ['path', { d: 'M22.5 9.8 C29 14.4 30.4 20.2 27.5 24.2 C26 26.2 19 26.2 17.5 24.2 C14.6 20.2 16 14.4 22.5 9.8 Z' }, 'body'],
    ['path', { d: 'M19.4 17.4 L24.6 22' }, 'detail'],
    ['path', { d: 'M15.8 26.6 H29.2 V29.8 H15.8 Z' }, 'body'],
    ['path', { d: 'M17.4 29.8 H27.6 C28 32.4 29.8 33.8 31 35.4 H14 C15.2 33.8 17 32.4 17.4 29.8 Z' }, 'body'],
    ...BASE,
  ],
  n: [
    ['path', { d: 'M12.8 35.4 C12.8 29.6 14.8 26 18.4 22.4 C15.8 22.4 13.2 24 10.2 26.4 L8.4 23.6 C9.4 20.6 12.4 17.2 15.6 14.4 L17.2 8 L21 11.4 C23 10.6 24.8 10.6 26.6 11.2 C32.8 13.2 35.2 19.8 35.2 27.6 V35.4 Z' }, 'body'],
    ['circle', { cx: 18.4, cy: 15.9, r: 1.3 }, 'eye'],
    ['path', { d: 'M10 25.2 L11.8 26.4' }, 'detail'],
    ['path', { d: 'M22.4 13.8 C25.6 14.6 28.4 17.8 29.8 22.6' }, 'detail'],
    ...BASE,
  ],
  q: [
    ['path', { d: 'M12.2 31.6 L9.2 14.8 L15.2 24.2 L16.4 12.4 L20.4 23.2 L22.5 10.8 L24.6 23.2 L28.6 12.4 L29.8 24.2 L35.8 14.8 L32.8 31.6 Z' }, 'body'],
    ['circle', { cx: 9.2, cy: 13.4, r: 2.2 }, 'body'],
    ['circle', { cx: 16.4, cy: 10.6, r: 2.2 }, 'body'],
    ['circle', { cx: 22.5, cy: 9, r: 2.2 }, 'body'],
    ['circle', { cx: 28.6, cy: 10.6, r: 2.2 }, 'body'],
    ['circle', { cx: 35.8, cy: 13.4, r: 2.2 }, 'body'],
    ['path', { d: 'M12 31.6 H33 V35.4 H12 Z' }, 'body'],
    ...BASE,
  ],
  k: [
    ['path', { d: 'M21 3.2 H24 V6 H27.2 V9 H24 V12.6 H21 V9 H17.8 V6 H21 Z' }, 'body'],
    ['path', { d: 'M22.5 13 C30.6 13 34.8 18.8 33.6 25.2 C33.2 27.6 32 29.8 32 31.6 H13 C13 29.8 11.8 27.6 11.4 25.2 C10.2 18.8 14.4 13 22.5 13 Z' }, 'body'],
    ['path', { d: 'M14.2 25.6 H30.8' }, 'detail'],
    ['path', { d: 'M12.6 31.6 H32.4 V35.4 H12.6 Z' }, 'body'],
    ...BASE,
  ],
}

// How the pieces are coloured. Deliberately fixed — NOT tied to the dark/light theme — so a chess
// position always looks the same: white pieces are white with a dark outline, black pieces are
// near-black with a light outline, so each one stands out on BOTH square colours.
export const PIECE_LOOK = {
  white: { fill: '#FFFFFF', line: '#111111' },
  black: { fill: '#151515', line: '#F4F4F4' },
}

// The board is permanently black and white (it does not follow the theme), with a few
// semi-transparent highlight colours that read on either square colour.
export const BOARD_COLORS = {
  lightSquare: '#EDEDED',
  darkSquare: '#2E2E2E',
  frame: '#8A8A8A',
  selected: 'rgba(250, 204, 21, 0.72)', // the square you picked up
  lastMove: 'rgba(250, 204, 21, 0.40)', // where the last move came from and went to
  hint: '#189642', // somewhere the selected piece can go — a green chosen to reach 3:1 on BOTH square colours
  // a king in check: a red glow that reads on either square colour
  checkGlow: 'radial-gradient(circle, rgba(239, 68, 68, 0.95) 0%, rgba(239, 68, 68, 0.62) 42%, rgba(239, 68, 68, 0) 80%)',
}

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

/** "P" → "white pawn", "n" → "black knight" — for screen readers. */
export function pieceName(piece) {
  return `${piece === piece.toUpperCase() ? 'white' : 'black'} ${NAMES[piece.toLowerCase()]}`
}
