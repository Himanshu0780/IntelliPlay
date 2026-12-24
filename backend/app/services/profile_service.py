"""
Profile aggregation: identity + stats + a computed win streak and
achievement tier, on top of what dashboard_service/statistics_service
already compute for their own pages.
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.achievement import Achievement, UserAchievement
from app.models.match import Match
from app.models.sudoku_history import SudokuHistory
from app.models.user import User
from app.services.sudoku_rules import solved_by_player

LEVEL_THRESHOLDS = [
    (0, "Newcomer"),
    (1, "Bronze"),
    (4, "Silver"),
    (8, "Gold"),
    (11, "Platinum"),
]


def _achievement_level(unlocked_count: int) -> str:
    level = LEVEL_THRESHOLDS[0][1]
    for threshold, name in LEVEL_THRESHOLDS:
        if unlocked_count >= threshold:
            level = name
    return level


def _current_streak(matches_newest_first: list[Match]) -> int:
    streak = 0
    for m in matches_newest_first:
        if m.result == "win":
            streak += 1
        else:
            break
    return streak


def get_profile(db: Session, user: User) -> dict:
    matches = list(
        db.execute(
            select(Match).where(Match.user_id == user.id).order_by(Match.created_at.desc(), Match.id.desc())
        ).scalars()
    )
    sudoku_sessions = list(db.execute(select(SudokuHistory).where(SudokuHistory.user_id == user.id)).scalars())
    sudoku_solved_count = sum(1 for s in sudoku_sessions if solved_by_player(s))

    wins = sum(1 for m in matches if m.result == "win")
    games_played = len(matches)

    unlocked_count = len(
        list(db.execute(select(UserAchievement).where(UserAchievement.user_id == user.id)).scalars())
    )
    total_achievements = len(list(db.execute(select(Achievement)).scalars()))

    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "created_at": user.created_at,
        "games_played": games_played,
        "win_rate": round(wins / games_played, 4) if games_played else 0.0,
        "sudoku_solved": sudoku_solved_count,
        "current_streak": _current_streak(matches),
        "achievement_level": _achievement_level(unlocked_count),
        "achievements_unlocked": unlocked_count,
        "achievements_total": total_achievements,
    }


class DuplicateFieldError(Exception):
    def __init__(self, field: str):
        self.field = field
        super().__init__(f"An account with that {field} already exists.")


def update_profile(db: Session, user: User, username: str | None, email: str | None) -> User:
    if username and username != user.username:
        existing = db.execute(select(User).where(User.username == username)).scalar_one_or_none()
        if existing:
            raise DuplicateFieldError("username")
        user.username = username
    if email and email != user.email:
        existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if existing:
            raise DuplicateFieldError("email")
        user.email = email
    db.commit()
    db.refresh(user)
    return user
