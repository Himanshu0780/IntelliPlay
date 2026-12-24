"""Match history route."""

from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.history import MatchResponse
from app.services import history_service

router = APIRouter(prefix="/api/matches", tags=["matches"])


@router.get("", response_model=list[MatchResponse], summary="Get the current user's match history, with optional filters")
def get_matches(
    game_type: Literal["chess", "tictactoe"] | None = Query(default=None),
    result: Literal["win", "loss", "draw"] | None = Query(default=None),
    difficulty: Literal["easy", "medium", "hard"] | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return history_service.get_matches(db, current_user.id, game_type, result, difficulty)
