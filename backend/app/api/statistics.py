"""Statistics route: one aggregated read for the Analytics page's charts."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.statistics import StatisticsResponse
from app.services import statistics_service

router = APIRouter(prefix="/api/statistics", tags=["statistics"])


@router.get(
    "",
    response_model=StatisticsResponse,
    summary="Get the current user's full analytics dataset",
    description="Everything the Statistics & Analytics page charts: summary numbers, a games-by-type breakdown, "
    "AI response time and Sudoku solving time series, and a difficulty distribution — all computed live from "
    "matches/sudoku_history, honestly empty until there's real activity to aggregate.",
)
def get_statistics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return statistics_service.get_statistics(db, current_user.id)
