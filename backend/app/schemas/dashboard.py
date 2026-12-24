"""Response schemas for GET /api/dashboard."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class StatisticsResponse(BaseModel):
    games_played: int
    wins: int
    losses: int
    draws: int
    win_rate: float
    sudoku_solved: int


class AIPerformanceResponse(BaseModel):
    avg_ai_move_time_ms: float | None
    total_ai_moves: int
    avg_game_duration_seconds: float | None


class RecentGameResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    game_type: str
    opponent: str
    result: str
    difficulty: str
    duration_seconds: int
    created_at: datetime


class RecentSudokuResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    difficulty: str
    completion_status: str
    solving_time_seconds: int
    algorithm: str
    created_at: datetime


class DashboardResponse(BaseModel):
    statistics: StatisticsResponse
    ai_performance: AIPerformanceResponse
    recent_games: list[RecentGameResponse]
    recent_sudoku: list[RecentSudokuResponse]
