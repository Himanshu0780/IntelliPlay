"""
Per-user preferences.

One row per user, created lazily the first time they save a change —
until then GET /api/settings simply reports the defaults, so registering
doesn't have to know settings exist. Theme (dark/light) is deliberately
NOT here: it's a per-device choice stored in the browser.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, false, func, true
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base

if TYPE_CHECKING:
    from app.models.user import User


class UserSettings(Base):
    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    default_difficulty: Mapped[str] = mapped_column(String(10), nullable=False, default="medium", server_default="medium")
    animation_speed: Mapped[str] = mapped_column(String(10), nullable=False, default="normal", server_default="normal")
    sound_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=false())
    achievement_notifications: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=true())
    updated_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    user: Mapped["User"] = relationship(back_populates="settings")
