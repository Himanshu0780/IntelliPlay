"""Match and Sudoku history queries, with optional filtering for the
Match History / Sudoku History pages."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.match import Match
from app.models.sudoku_history import SudokuHistory


def get_matches(
    db: Session,
    user_id: int,
    game_type: str | None = None,
    result: str | None = None,
    difficulty: str | None = None,
) -> list[Match]:
    query = select(Match).where(Match.user_id == user_id)
    if game_type:
        query = query.where(Match.game_type == game_type)
    if result:
        query = query.where(Match.result == result)
    if difficulty:
        query = query.where(Match.difficulty == difficulty)
    query = query.order_by(Match.created_at.desc(), Match.id.desc())
    return list(db.execute(query).scalars())


def get_sudoku_history(
    db: Session,
    user_id: int,
    difficulty: str | None = None,
    completion_status: str | None = None,
) -> list[SudokuHistory]:
    query = select(SudokuHistory).where(SudokuHistory.user_id == user_id)
    if difficulty:
        query = query.where(SudokuHistory.difficulty == difficulty)
    if completion_status:
        query = query.where(SudokuHistory.completion_status == completion_status)
    query = query.order_by(SudokuHistory.created_at.desc(), SudokuHistory.id.desc())
    return list(db.execute(query).scalars())
