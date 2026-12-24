"""
Match model — one row per completed Chess or Tic-Tac-Toe game.

Nothing writes to this table yet: it's created now (Phase 5) so the
dashboard has something real to query, and starts getting real rows
once Phase 6/8 add the actual game loops.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base

if TYPE_CHECKING:
    from app.models.user import User


class Match(Base):
    __tablename__ = "matches"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)

    game_type: Mapped[str] = mapped_column(String(20), nullable=False)  # "chess" | "tictactoe"
    opponent: Mapped[str] = mapped_column(String(20), nullable=False, server_default="AI")
    result: Mapped[str] = mapped_column(String(10), nullable=False)  # "win" | "loss" | "draw"
    difficulty: Mapped[str] = mapped_column(String(10), nullable=False)  # "easy" | "medium" | "hard"
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False)

    # AI performance telemetry for this game, nullable since not every
    # game type will populate every field.
    ai_move_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    avg_ai_move_time_ms: Mapped[float | None] = mapped_column(Float, nullable=True)

    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)

    user: Mapped["User"] = relationship(back_populates="matches")
