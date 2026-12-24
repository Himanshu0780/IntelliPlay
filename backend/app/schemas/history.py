"""Response schemas for GET /api/matches and GET /api/sudoku/history."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    game_type: str
    opponent: str
    result: str
    difficulty: str
    duration_seconds: int
    created_at: datetime


class SudokuHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    difficulty: str
    solving_time_seconds: int
    algorithm: str
    completion_status: str
    created_at: datetime
