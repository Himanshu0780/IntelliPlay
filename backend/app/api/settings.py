"""Settings routes: read/update preferences, and reset saved statistics."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.settings import (
    ResetStatisticsRequest,
    ResetStatisticsResponse,
    SettingsResponse,
    SettingsUpdateRequest,
)
from app.services import settings_service, statistics_service

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get(
    "",
    response_model=SettingsResponse,
    summary="Get the current user's preferences (defaults until they first save)",
)
def get_settings(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return settings_service.get_settings(db, current_user.id)


@router.put(
    "",
    response_model=SettingsResponse,
    summary="Update preferences — only the fields you send are changed",
    responses={422: {"description": "An unknown field, or a value that isn't allowed."}},
)
def update_settings(
    payload: SettingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return settings_service.update_settings(db, current_user.id, payload.model_dump(exclude_unset=True))


@router.post(
    "/reset-statistics",
    response_model=ResetStatisticsResponse,
    summary="Permanently delete the current user's match and Sudoku history",
    description="Achievements you've already earned are kept unless include_achievements is true. "
    "Other users' data is never touched. This cannot be undone.",
)
def reset_statistics(
    payload: ResetStatisticsRequest | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    include_achievements = payload.include_achievements if payload else False
    return statistics_service.reset_statistics(db, current_user.id, include_achievements)
