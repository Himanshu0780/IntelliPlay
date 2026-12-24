"""
CSP-based Sudoku solver: Minimum Remaining Values (MRV) heuristic with
constraint propagation, and an optional step trace for the frontend's
visualization mode.

Variables: every empty cell.
Domains: {1..9} minus whatever's already used by that cell's peers —
    recomputed from the live board before each choice, so a value
    eliminated by one assignment is immediately reflected in every
    other cell's domain (forward checking) rather than working off a
    static candidate list the way naive backtracking does.
Constraints: all-different across each row, column, and 3x3 box.
MRV: always branches on the empty cell with the fewest remaining
    candidates first, so contradictions are discovered — and pruned —
    as early as possible.

This is genuinely different from backtracking.py's cell ordering, not
just a relabeling of the same algorithm.
"""

from app.algorithms.sudoku.grid import copy_grid, empty_cells, peers

DEFAULT_MAX_STEPS = 1500


def _domains(board):
    domains = {}
    for (r, c) in empty_cells(board):
        used = {board[pr][pc] for (pr, pc) in peers(r, c) if board[pr][pc] != 0}
        domains[(r, c)] = set(range(1, 10)) - used
    return domains


def solve_with_trace(grid, max_steps=DEFAULT_MAX_STEPS):
    """Returns (solution_or_None, steps, truncated). `truncated` is True
    if the step budget ran out before a solution was found — the trace
    is still real up to that point, just incomplete. Callers that need
    a guaranteed answer should fall back to backtracking.solve() when
    solution is None; see sudoku_service.py."""
    board = copy_grid(grid)
    steps = []

    def backtrack():
        if len(steps) >= max_steps:
            return "truncated"

        domains = _domains(board)
        if not domains:
            steps.append({"type": "solved"})
            return True

        # MRV: the most-constrained empty cell goes first.
        (row, col), candidates = min(domains.items(), key=lambda item: len(item[1]))
        steps.append({"type": "checking", "cell": [row, col], "candidates": sorted(candidates)})

        if not candidates:
            steps.append({"type": "violation", "cell": [row, col], "reason": "No candidates remain"})
            return False

        for value in sorted(candidates):
            steps.append({"type": "trying", "cell": [row, col], "value": value})
            board[row][col] = value
            steps.append({"type": "placed", "cell": [row, col], "value": value})

            result = backtrack()
            if result is True or result == "truncated":
                return result

            board[row][col] = 0
            steps.append({"type": "backtrack", "cell": [row, col]})

        return False

    result = backtrack()
    solution = board if result is True else None
    return solution, steps, result == "truncated"
