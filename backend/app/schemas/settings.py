"""Request/response schemas for /api/settings."""

from typing import Literal

from pydantic import BaseModel, ConfigDict

Difficulty = Literal["easy", "medium", "hard"]
AnimationSpeed = Literal["slow", "normal", "fast"]


class SettingsResponse(BaseModel):
    default_difficulty: Difficulty
    animation_speed: AnimationSpeed
    sound_enabled: bool
    achievement_notifications: bool


class SettingsUpdateRequest(BaseModel):
    """Send only the fields you want to change — anything omitted is left
    alone. Unknown fields are rejected (rather than silently ignored) so a
    typo'd key can't look like a successful save."""

    model_config = ConfigDict(extra="forbid")

    default_difficulty: Difficulty = "medium"
    animation_speed: AnimationSpeed = "normal"
    sound_enabled: bool = False
    achievement_notifications: bool = True


class ResetStatisticsRequest(BaseModel):
    include_achievements: bool = False


class ResetStatisticsResponse(BaseModel):
    matches_deleted: int
    sudoku_sessions_deleted: int
    achievements_reset: int
