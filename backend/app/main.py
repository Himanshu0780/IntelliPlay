"""
IntelliPlay API — entry point.

Phase 1: app instance, CORS, health check.
Phase 2: the auth router (register/login/me).
Phase 3: services layer (see app/services/), centralized error handling,
         and a database-aware health check.
"""

import logging
from contextlib import asynccontextmanager

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

load_dotenv()

from app.api import achievements as achievements_router  # noqa: E402 (must follow load_dotenv())
from app.api import auth as auth_router  # noqa: E402
from app.api import chess as chess_router  # noqa: E402
from app.api import dashboard as dashboard_router  # noqa: E402
from app.api import matches as matches_router  # noqa: E402
from app.api import profile as profile_router  # noqa: E402
from app.api import settings as settings_router  # noqa: E402
from app.api import statistics as statistics_router  # noqa: E402
from app.api import sudoku as sudoku_router  # noqa: E402
from app.api import tictactoe as tictactoe_router  # noqa: E402
from app.config import allowed_origins, docs_enabled, is_production  # noqa: E402
from app.database.session import SessionLocal, get_db  # noqa: E402
from app.services.achievement_service import seed_achievements  # noqa: E402

logger = logging.getLogger("intelliplay")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Idempotent: only inserts achievements whose key doesn't already
    # exist, so this is safe to run on every boot. Wrapped defensively —
    # a seeding hiccup (e.g. migrations not yet applied) should never be
    # able to prevent the app from starting at all.
    db = SessionLocal()
    try:
        seed_achievements(db)
    except SQLAlchemyError:
        logger.warning("Could not seed achievements at startup (has `alembic upgrade head` been run?)")
    finally:
        db.close()
    yield


app = FastAPI(
    title="IntelliPlay API",
    description="Backend API for IntelliPlay — an AI-powered gaming and puzzle suite.",
    version="0.1.0",
    lifespan=lifespan,
    # The interactive docs can be switched off for a deployment that doesn't want them public.
    docs_url="/docs" if docs_enabled() else None,
    redoc_url="/redoc" if docs_enabled() else None,
    openapi_url="/openapi.json" if docs_enabled() else None,
)

# Only the deployed frontend (FRONTEND_URL, possibly several) may call this API from a browser;
# localhost is added outside production only. The token travels in the Authorization header, not a
# cookie, so credentials are not needed — and the methods/headers are the few the app really uses.
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith("/api/"):
        response.headers.setdefault("Cache-Control", "no-store")  # private, per-user data: never cached
    if is_production():  # the host terminates HTTPS; tell browsers to insist on it
        response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
    return response


# --- Centralized error handling -------------------------------------------
# Without these, an unexpected error (e.g. the database being briefly
# unreachable) surfaces as a raw, un-styled "Internal Server Error" instead
# of the clean JSON the frontend's error states (see docx section 38) expect.
# HTTPException (used for 401/409/422/etc. throughout the app) is untouched —
# FastAPI's own handler for it still runs, since it's more specific than
# these two.

@app.exception_handler(SQLAlchemyError)
async def database_error_handler(request: Request, exc: SQLAlchemyError):
    logger.error("Database error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=503,
        content={"detail": "Unable to reach the database. Please try again shortly."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong. Please try again."},
    )


app.include_router(auth_router.router)
app.include_router(dashboard_router.router)
app.include_router(statistics_router.router)
app.include_router(tictactoe_router.router)
app.include_router(sudoku_router.router)
app.include_router(chess_router.router)
app.include_router(achievements_router.router)
app.include_router(matches_router.router)
app.include_router(profile_router.router)
app.include_router(settings_router.router)


@app.get("/", tags=["root"])
async def root():
    return {
        "message": "IntelliPlay API is running",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.get("/api/health", tags=["health"])
async def health_check(db: Session = Depends(get_db)):
    """Reports the API as 'ok' whenever this code runs at all, plus a
    separate database status — so a Render health-check poll doesn't
    flap the whole service over a transient DB hiccup, while still
    surfacing that hiccup for anyone looking."""
    try:
        db.execute(text("SELECT 1"))
        database_status = "connected"
    except SQLAlchemyError:
        database_status = "unreachable"

    return {"status": "ok", "service": "IntelliPlay API", "database": database_status}
