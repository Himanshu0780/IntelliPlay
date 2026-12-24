"""Dashboard route: one aggregated read of the current user's activity."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.schemas.dashboard import DashboardResponse
from app.services import dashboard_service

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get(
    "",
    response_model=DashboardResponse,
    summary="Get the current user's dashboard data",
    description=(
        "Statistics, AI performance, and recent activity, computed live from "
        "the matches and sudoku_history tables. For a brand-new account (or "
        "before Phases 6-8 add real gameplay), this is honestly all zeros/"
        "empty — not a placeholder, just an accurate count of zero rows."
    ),
)
def get_dashboard(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return DashboardResponse(
        statistics=dashboard_service.get_statistics(db, current_user.id),
        ai_performance=dashboard_service.get_ai_performance(db, current_user.id),
        recent_games=dashboard_service.get_recent_games(db, current_user.id),
        recent_sudoku=dashboard_service.get_recent_sudoku(db, current_user.id),
    )
