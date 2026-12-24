"""Tic-Tac-Toe routes: start a game, play a move, restart."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.tictactoe import MoveRequest, MoveResponse, NewGameResponse
from app.services import tictactoe_service
from app.services.tictactoe_service import IllegalMoveError

router = APIRouter(prefix="/api/tictactoe", tags=["tictactoe"])


def _fresh_board() -> NewGameResponse:
    return NewGameResponse(board=[""] * 9, current_turn="human", started_at=datetime.now(timezone.utc))


@router.post("/game", response_model=NewGameResponse, summary="Start a new Tic-Tac-Toe game")
def new_game(current_user: User = Depends(get_current_user)):
    return _fresh_board()


@router.post(
    "/move",
    response_model=MoveResponse,
    summary="Play a move — the AI responds immediately if the game continues",
    responses={400: {"description": "Illegal move (cell taken, out of bounds, or the game already ended)."}},
)
def move(
    payload: MoveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = tictactoe_service.play_move(
            db,
            current_user.id,
            payload.board,
            payload.position,
            payload.difficulty,
            payload.started_at,
            payload.ai_move_times_ms,
        )
    except IllegalMoveError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return result


@router.post("/restart", response_model=NewGameResponse, summary="Restart — equivalent to starting a new game")
def restart(current_user: User = Depends(get_current_user)):
    return _fresh_board()
