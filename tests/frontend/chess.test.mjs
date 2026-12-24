import assert from 'node:assert/strict'
import { test } from 'node:test'
import { destinationsFrom, isPromotionMove, parseFen, pieceAt, squareName } from '../../frontend/src/utils/chess.js'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

test('parseFen lays the start position out rank 8 first, with empty squares as null', () => {
  const board = parseFen(START)
  assert.equal(board.length, 8)
  assert.deepEqual(board[0], ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'])
  assert.deepEqual(board[7], ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'])
  assert.deepEqual(board[3], Array(8).fill(null))
})

test('parseFen expands digit runs into empty squares', () => {
  const board = parseFen('4k3/8/8/8/8/8/4P3/4K2R w K - 0 1')
  assert.deepEqual(board[0], [null, null, null, null, 'k', null, null, null])
  assert.deepEqual(board[7], [null, null, null, null, 'K', null, null, 'R'])
})

test('squareName maps board coordinates to algebraic names', () => {
  assert.equal(squareName(0, 0), 'a8')
  assert.equal(squareName(7, 7), 'h1')
  assert.equal(squareName(6, 4), 'e2')
})

test('pieceAt finds pieces by square name, with case telling the colour apart', () => {
  assert.equal(pieceAt(START, 'e2'), 'P')
  assert.equal(pieceAt(START, 'e7'), 'p')
  assert.equal(pieceAt(START, 'a1'), 'R')
  assert.equal(pieceAt(START, 'h8'), 'r')
  assert.equal(pieceAt(START, 'e4'), null)
})

test('destinationsFrom lists where the selected piece can go', () => {
  const legal = ['e2e3', 'e2e4', 'd2d4', 'g1f3']
  assert.deepEqual(destinationsFrom('e2', legal), ['e3', 'e4'])
  assert.deepEqual(destinationsFrom('g1', legal), ['f3'])
  assert.deepEqual(destinationsFrom('a1', legal), [])
})

// A white pawn on a7 can promote by moving to a8 or capturing on b8: eight legal moves, two squares.
const PROMOTION_MOVES = ['a7a8q', 'a7a8r', 'a7a8b', 'a7a8n', 'a7b8q', 'a7b8r', 'a7b8b', 'a7b8n', 'e1e2']

test('a promotion shows each destination once, not once per promotion piece', () => {
  assert.deepEqual(destinationsFrom('a7', PROMOTION_MOVES), ['a8', 'b8'])
})

test('isPromotionMove is true only for moves that need a piece chosen', () => {
  assert.equal(isPromotionMove('a7', 'a8', PROMOTION_MOVES), true)
  assert.equal(isPromotionMove('a7', 'b8', PROMOTION_MOVES), true) // promoting by capture too
  assert.equal(isPromotionMove('e1', 'e2', PROMOTION_MOVES), false) // an ordinary move
  assert.equal(isPromotionMove('a7', 'a6', PROMOTION_MOVES), false) // not a legal move at all
})

test('a square that merely starts with the same letters is not confused with another', () => {
  // "e2" must not match moves from "e2x…"; and "a1" must not match "a10"-style prefixes.
  assert.deepEqual(destinationsFrom('e1', ['e1e2', 'e2e4']), ['e2'])
})
