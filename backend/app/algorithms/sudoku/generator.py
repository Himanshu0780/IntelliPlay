"""
Sudoku puzzle generator.

1. Fill a complete, valid 9x9 grid via randomized backtracking (shuffled
   candidate order at each cell — this is what makes the result random
   rather than always the same solved grid).
2. Remove clues one at a time, in random order. After each removal,
   confirm the puzzle still has exactly one solution (count_solutions
   with an early-exit limit of 2); if removing that clue created a
   second solution, put it back. Continue until the difficulty's target
   clue count is reached, or every cell has been tried.

This is the standard technique for generating puzzles that are
guaranteed uniquely solvable, not just "looks like a puzzle."
"""

import random

from app.algorithms.sudoku.backtracking import count_solutions_mrv
from app.algorithms.sudoku.grid import SIZE, candidates_for, copy_grid, empty_cells

# Approximate clues-remaining targets. Difficulty in practice also
# depends on which techniques are needed to solve a puzzle, not just
# clue count — but clue count is a reasonable, well-established proxy
# and keeps generation tractable.
DIFFICULTY_TARGET_CLUES = {
    "easy": 40,
    "medium": 32,
    "hard": 28,
    "expert": 24,
}


def _fill_complete_grid():
    board = [[0] * SIZE for _ in range(SIZE)]
    _fill_backtrack(board)
    return board


def _fill_backtrack(board):
    empties = empty_cells(board)
    if not empties:
        return True

    row, col = empties[0]
    candidates = list(candidates_for(board, row, col))
    random.shuffle(candidates)
    for value in candidates:
        board[row][col] = value
        if _fill_backtrack(board):
            return True
        board[row][col] = 0
    return False


# Greedy clue removal can stall short of the target: from an unlucky random
# starting grid, every remaining cell may be one whose removal would create
# a second solution. Measured on Expert (target 24): ~5% of single attempts
# ended around 28 clues — still uniquely solvable, but noticeably easier
# than "Expert" promises. Retrying with a fresh random grid fixes that at
# negligible cost (expected extra time ≈ 5% of one ~0.3s attempt).
MAX_ATTEMPTS = 5
ACCEPTABLE_OVERSHOOT = 2


def _generate_once(target_clues):
    solution = _fill_complete_grid()
    puzzle = copy_grid(solution)

    positions = [(r, c) for r in range(SIZE) for c in range(SIZE)]
    random.shuffle(positions)

    clue_count = SIZE * SIZE
    for row, col in positions:
        if clue_count <= target_clues:
            break
        removed_value = puzzle[row][col]
        puzzle[row][col] = 0
        if count_solutions_mrv(puzzle, limit=2) == 1:
            clue_count -= 1
        else:
            puzzle[row][col] = removed_value  # removing this one breaks uniqueness

    return puzzle, solution, clue_count


def generate(difficulty):
    """Returns (puzzle, solution) — puzzle has 0s for the cells the
    player needs to fill; solution is the complete answer.

    Retries (up to MAX_ATTEMPTS) until a puzzle lands within
    ACCEPTABLE_OVERSHOOT clues of the difficulty's target; if none does,
    returns the best attempt (fewest clues) — still uniquely solvable,
    just possibly a little easier than ideal."""
    target_clues = DIFFICULTY_TARGET_CLUES.get(difficulty, DIFFICULTY_TARGET_CLUES["medium"])

    best = None
    for _ in range(MAX_ATTEMPTS):
        puzzle, solution, clue_count = _generate_once(target_clues)
        if best is None or clue_count < best[2]:
            best = (puzzle, solution, clue_count)
        if clue_count <= target_clues + ACCEPTABLE_OVERSHOOT:
            break

    return best[0], best[1]
