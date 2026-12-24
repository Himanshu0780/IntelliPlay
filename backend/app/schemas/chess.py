"""Request/response schemas for /api/chess/*."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Difficulty = Literal["easy", "medium", "hard"]
Status = Literal["in_progress", "checkmate", "stalemate", "draw", "resigned"]
Winner = Literal["human", "ai"] | None


class MoveInfo(BaseModel):
    uci: str
    san: str


class NewGameResponse(BaseModel):
    fen: str
    turn: Literal["white"]
    legal_moves: list[str]
    is_check: bool
    started_at: datetime


class MoveRequest(BaseModel):
    fen: str
    move: str | None = None  # UCI, e.g. "e2e4" — omitted when resigning
    difficulty: Difficulty = "medium"
    started_at: datetime
    ai_move_times_ms: list[float] = Field(default_factory=list)
    resign: bool = False


class AchievementUnlock(BaseModel):
    key: str
    title: str
    description: str


class MoveResponse(BaseModel):
    fen: str
    status: Status
    winner: Winner
    human_move: MoveInfo | None
    ai_move: MoveInfo | None
    is_check: bool
    legal_moves: list[str]
    ai_move_time_ms: float | None
    ai_move_times_ms: list[float]
    newly_unlocked_achievements: list[AchievementUnlock] = Field(default_factory=list)


class UndoRequest(BaseModel):
    fen_history: list[str] = Field(default_factory=list)


class UndoResponse(BaseModel):
    fen: str
    legal_moves: list[str]
    is_check: bool
