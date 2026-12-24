"""
Plain recursive backtracking solver.

Deliberately naive cell ordering (first empty cell in row-major order,
not MRV) — this is the "vanilla" technique section 21 asks for as
distinct from the CSP solver's MRV + constraint propagation. Used as
the fast, always-reliable path for Solve/Hint and for counting
solutions during puzzle generation.
"""

from app.algorithms.sudoku.grid import candidates_for, copy_grid, empty_cells


def solve(grid):
    """Returns a solved copy of grid, or None if it has no solution."""
    board = copy_grid(grid)
    return board if _backtrack(board) else None


def _backtrack(board):
    empties = empty_cells(board)
    if not empties:
        return True

    row, col = empties[0]
    for value in candidates_for(board, row, col):
        board[row][col] = value
        if _backtrack(board):
            return True
        board[row][col] = 0
    return False


def solve_mrv(grid):
    """Same contract as solve(), but branches on the most-constrained
    cell first (MRV) instead of the first empty cell — used internally
    wherever a reliably fast answer matters most (Hint, and Solve's
    fallback when CSP doesn't finish in its step budget), since MRV
    ordering is dramatically more robust against sparse or awkward
    inputs than naive first-cell ordering (see count_solutions_mrv's
    docstring for the benchmark that motivated this)."""
    board = copy_grid(grid)
    return board if _backtrack_mrv(board) else None


def _backtrack_mrv(board):
    empties = empty_cells(board)
    if not empties:
        return True

    best_cell, best_candidates = None, None
    for (r, c) in empties:
        candidates = candidates_for(board, r, c)
        if best_candidates is None or len(candidates) < len(best_candidates):
            best_cell, best_candidates = (r, c), candidates
            if not candidates:
                break

    row, col = best_cell
    for value in best_candidates:
        board[row][col] = value
        if _backtrack_mrv(board):
            return True
        board[row][col] = 0
    return False


def count_solutions(grid, limit=2):
    """Counts solutions up to `limit`, stopping early once reached —
    used to confirm a puzzle still has exactly one solution while
    generating it, without paying for a full enumeration."""
    board = copy_grid(grid)
    count = [0]
    _count_backtrack(board, limit, count)
    return count[0]


def _count_backtrack(board, limit, count):
    if count[0] >= limit:
        return
    empties = empty_cells(board)
    if not empties:
        count[0] += 1
        return

    row, col = empties[0]
    for value in candidates_for(board, row, col):
        board[row][col] = value
        _count_backtrack(board, limit, count)
        board[row][col] = 0
        if count[0] >= limit:
            return


def count_solutions_mrv(grid, limit=2):
    """Same contract as count_solutions, but branches on the most-
    constrained cell first (MRV) instead of the first empty cell.

    This is an internal speed optimization for generation specifically
    — puzzle generation calls this many times per puzzle (once per
    removal attempt), and naive cell ordering is too slow for low-clue
    (Expert) puzzles to stay responsive in a synchronous API call
    (benchmarked at up to ~8.5s worst-case; MRV ordering brings that
    under a second — see tests/backend/test_sudoku_algorithms.py).
    It's kept separate from backtracking.solve()'s cell ordering, which
    stays deliberately naive to remain a genuine, distinct baseline
    against the CSP solver.
    """
    board = copy_grid(grid)
    count = [0]
    _count_backtrack_mrv(board, limit, count)
    return count[0]


def _count_backtrack_mrv(board, limit, count):
    if count[0] >= limit:
        return

    empties = empty_cells(board)
    if not empties:
        count[0] += 1
        return

    best_cell, best_candidates = None, None
    for (r, c) in empties:
        candidates = candidates_for(board, r, c)
        if best_candidates is None or len(candidates) < len(best_candidates):
            best_cell, best_candidates = (r, c), candidates
            if not candidates:
                break  # a dead end — nothing can be more constrained than 0 options

    row, col = best_cell
    for value in best_candidates:
        board[row][col] = value
        _count_backtrack_mrv(board, limit, count)
        board[row][col] = 0
        if count[0] >= limit:
            return
