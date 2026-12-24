"""Response schemas for GET /api/statistics."""

from datetime import datetime

from pydantic import BaseModel


class StatisticsSummary(BaseModel):
    games_played: int
    wins: int
    losses: int
    draws: int
    win_rate: float
    avg_ai_move_time_ms: float | None
    avg_game_duration_seconds: float | None
    sudoku_solved: int
    avg_sudoku_solving_time_seconds: float | None


class GamesByType(BaseModel):
    chess: int
    tictactoe: int
    sudoku: int


class AiResponseTimePoint(BaseModel):
    date: datetime
    avg_move_time_ms: float


class SudokuPerformancePoint(BaseModel):
    date: datetime
    solving_time_seconds: int


class DifficultyDistribution(BaseModel):
    easy: int
    medium: int
    hard: int
    expert: int


class StatisticsResponse(BaseModel):
    summary: StatisticsSummary
    games_by_type: GamesByType
    ai_response_time_series: list[AiResponseTimePoint]
    sudoku_performance_series: list[SudokuPerformancePoint]
    difficulty_distribution: DifficultyDistribution
