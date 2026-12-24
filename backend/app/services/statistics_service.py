"""
Statistics & Analytics aggregation for GET /api/statistics.

A richer, chart-oriented sibling to dashboard_service.py's quick-glance
aggregates — same reasoning applies: with per-user match history at the
scale a personal gaming app actually sees, computing live in Python
(rather than a cached table or complex SQL) is simpler and still fast.
"""

from collections import Counter

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.achievement import UserAchievement
from app.models.match import Match
from app.models.sudoku_history import SudokuHistory
from app.services.sudoku_rules import solved_by_player


def get_statistics(db: Session, user_id: int) -> dict:
    matches = list(
        db.execute(select(Match).where(Match.user_id == user_id).order_by(Match.created_at, Match.id)).scalars()
    )
    sudoku_sessions = list(
        db.execute(
            select(SudokuHistory).where(SudokuHistory.user_id == user_id).order_by(SudokuHistory.created_at, SudokuHistory.id)
        ).scalars()
    )

    wins = sum(1 for m in matches if m.result == "win")
    losses = sum(1 for m in matches if m.result == "loss")
    draws = sum(1 for m in matches if m.result == "draw")
    games_played = len(matches)

    move_times = [m.avg_ai_move_time_ms for m in matches if m.avg_ai_move_time_ms is not None]
    durations = [m.duration_seconds for m in matches]
    sudoku_solved = [s for s in sudoku_sessions if solved_by_player(s)]
    solving_times = [s.solving_time_seconds for s in sudoku_solved]

    games_by_type = Counter(m.game_type for m in matches)
    difficulty_counts = Counter(m.difficulty for m in matches) + Counter(s.difficulty for s in sudoku_sessions)

    return {
        "summary": {
            "games_played": games_played,
            "wins": wins,
            "losses": losses,
            "draws": draws,
            "win_rate": round(wins / games_played, 4) if games_played else 0.0,
            "avg_ai_move_time_ms": round(sum(move_times) / len(move_times), 1) if move_times else None,
            "avg_game_duration_seconds": round(sum(durations) / len(durations), 1) if durations else None,
            "sudoku_solved": len(sudoku_solved),
            "avg_sudoku_solving_time_seconds": round(sum(solving_times) / len(solving_times), 1) if solving_times else None,
        },
        "games_by_type": {
            "chess": games_by_type.get("chess", 0),
            "tictactoe": games_by_type.get("tictactoe", 0),
            "sudoku": len(sudoku_solved),
        },
        "ai_response_time_series": [
            {"date": m.created_at, "avg_move_time_ms": m.avg_ai_move_time_ms}
            for m in matches
            if m.avg_ai_move_time_ms is not None
        ],
        "sudoku_performance_series": [
            {"date": s.created_at, "solving_time_seconds": s.solving_time_seconds} for s in sudoku_solved
        ],
        "difficulty_distribution": {
            "easy": difficulty_counts.get("easy", 0),
            "medium": difficulty_counts.get("medium", 0),
            "hard": difficulty_counts.get("hard", 0),
            "expert": difficulty_counts.get("expert", 0),
        },
    }


def reset_statistics(db: Session, user_id: int, include_achievements: bool) -> dict:
    """Permanently deletes this user's match and Sudoku history. Earned
    achievements are kept unless include_achievements is set — they're a
    record of milestones reached, not a statistic derived from history.
    Every delete is scoped to user_id; nobody else's data is touched."""
    matches_deleted = db.execute(delete(Match).where(Match.user_id == user_id)).rowcount or 0
    sudoku_deleted = db.execute(delete(SudokuHistory).where(SudokuHistory.user_id == user_id)).rowcount or 0
    achievements_reset = 0
    if include_achievements:
        achievements_reset = db.execute(delete(UserAchievement).where(UserAchievement.user_id == user_id)).rowcount or 0
    db.commit()
    return {
        "matches_deleted": matches_deleted,
        "sudoku_sessions_deleted": sudoku_deleted,
        "achievements_reset": achievements_reset,
    }
