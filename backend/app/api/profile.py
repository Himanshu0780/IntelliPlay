"""Profile route: enriched identity + stats, and profile updates."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.profile import ProfileResponse, ProfileUpdateRequest
from app.services import profile_service
from app.services.profile_service import DuplicateFieldError

router = APIRouter(prefix="/api/profile", tags=["profile"])


@router.get(
    "",
    response_model=ProfileResponse,
    summary="Get the current user's profile, stats, win streak, and achievement level",
)
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return profile_service.get_profile(db, current_user)


@router.put(
    "",
    response_model=ProfileResponse,
    summary="Update username and/or email",
    responses={409: {"description": "That username or email is already taken."}},
)
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        updated_user = profile_service.update_profile(db, current_user, payload.username, payload.email)
    except DuplicateFieldError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return profile_service.get_profile(db, updated_user)
