import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BOARD_COLORS, PIECE_LOOK, PIECE_SHAPES, pieceName } from '../../frontend/src/components/games/chessPieces.js'

// --- colour maths (WCAG relative luminance) ---------------------------------------------------------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const linear = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const luminance = ([r, g, b]) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
const contrast = (a, b) => {
  const [hi, lo] = [luminance(rgb(a)), luminance(rgb(b))].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const LETTERS = ['b', 'k', 'n', 'p', 'q', 'r']

test('all six piece types are drawn', () => {
  assert.deepEqual(Object.keys(PIECE_SHAPES).sort(), LETTERS)
})

test('every shape is well-formed and stays on the 45×45 grid', () => {
  for (const [letter, shapes] of Object.entries(PIECE_SHAPES)) {
    assert.ok(shapes.some(([, , role]) => role === 'body'), `${letter} needs a body`)
    for (const [tag, attributes, role] of shapes) {
      assert.ok(['path', 'circle', 'rect'].includes(tag), `${letter}: unexpected <${tag}>`)
      assert.ok(['body', 'detail', 'eye'].includes(role), `${letter}: unexpected role ${role}`)
      const numbers = (attributes.d ? attributes.d.match(/-?\d+(\.\d+)?/g) : [attributes.cx, attributes.cy, attributes.r]).map(Number)
      for (const n of numbers) assert.ok(Number.isFinite(n) && n >= 0 && n <= 45, `${letter}: ${n} is off the grid`)
    }
  }
})

test('every piece stands on the same baseline, so they line up on the board', () => {
  for (const [letter, shapes] of Object.entries(PIECE_SHAPES)) {
    const base = shapes.find(([, attributes]) => attributes.d?.startsWith('M9 40.5'))
    assert.ok(base, `${letter} is missing its base plate`)
  }
})

test('only the knight has an eye', () => {
  for (const [letter, shapes] of Object.entries(PIECE_SHAPES)) {
    assert.equal(shapes.some(([, , role]) => role === 'eye'), letter === 'n', letter)
  }
})

test('pieces have readable names for screen readers', () => {
  assert.equal(pieceName('P'), 'white pawn')
  assert.equal(pieceName('n'), 'black knight')
  assert.equal(pieceName('K'), 'white king')
})

test('the board is plain black and white, with very high contrast between its squares', () => {
  assert.ok(contrast(BOARD_COLORS.lightSquare, BOARD_COLORS.darkSquare) >= 7)
})

test('every piece is defined on BOTH square colours — by its body or its outline', () => {
  for (const side of ['white', 'black']) {
    const { fill, line } = PIECE_LOOK[side]
    for (const square of [BOARD_COLORS.lightSquare, BOARD_COLORS.darkSquare]) {
      const best = Math.max(contrast(fill, square), contrast(line, square))
      assert.ok(best >= 4.5, `${side} piece on ${square}: only ${best.toFixed(2)}:1`)
    }
  }
})

test('white and black pieces are unmistakably different from each other', () => {
  assert.ok(contrast(PIECE_LOOK.white.fill, PIECE_LOOK.black.fill) >= 15)
})

test('the move-hint colour can be seen on both square colours (WCAG 1.4.11: 3:1)', () => {
  for (const square of [BOARD_COLORS.lightSquare, BOARD_COLORS.darkSquare]) {
    assert.ok(contrast(BOARD_COLORS.hint, square) >= 3, `hint on ${square}`)
  }
})
