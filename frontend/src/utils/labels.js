// Human-readable names for the identifiers the API uses ("tictactoe", "csp"),
// so the UI never shows a raw one — and never mangles it by CSS-capitalising it
// ("Tictactoe", "Csp").
const GAME_LABELS = { chess: 'Chess', tictactoe: 'Tic-Tac-Toe' }
const ALGORITHM_LABELS = { manual: 'Manual', backtracking: 'Backtracking', csp: 'CSP' }

export const titleCase = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text)
export const gameLabel = (gameType) => GAME_LABELS[gameType] ?? titleCase(gameType)
export const algorithmLabel = (algorithm) => ALGORITHM_LABELS[algorithm] ?? titleCase(algorithm)

/** How to show a Sudoku session's outcome. A puzzle the Solve button finished is recorded in the history, but it is
 * not the player's solve (it counts toward nothing), so it must not be shown as the player's "Completed". */
export function sudokuOutcome(session) {
  if (session.completion_status === 'completed') {
    return session.algorithm === 'manual' ? { label: 'Completed', variant: 'success' } : { label: 'Solved by solver', variant: 'default' }
  }
  return { label: titleCase(session.completion_status), variant: 'default' }
}
