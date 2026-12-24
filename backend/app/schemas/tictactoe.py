"""Request/response schemas for /api/tictactoe/*."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Difficulty = Literal["easy", "medium", "hard"]
Status = Literal["in_progress", "win", "loss", "draw"]

VALID_CELLS = {"", "X", "O"}


class NewGameResponse(BaseModel):
    board: list[str]
    current_turn: Literal["human"]
    started_at: datetime


class MoveRequest(BaseModel):
    board: list[str] = Field(min_length=9, max_length=9)
    position: int = Field(ge=0, le=8)
    difficulty: Difficulty
    started_at: datetime
    ai_move_times_ms: list[float] = Field(default_factory=list)

    @field_validator("board")
    @classmethod
    def cells_must_be_valid(cls, board: list[str]) -> list[str]:
        if any(cell not in VALID_CELLS for cell in board):
            raise ValueError('Each cell must be "", "X", or "O".')
        return board


class AchievementUnlock(BaseModel):
    key: str
    title: str
    description: str


class MoveResponse(BaseModel):
    board: list[str]
    status: Status
    winning_line: list[int] | None
    ai_move: int | None
    ai_move_time_ms: float | None
    ai_move_times_ms: list[float]
    newly_unlocked_achievements: list[AchievementUnlock] = Field(default_factory=list)
