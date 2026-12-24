import assert from 'node:assert/strict'
import { test } from 'node:test'
import { algorithmLabel, gameLabel, titleCase } from '../../frontend/src/utils/labels.js'

test('games are shown by their proper names, not their API identifiers', () => {
  assert.equal(gameLabel('chess'), 'Chess')
  assert.equal(gameLabel('tictactoe'), 'Tic-Tac-Toe') // not "Tictactoe"
})

test('algorithm acronyms keep their capitals', () => {
  assert.equal(algorithmLabel('csp'), 'CSP') // not "Csp"
  assert.equal(algorithmLabel('backtracking'), 'Backtracking')
  assert.equal(algorithmLabel('manual'), 'Manual')
})

test('an identifier it has never heard of is still presentable, not blank or broken', () => {
  assert.equal(gameLabel('checkers'), 'Checkers')
  assert.equal(algorithmLabel('astar'), 'Astar')
})

test('titleCase tolerates empty and missing values', () => {
  assert.equal(titleCase('hard'), 'Hard')
  assert.equal(titleCase(''), '')
  assert.equal(titleCase(undefined), undefined)
})

test('a puzzle the solver finished is NOT shown as the player\'s completion', async () => {
  const { sudokuOutcome } = await import('../../frontend/src/utils/labels.js')
  assert.deepEqual(sudokuOutcome({ completion_status: 'completed', algorithm: 'manual' }), { label: 'Completed', variant: 'success' })
  for (const algorithm of ['backtracking', 'csp']) {
    assert.deepEqual(sudokuOutcome({ completion_status: 'completed', algorithm }), { label: 'Solved by solver', variant: 'default' })
  }
  assert.deepEqual(sudokuOutcome({ completion_status: 'abandoned', algorithm: 'manual' }), { label: 'Abandoned', variant: 'default' })
})
