"""
Achievement definitions, idempotent seeding, and unlock-checking.

ACHIEVEMENT_DEFINITIONS is the single source of truth for achievement
content — seed_achievements() reconciles it into the achievements table
at app startup (safe to run every boot: it only inserts rows for keys
that don't already exist, so adding a new achievement to this list in
a future update seeds itself in automatically without a data
migration).

check_and_unlock() is called right after every match/sudoku-history
save (see tictactoe_service, chess_service, sudoku_service) and returns
whatever was newly unlocked by that specific action, so the frontend
can show a notification for exactly what just happened — not a batch
of achievements the user unlocked minutes ago and never saw.
"""

from collections import Counter

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.achievement import Achievement, UserAchievement
from app.models.match import Match
from app.models.sudoku_history import SudokuHistory
from app.services.sudoku_rules import solved_by_player

ACHIEVEMENT_DEFINITIONS = [
    {"key": "first_victory", "title": "First Victory", "description": "Win your first game.", "category": "total_wins", "threshold": 1},
    {"key": "chess_beginner", "title": "Chess Beginner", "description": "Play your first Chess game.", "category": "chess_played", "threshold": 1},
    {"key": "chess_master", "title": "Chess Master", "description": "Win 10 Chess games.", "category": "chess_wins", "threshold": 10},
    {"key": "tictactoe_champion", "title": "Tic-Tac-Toe Champion", "description": "Win 10 Tic-Tac-Toe games.", "category": "tictactoe_wins", "threshold": 10},
    {"key": "sudoku_starter", "title": "Sudoku Starter", "description": "Solve your first Sudoku puzzle yourself (the Solve button doesn't count).", "category": "sudoku_solved", "threshold": 1},
    {"key": "sudoku_master", "title": "Sudoku Master", "description": "Solve 10 Sudoku puzzles yourself.", "category": "sudoku_solved", "threshold": 10},
    {"key": "games_10", "title": "10 Games Played", "description": "Play 10 games total (Chess + Tic-Tac-Toe).", "category": "total_games", "threshold": 10},
    {"key": "games_50", "title": "50 Games Played", "description": "Play 50 games total.", "category": "total_games", "threshold": 50},
    {"key": "games_100", "title": "100 Games Played", "description": "Play 100 games total.", "category": "total_games", "threshold": 100},
    {"key": "perfect_victory", "title": "Perfect Victory", "description": "Win a game on Hard difficulty.", "category": "hard_wins", "threshold": 1},
    {"key": "puzzle_solver", "title": "Puzzle Solver", "description": "Solve an Expert-difficulty Sudoku puzzle yourself.", "category": "expert_sudoku_solved", "threshold": 1},
]


def seed_achievements(db: Session) -> None:
    """Makes the achievements table match the catalog above: adds new entries and refreshes the wording and threshold
    of existing ones, so editing the catalog reaches an existing database without anyone touching it by hand.

    The key is each achievement's identity. Rows are never deleted and unlocks reference the row, so players keep
    everything they have earned."""
    existing = {row.key: row for row in db.execute(select(Achievement)).scalars()}
    for definition in ACHIEVEMENT_DEFINITIONS:
        row = existing.get(definition["key"])
        if row is None:
            db.add(Achievement(**definition))
            continue
        for field in ("title", "description", "category", "threshold"):
            if getattr(row, field) != definition[field]:
                setattr(row, field, definition[field])
    db.commit()


def _compute_counts(db: Session, user_id: int) -> dict[str, int]:
    matches = list(db.execute(select(Match).where(Match.user_id == user_id)).scalars())
    sudoku_sessions = list(db.execute(select(SudokuHistory).where(SudokuHistory.user_id == user_id)).scalars())
    sudoku_solved = [s for s in sudoku_sessions if solved_by_player(s)]  # not puzzles the Solve button did

    by_type_wins = Counter(m.game_type for m in matches if m.result == "win")

    return {
        "total_wins": sum(1 for m in matches if m.result == "win"),
        "chess_played": sum(1 for m in matches if m.game_type == "chess"),
        "chess_wins": by_type_wins.get("chess", 0),
        "tictactoe_wins": by_type_wins.get("tictactoe", 0),
        "sudoku_solved": len(sudoku_solved),
        "total_games": len(matches),
        "hard_wins": sum(1 for m in matches if m.result == "win" and m.difficulty == "hard"),
        "expert_sudoku_solved": sum(1 for s in sudoku_solved if s.difficulty == "expert"),
    }


def check_and_unlock(db: Session, user_id: int) -> list[Achievement]:
    """Unlocks any achievement whose criteria the user newly satisfies.
    Returns just the ones unlocked by this call, not all-time unlocks."""
    counts = _compute_counts(db, user_id)

    already_unlocked_ids = set(
        db.execute(select(UserAchievement.achievement_id).where(UserAchievement.user_id == user_id)).scalars()
    )

    newly_unlocked = []
    for achievement in db.execute(select(Achievement)).scalars():
        if achievement.id in already_unlocked_ids:
            continue
        if counts.get(achievement.category, 0) >= achievement.threshold:
            db.add(UserAchievement(user_id=user_id, achievement_id=achievement.id))
            newly_unlocked.append(achievement)

    if newly_unlocked:
        db.commit()

    return newly_unlocked


def get_achievement_statuses(db: Session, user_id: int) -> list[dict]:
    """Every achievement with this user's unlock status and progress —
    powers the Achievements tab, including progress bars for locked ones."""
    counts = _compute_counts(db, user_id)
    unlocked_at_by_id = {
        ua.achievement_id: ua.unlocked_at
        for ua in db.execute(select(UserAchievement).where(UserAchievement.user_id == user_id)).scalars()
    }

    statuses = []
    for achievement in db.execute(select(Achievement).order_by(Achievement.id)).scalars():
        progress = counts.get(achievement.category, 0)
        statuses.append(
            {
                "key": achievement.key,
                "title": achievement.title,
                "description": achievement.description,
                "unlocked": achievement.id in unlocked_at_by_id,
                "unlocked_at": unlocked_at_by_id.get(achievement.id),
                "progress": min(progress, achievement.threshold),
                "threshold": achievement.threshold,
            }
        )
    return statuses
