"""
Tests for the Sudoku algorithms (no HTTP layer).

Strategy: use the generator (already benchmarked and internally
cross-checked) to produce real fixtures with known-correct solutions,
plus one independently hand-verified case, rather than trusting a
puzzle transcribed from memory. The two solvers are cross-validated
against each other — for a uniquely-solvable puzzle, backtracking and
CSP must always agree, since there's only one correct answer.
"""

import random

import pytest

from app.algorithms.sudoku.backtracking import count_solutions, count_solutions_mrv, solve, solve_mrv
from app.algorithms.sudoku.csp_solver import solve_with_trace
from app.algorithms.sudoku.generator import DIFFICULTY_TARGET_CLUES, generate
from app.algorithms.sudoku.grid import (
    candidates_for,
    find_conflicts,
    is_complete,
    is_solved,
    peers,
)

VALID_COMPLETE_GRID = [
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    [4, 5, 6, 7, 8, 9, 1, 2, 3],
    [7, 8, 9, 1, 2, 3, 4, 5, 6],
    [2, 3, 1, 5, 6, 4, 8, 9, 7],
    [5, 6, 4, 8, 9, 7, 2, 3, 1],
    [8, 9, 7, 2, 3, 1, 5, 6, 4],
    [3, 1, 2, 6, 4, 5, 9, 7, 8],
    [6, 4, 5, 9, 7, 8, 3, 1, 2],
    [9, 7, 8, 3, 1, 2, 6, 4, 5],
]


def test_fixture_grid_is_actually_valid():
    # Sanity-check the hand-constructed fixture itself, rather than
    # trusting a pattern transcribed from memory.
    assert is_solved(VALID_COMPLETE_GRID)


# --- grid.py ----------------------------------------------------------------


def test_peers_count_is_twenty_for_every_cell():
    # 8 row + 8 column + 4 additional box cells not already counted = 20,
    # true for every cell on a 9x9 board regardless of position.
    for row in range(9):
        for col in range(9):
            assert len(peers(row, col)) == 20


def test_peers_excludes_the_cell_itself():
    assert (4, 4) not in peers(4, 4)


def test_candidates_for_excludes_peer_values():
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 5  # row peer of (0,3): same row (0)
    grid[8][3] = 9  # column peer of (0,3): same column (3), far enough away to not also be a box peer
    grid[1][4] = 3  # box peer of (0,3): box spans rows 0-2, cols 3-5 — (1,4) is inside it, sharing neither row nor column
    candidates = candidates_for(grid, 0, 3)
    assert candidates == set(range(1, 10)) - {5, 9, 3}


def test_find_conflicts_detects_a_row_duplicate():
    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 5
    grid[0][5] = 5
    conflicts = find_conflicts(grid)
    assert (0, 0) in conflicts
    assert (0, 5) in conflicts


def test_find_conflicts_is_empty_for_a_valid_grid():
    assert find_conflicts(VALID_COMPLETE_GRID) == set()


def test_is_complete_and_is_solved():
    assert is_complete(VALID_COMPLETE_GRID) is True
    assert is_solved(VALID_COMPLETE_GRID) is True

    almost = [row[:] for row in VALID_COMPLETE_GRID]
    almost[0][0] = 0
    assert is_complete(almost) is False
    assert is_solved(almost) is False


# --- backtracking.py ----------------------------------------------------------


def test_solve_fills_a_single_empty_cell_correctly():
    # Independently reasoned, not generator-produced: exactly one cell
    # empty, so there's exactly one legal value for it.
    grid = [row[:] for row in VALID_COMPLETE_GRID]
    correct_value = grid[4][4]
    grid[4][4] = 0

    solution = solve(grid)
    assert solution[4][4] == correct_value
    assert solution == VALID_COMPLETE_GRID


def test_solve_returns_none_for_an_unsolvable_grid():
    # Every peer of (0,0) covers all 9 digits between them, so (0,0) has
    # zero legal candidates from the very first cell examined — an
    # immediate, fast-to-detect dead end. (A "two 5s in the same row"
    # style contradiction was tried first, but naive, unshuffled
    # backtracking can take a very long time to discover that kind of
    # non-local contradiction across a mostly-empty 79-cell board.)
    grid = [[0] * 9 for _ in range(9)]
    for col, value in enumerate([1, 2, 3, 4, 5, 6, 7, 8], start=1):
        grid[0][col] = value
    grid[1][0] = 9
    assert candidates_for(grid, 0, 0) == set()  # sanity-check the fixture
    assert solve(grid) is None


@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard", "expert"])
def test_solve_mrv_agrees_with_naive_solve(difficulty):
    puzzle, solution = generate(difficulty)
    assert solve_mrv(puzzle) == solve(puzzle) == solution


def test_neither_solver_independently_detects_conflicting_given_values():
    """
    Documents an important, easy-to-miss limitation shared by BOTH
    solve() and solve_mrv(): neither checks whether the puzzle's given
    (pre-filled) values are mutually consistent — candidates_for() only
    stops the *algorithm's own* placements from conflicting with
    existing values, it says nothing about two given values that
    already conflict with each other. MRV ordering does not fix this
    either — it was originally assumed to (a reasonable-sounding but
    wrong assumption), and disproving that assumption by actually
    running it (with a timeout) is what caught this.

    This is why sudoku_service.solve()/hint() explicitly call
    find_conflicts() before ever reaching a solver — that check, not a
    smarter search order, is the actual fix. This test is intentionally
    NOT executed — see test_sudoku_api.py for the real, safe assertion
    that the service layer rejects this input quickly.
    """
    pytest.skip(
        "Both solve() and solve_mrv() hang on this input by design (no "
        "internal conflict check) — see docstring. Not run to avoid "
        "hanging the suite; the actual fix is tested at the service "
        "layer in test_sudoku_api.py instead."
    )


