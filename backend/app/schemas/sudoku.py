"""Request/response schemas for /api/sudoku/*."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

Difficulty = Literal["easy", "medium", "hard", "expert"]
Algorithm = Literal["backtracking", "csp"]
CompletionAlgorithm = Literal["manual", "backtracking", "csp"]

Grid = list[list[int]]


def _validate_grid_shape(grid: Grid) -> Grid:
    if len(grid) != 9 or any(len(row) != 9 for row in grid):
        raise ValueError("Grid must be 9x9.")
    if any(cell < 0 or cell > 9 for row in grid for cell in row):
        raise ValueError("Each cell must be 0 (empty) through 9.")
    return grid


class GenerateRequest(BaseModel):
    difficulty: Difficulty = "medium"


class GenerateResponse(BaseModel):
    puzzle: Grid
    difficulty: Difficulty
    clue_count: int


class SolveRequest(BaseModel):
    puzzle: Grid
    algorithm: Algorithm = "backtracking"
    include_steps: bool = False

    @field_validator("puzzle")
    @classmethod
    def check_shape(cls, grid: Grid) -> Grid:
        return _validate_grid_shape(grid)


class SolveResponse(BaseModel):
    solution: Grid
    algorithm: Algorithm
    steps: list[dict] | None
    truncated: bool
    solve_time_ms: float


class ValidateRequest(BaseModel):
    grid: Grid
    # Optional — only present when the frontend wants a solved grid
    # recorded to history (sent exactly once, right after it detects
    # the grid is fully filled).
    difficulty: Difficulty | None = None
    started_at: datetime | None = None
    algorithm: CompletionAlgorithm | None = None

    @field_validator("grid")
    @classmethod
    def check_shape(cls, grid: Grid) -> Grid:
        return _validate_grid_shape(grid)


class AchievementUnlock(BaseModel):
    key: str
    title: str
    description: str


class ValidateResponse(BaseModel):
    valid: bool
    conflicts: list[list[int]]
    is_complete: bool
    is_solved: bool
    history_saved: bool
    newly_unlocked_achievements: list[AchievementUnlock] = Field(default_factory=list)


class HintRequest(BaseModel):
    puzzle: Grid
    current: Grid

    @field_validator("puzzle", "current")
    @classmethod
    def check_shape(cls, grid: Grid) -> Grid:
        return _validate_grid_shape(grid)


class HintResponse(BaseModel):
    row: int
    col: int
    value: int
