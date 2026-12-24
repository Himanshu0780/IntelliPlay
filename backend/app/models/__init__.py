"""
SQLAlchemy ORM models.

Every model must be imported here so Base.metadata (and Alembic's
autogenerate) can discover it — a model defined but never imported into
this package is invisible to migrations.

Currently: User (Phase 2), Match + SudokuHistory (Phase 5),
Achievement + UserAchievement (Phase 10), UserSettings (Phase 11).
"""

from app.models.achievement import Achievement, UserAchievement
from app.models.match import Match
from app.models.settings import UserSettings
from app.models.sudoku_history import SudokuHistory
from app.models.user import User

__all__ = ["User", "Match", "SudokuHistory", "Achievement", "UserAchievement", "UserSettings"]
