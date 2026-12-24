import { API_URL } from './browser.mjs'

export async function api(method, path, { token, body } = {}) {
  const response = await fetch(API_URL + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  let json = null
  try {
    json = await response.json()
  } catch {
    /* some responses have no body */
  }
  return { status: response.status, json }
}

let counter = 0
/** Fresh credentials nobody has registered yet. */
export function uniqueUser(prefix = 'e2e') {
  counter += 1
  const id = `${Date.now().toString(36)}${counter}`
  return { username: `${prefix}${id}`.slice(0, 30), email: `${prefix}-${id}@example.com`, password: 'correct-horse-battery' }
}

/** Every test makes its own user, so tests never depend on each other or on leftover data. */
export async function createUser(prefix = 'e2e') {
  const user = uniqueUser(prefix)
  const registered = await api('POST', '/auth/register', { body: user })
  if (registered.status !== 201) throw new Error(`could not register test user: ${registered.status}`)
  const login = await api('POST', '/auth/login', { body: { email: user.email, password: user.password } })
  return { ...user, token: login.json.access_token }
}

const secondsAgo = (s) => new Date(Date.now() - s * 1000).toISOString()

// Real games, played through the real endpoints — so what's seeded is exactly
// what a player's own history would look like.
export const winTicTacToe = (token, difficulty = 'hard') =>
  api('POST', '/tictactoe/move', {
    token,
    body: { board: ['X', 'X', '', 'O', 'O', '', '', '', ''], position: 2, difficulty, started_at: secondsAgo(90), ai_move_times_ms: [] },
  })

export const loseTicTacToe = (token, difficulty = 'hard') =>
  api('POST', '/tictactoe/move', {
    token,
    body: { board: ['X', '', '', 'O', 'O', '', 'X', '', ''], position: 1, difficulty, started_at: secondsAgo(40), ai_move_times_ms: [] },
  })

export async function resignChess(token, difficulty = 'medium') {
  const game = await api('POST', '/chess/game', { token })
  return api('POST', '/chess/move', {
    token,
    body: { fen: game.json.fen, difficulty, started_at: game.json.started_at, ai_move_times_ms: [], resign: true },
  })
}

export async function solveSudoku(token, difficulty = 'easy') {
  const generated = await api('POST', '/sudoku/generate', { token, body: { difficulty } })
  const solved = await api('POST', '/sudoku/solve', { token, body: { puzzle: generated.json.puzzle, algorithm: 'backtracking' } })
  return api('POST', '/sudoku/validate', {
    token,
    body: { grid: solved.json.solution, difficulty, started_at: secondsAgo(300), algorithm: 'manual' },
  })
}

/** A believable bit of history: wins, a loss, a resignation, two solved puzzles. */
export async function seedActivity(token) {
  await winTicTacToe(token, 'hard')
  await winTicTacToe(token, 'easy')
  await loseTicTacToe(token, 'hard')
  await resignChess(token, 'medium')
  await solveSudoku(token, 'easy')
  await solveSudoku(token, 'medium')
}
