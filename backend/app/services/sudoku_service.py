"""
Sudoku game orchestration.

Stateless, same philosophy as tictactoe_service.py: the frontend carries
the puzzle (original clues) and current grid state between requests
rather than the backend tracking an in-progress session server-side.
Solving is fast enough (single-digit to low-hundreds of ms even at
Expert difficulty) that recomputing the answer fresh on each Solve/Hint
call is simpler than persisting it, and never risks serving a stale or
mismatched solution.

History-saving piggybacks on /validate rather than adding a fifth
endpoint beyond the four the spec lists: when the frontend detects the
grid is fully filled, it sends the completion-tracking fields
(difficulty, started_at, algorithm) exactly once, and a SudokuHistory
row is written if (and only if) the grid is actually solved correctly.
"""

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from app.algorithms.sudoku.backtracking import solve as backtracking_solve
from app.algorithms.sudoku.backtracking import solve_mrv
from app.algorithms.sudoku.csp_solver import solve_with_trace
from app.algorithms.sudoku.generator import generate as generate_puzzle
from app.algorithms.sudoku.grid import candidates_for, empty_cells, find_conflicts, is_complete
from app.models.sudoku_history import SudokuHistory
from app.services import achievement_service
from app.utils.timing import timed_ms


class InvalidPuzzleError(Exception):
    pass


class NoHintAvailableError(Exception):
    pass


def generate(difficulty: str) -> dict:
    puzzle, _solution = generate_puzzle(difficulty)
    clue_count = sum(1 for row in puzzle for v in row if v != 0)
    return {"puzzle": puzzle, "difficulty": difficulty, "clue_count": clue_count}


def solve(puzzle: list[list[int]], algorithm: str, include_steps: bool) -> dict:
    # A puzzle with pre-existing conflicts (e.g. two 5s already given in
    # one row) isn't something naive backtracking can detect on its own:
    # candidates_for() only stops the *algorithm* from placing a
    # conflicting value, it says nothing about values that were already
    # there before solving started. Given a large enough contradictory
    # board, that made an earlier version of this function hang rather
    # than fail — checking up front costs nothing and fails fast instead.
    if find_conflicts(puzzle):
        raise InvalidPuzzleError("This puzzle has conflicting given values.")

    steps = None
    truncated = False

    if algorithm == "csp":
        (csp_result, solve_ms) = timed_ms(solve_with_trace, puzzle)
        solution, csp_steps, csp_truncated = csp_result
        if include_steps:
            steps, truncated = csp_steps, csp_truncated
        if solution is None:
            # CSP hit its step budget before finishing — fall back to
            # the fast, MRV-ordered solver (not naive backtracking) so
            # the final answer stays reliable even when the trace itself
            # was cut short.
            (solution, fallback_ms) = timed_ms(solve_mrv, puzzle)
            solve_ms += fallback_ms
    else:
        (solution, solve_ms) = timed_ms(backtracking_solve, puzzle)

    if solution is None:
        raise InvalidPuzzleError("This puzzle has no solution.")

    return {
        "solution": solution,
        "algorithm": algorithm,
        "steps": steps,
        "truncated": truncated,
        "solve_time_ms": solve_ms,
    }


def validate(
    db: Session,
    user_id: int,
    grid: list[list[int]],
    difficulty: str | None,
    started_at: datetime | None,
    algorithm: str | None,
) -> dict:
    conflicts = find_conflicts(grid)
    complete = is_complete(grid)
    solved = complete and not conflicts

    history_saved = False
    newly_unlocked_achievements = []
    if solved and difficulty and started_at and algorithm:
        duration = max(0, round((datetime.now(timezone.utc) - started_at).total_seconds()))
        db.add(
            SudokuHistory(
                user_id=user_id,
                difficulty=difficulty,
                solving_time_seconds=duration,
                algorithm=algorithm,
                completion_status="completed",
            )
        )
        db.commit()
        history_saved = True
        newly_unlocked = achievement_service.check_and_unlock(db, user_id)
        newly_unlocked_achievements = [{"key": a.key, "title": a.title, "description": a.description} for a in newly_unlocked]

    return {
        "valid": not conflicts,
        "conflicts": sorted(conflicts),
        "is_complete": complete,
        "is_solved": solved,
        "history_saved": history_saved,
        "newly_unlocked_achievements": newly_unlocked_achievements,
    }


def hint(puzzle: list[list[int]], current: list[list[int]]) -> dict:
    if find_conflicts(puzzle):
        raise InvalidPuzzleError("This puzzle has conflicting given values.")

    solution = solve_mrv(puzzle)
    if solution is None:
        raise InvalidPuzzleError("This puzzle has no solution.")

    empties = empty_cells(current)
    if not empties:
        raise NoHintAvailableError("The puzzle is already full.")

    # MRV: hint the most-constrained empty cell in the CURRENT grid — the
    # one where the player has the least room to go wrong on their own,
    # so a hint there tends to be the most useful.
    row, col = min(empties, key=lambda rc: len(candidates_for(current, rc[0], rc[1])))
    return {"row": row, "col": col, "value": solution[row][col]}
