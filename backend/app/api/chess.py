"""Chess routes: start a game, play a move (or resign), undo, restart."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.chess import MoveRequest, MoveResponse, NewGameResponse, UndoRequest, UndoResponse
from app.services import chess_service
from app.services.chess_service import IllegalMoveError

router = APIRouter(prefix="/api/chess", tags=["chess"])


@router.post("/game", response_model=NewGameResponse, summary="Start a new Chess game — the human always plays White")
def new_game(current_user: User = Depends(get_current_user)):
    return chess_service.new_game()


@router.post(
    "/move",
    response_model=MoveResponse,
    summary="Play a move (or resign) — the AI responds immediately if the game continues",
    responses={400: {"description": "Illegal move, or a malformed board position."}},
)
def move(
    payload: MoveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return chess_service.play_move(
            db,
            current_user.id,
            payload.fen,
            payload.move,
            payload.difficulty,
            payload.started_at,
            payload.ai_move_times_ms,
            resign=payload.resign,
        )
    except IllegalMoveError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/undo",
    response_model=UndoResponse,
    summary="Revert to the position before the last completed round",
    responses={400: {"description": "The FEN history contains an invalid position."}},
)
def undo(payload: UndoRequest, current_user: User = Depends(get_current_user)):
    try:
        return chess_service.undo(payload.fen_history)
    except IllegalMoveError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/restart", response_model=NewGameResponse, summary="Restart — equivalent to starting a new game")
def restart(current_user: User = Depends(get_current_user)):
    return chess_service.new_game()
