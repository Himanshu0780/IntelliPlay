"""Response schema for GET /api/achievements."""

from datetime import datetime

from pydantic import BaseModel


class AchievementStatus(BaseModel):
    key: str
    title: str
    description: str
    unlocked: bool
    unlocked_at: datetime | None
    progress: int
    threshold: int
