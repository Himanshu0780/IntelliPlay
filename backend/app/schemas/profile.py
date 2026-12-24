"""Request/response schemas for GET/PUT /api/profile."""

from datetime import datetime

from pydantic import BaseModel, EmailStr, Field


class ProfileResponse(BaseModel):
    id: int
    username: str
    email: str
    created_at: datetime
    games_played: int
    win_rate: float
    sudoku_solved: int
    current_streak: int
    achievement_level: str
    achievements_unlocked: int
    achievements_total: int


class ProfileUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_]+$")
    email: EmailStr | None = None
