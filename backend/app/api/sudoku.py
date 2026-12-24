"""Sudoku routes: generate, solve, validate, hint, history."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.history import SudokuHistoryResponse
from app.schemas.sudoku import (
    GenerateRequest,
    GenerateResponse,
    HintRequest,
    HintResponse,
    SolveRequest,
    SolveResponse,
    ValidateRequest,
    ValidateResponse,
)
from app.services import history_service, sudoku_service
from app.services.sudoku_service import InvalidPuzzleError, NoHintAvailableError

router = APIRouter(prefix="/api/sudoku", tags=["sudoku"])


@router.post("/generate", response_model=GenerateResponse, summary="Generate a new puzzle at the given difficulty")
def generate(payload: GenerateRequest, current_user: User = Depends(get_current_user)):
    return sudoku_service.generate(payload.difficulty)


@router.post(
    "/solve",
    response_model=SolveResponse,
    summary="Solve a puzzle — optionally including a step-by-step trace for visualization",
    responses={400: {"description": "The puzzle has no valid solution."}},
)
def solve(payload: SolveRequest, current_user: User = Depends(get_current_user)):
    try:
        return sudoku_service.solve(payload.puzzle, payload.algorithm, payload.include_steps)
    except InvalidPuzzleError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post(
    "/validate",
    response_model=ValidateResponse,
    summary="Check a grid for rule violations; records a completed session to history if fully solved",
)
def validate(
    payload: ValidateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return sudoku_service.validate(
        db,
        current_user.id,
        payload.grid,
        payload.difficulty,
        payload.started_at,
        payload.algorithm,
    )


@router.post(
    "/hint",
    response_model=HintResponse,
    summary="Reveal the correct value for the most-constrained empty cell",
    responses={400: {"description": "The puzzle has no valid solution, or is already full."}},
)
def hint(payload: HintRequest, current_user: User = Depends(get_current_user)):
    try:
        return sudoku_service.hint(payload.puzzle, payload.current)
    except (InvalidPuzzleError, NoHintAvailableError) as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.get(
    "/history",
    response_model=list[SudokuHistoryResponse],
    summary="Get the current user's Sudoku session history, with optional filters",
)
def get_sudoku_history(
    difficulty: Literal["easy", "medium", "hard", "expert"] | None = Query(default=None),
    completion_status: Literal["completed", "abandoned"] | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return history_service.get_sudoku_history(db, current_user.id, difficulty, completion_status)