def test_count_solutions_recognizes_a_unique_puzzle():
    puzzle, _solution = generate("easy")
    assert count_solutions(puzzle, limit=2) == 1


def test_count_solutions_recognizes_multiple_solutions():
    # Start from a verified-unique puzzle, then remove additional clues
    # WITHOUT checking uniqueness this time — reliably introduces
    # ambiguity (achieving uniqueness is precisely what the generator's
    # careful checking is for; removing more clues carelessly breaks it
    # almost every time). Uses the MRV counter so this stays fast even
    # though the grid is now fairly open — the naive counter's worst
    # case is nearly-empty boards, which this deliberately avoids by
    # only removing a modest number of additional cells.
    puzzle, _solution = generate("easy")
    filled = [(r, c) for r in range(9) for c in range(9) if puzzle[r][c] != 0]
    random.Random(7).shuffle(filled)
    for r, c in filled[:15]:
        puzzle[r][c] = 0

    assert count_solutions_mrv(puzzle, limit=2) == 2  # capped at the limit, definitely not unique


@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard", "expert"])
def test_count_solutions_mrv_agrees_with_naive_count(difficulty):
    # The MRV-ordered counter exists purely for speed — it must always
    # agree with the naive one, just faster.
    puzzle, _solution = generate(difficulty)
    assert count_solutions_mrv(puzzle, limit=2) == count_solutions(puzzle, limit=2) == 1


# --- csp_solver.py --------------------------------------------------------------


def test_csp_solver_agrees_with_backtracking_on_a_generated_puzzle():
    puzzle, solution = generate("medium")
    csp_solution, steps, truncated = solve_with_trace(puzzle)
    assert truncated is False
    assert csp_solution == solution == solve(puzzle)
    assert len(steps) > 0
    assert any(step["type"] == "solved" for step in steps)


def test_csp_solver_step_types_are_well_formed():
    puzzle, _solution = generate("easy")
    _solution, steps, _truncated = solve_with_trace(puzzle)
    seen_types = {step["type"] for step in steps}
    assert seen_types <= {"checking", "trying", "placed", "backtrack", "violation", "solved"}
    assert "checking" in seen_types  # every solve does at least one MRV pick


def test_csp_solver_reports_truncation_honestly():
    puzzle, _solution = generate("expert")
    solution, steps, truncated = solve_with_trace(puzzle, max_steps=5)
    assert truncated is True
    assert solution is None  # didn't finish within the tiny budget
    # The budget check happens once per recursive call, and a single call
    # can append up to 3 steps (checking/trying/placed) before the *next*
    # call sees the limit — so it can overshoot slightly. It should never
    # overshoot by more than one full cycle's worth, though.
    assert 5 <= len(steps) <= 8


# --- generator.py ---------------------------------------------------------------


@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard", "expert"])
def test_generate_produces_a_uniquely_solvable_puzzle(difficulty):
    puzzle, solution = generate(difficulty)

    assert is_solved(solution)
    assert count_solutions(puzzle, limit=2) == 1
    assert solve(puzzle) == solution

    clue_count = sum(1 for row in puzzle for v in row if v != 0)
    target = DIFFICULTY_TARGET_CLUES[difficulty]
    # Never below target: generation stops removing clues once it reaches it
    # (a deterministic invariant). And not meaningfully above it: a single
    # greedy attempt stalls short of the target ~5% of the time on Expert
    # (measured: 2/40 landed at 28 clues), which is why generate() retries —
    # so a miss now takes every one of 5 attempts failing (~0.05^5).
    assert target <= clue_count <= target + 2


def test_generate_puzzles_are_not_all_identical():
    # Randomized generation — two calls shouldn't produce the same puzzle.
    puzzle_a, _ = generate("medium")
    puzzle_b, _ = generate("medium")
    assert puzzle_a != puzzle_b


def test_counting_stops_at_the_limit_instead_of_enumerating_every_solution():
    """An empty grid has an astronomical number of solutions; limit=2 is how the
    generator asks 'is this puzzle unique?' without waiting for all of them."""
    empty = [[0] * 9 for _ in range(9)]
    assert count_solutions(empty, limit=2) == 2
    assert count_solutions_mrv(empty, limit=2) == 2


def test_a_filled_cell_has_no_candidates():
    from app.algorithms.sudoku.grid import candidates_for

    grid = [[0] * 9 for _ in range(9)]
    grid[0][0] = 5
    assert candidates_for(grid, 0, 0) == set()
    assert 5 not in candidates_for(grid, 0, 1)  # but it rules 5 out for its row-mates


def test_a_limit_of_zero_counts_nothing():
    """The entry guard on the counters: asking for zero solutions finds zero, immediately."""
    puzzle = [[0] * 9 for _ in range(9)]
    assert count_solutions(puzzle, limit=0) == 0
    assert count_solutions_mrv(puzzle, limit=0) == 0
