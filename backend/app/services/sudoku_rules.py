"""What counts as a Sudoku puzzle the *player* solved.

The Solve button records a finished puzzle too — the history shows exactly what happened and which algorithm did it —
but a puzzle the machine solved is not the player's achievement. It must not count toward the solved total, the average
solve time, or the Sudoku achievements; otherwise "Puzzle Solver" could be earned by clicking Solve on an Expert puzzle.

A solve by the player is recorded with algorithm "manual" (hints included: the player still filled in the grid); a
machine solve with "backtracking" or "csp". One definition, used everywhere, so the dashboard, the analytics, the
profile and the achievements can never disagree.
"""

from sqlalchemy import and_

from app.models.sudoku_history import SudokuHistory

PLAYER_SOLVE = and_(SudokuHistory.completion_status == "completed", SudokuHistory.algorithm == "manual")  # for SQL queries


def solved_by_player(session: SudokuHistory) -> bool:
    """The same rule, for rows that are already loaded."""
    return session.completion_status == "completed" and session.algorithm == "manual"
