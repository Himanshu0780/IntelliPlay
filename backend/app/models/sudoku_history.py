"""
SudokuHistory model — one row per Sudoku session.

Same situation as Match: created now for the dashboard to query, starts
getting real rows once Phase 7 adds the actual solver/generator.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base

if TYPE_CHECKING:
    from app.models.user import User


class SudokuHistory(Base):
    __tablename__ = "sudoku_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)

    difficulty: Mapped[str] = mapped_column(String(10), nullable=False)  # easy|medium|hard|expert
    solving_time_seconds: Mapped[int] = mapped_column(Integer, nullable=False)
    algorithm: Mapped[str] = mapped_column(String(20), nullable=False)  # backtracking|csp
    completion_status: Mapped[str] = mapped_column(String(20), nullable=False)  # completed|abandoned

    created_at: Mapped[DateTime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)

    user: Mapped["User"] = relationship(back_populates="sudoku_history")
