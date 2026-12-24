"""Achievements route."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.achievement import AchievementStatus
from app.services import achievement_service

router = APIRouter(prefix="/api/achievements", tags=["achievements"])


@router.get(
    "",
    response_model=list[AchievementStatus],
    summary="Get every achievement with this user's unlock status and progress",
)
def get_achievements(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return achievement_service.get_achievement_statuses(db, current_user.id)
