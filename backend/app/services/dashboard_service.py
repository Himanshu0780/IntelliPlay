"""
Dashboard aggregation queries.

Computed on the fly rather than cached in a separate `statistics` table:
with zero rows to aggregate right now, a cache buys nothing but
invalidation complexity. A dedicated table is worth revisiting once
there's enough real match history for the aggregate queries to matter.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.match import Match
from app.models.sudoku_history import SudokuHistory
from app.services.sudoku_rules import PLAYER_SOLVE

RECENT_LIMIT = 5


def get_statistics(db: Session, user_id: int) -> dict:
    rows = db.execute(
        select(Match.result, func.count()).where(Match.user_id == user_id).group_by(Match.result)
    ).all()
    counts = dict(rows)
    wins, losses, draws = counts.get("win", 0), counts.get("loss", 0), counts.get("draw", 0)
    games_played = wins + losses + draws

    sudoku_solved = (
        db.scalar(
            select(func.count())
            .select_from(SudokuHistory)
            .where(SudokuHistory.user_id == user_id, PLAYER_SOLVE)
        )
        or 0
    )

    return {
        "games_played": games_played,
        "wins": wins,
        "losses": losses,
        "draws": draws,
        "win_rate": round(wins / games_played, 4) if games_played else 0.0,
        "sudoku_solved": sudoku_solved,
    }


def get_ai_performance(db: Session, user_id: int) -> dict:
    avg_move_time, total_moves, avg_duration = db.execute(
        select(
            func.avg(Match.avg_ai_move_time_ms),
            func.sum(Match.ai_move_count),
            func.avg(Match.duration_seconds),
        ).where(Match.user_id == user_id)
    ).one()

    return {
        "avg_ai_move_time_ms": round(avg_move_time, 1) if avg_move_time is not None else None,
        "total_ai_moves": int(total_moves) if total_moves is not None else 0,
        "avg_game_duration_seconds": round(avg_duration, 1) if avg_duration is not None else None,
    }


def get_recent_games(db: Session, user_id: int, limit: int = RECENT_LIMIT) -> list[Match]:
    return list(
        db.execute(
            select(Match).where(Match.user_id == user_id).order_by(Match.created_at.desc(), Match.id.desc()).limit(limit)
        ).scalars()
    )


def get_recent_sudoku(db: Session, user_id: int, limit: int = RECENT_LIMIT) -> list[SudokuHistory]:
    return list(
        db.execute(
            select(SudokuHistory)
            .where(SudokuHistory.user_id == user_id)
            .order_by(SudokuHistory.created_at.desc(), SudokuHistory.id.desc())
            .limit(limit)
        ).scalars()
    )
