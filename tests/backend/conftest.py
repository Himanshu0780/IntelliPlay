"""
Shared pytest fixtures for backend tests.

Tests run against SQLite in-memory rather than the real PostgreSQL
instance — it needs no setup, is fast, and the schema here has nothing
Postgres-specific in it. The required env vars are set *before* importing
anything from `app`, since app.database.session and app.auth.security
both read them at import time.
"""

import os

os.environ.setdefault("JWT_SECRET_KEY", "test-secret-key-for-pytest-only")
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.session import Base, get_db
from app.main import app
from app.services.achievement_service import seed_achievements

TEST_ENGINE = create_engine(
    "sqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=TEST_ENGINE)


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    """The limiters are process-wide, so without this one test's logins would count against the next."""
    from app import rate_limit

    rate_limit.reset_all()
    yield


@pytest.fixture()
def client():
    """A TestClient backed by a fresh, isolated in-memory database."""
    Base.metadata.create_all(bind=TEST_ENGINE)

    # Seeded directly against TEST_ENGINE, not via the app's lifespan startup:
    # that uses the real (non-StaticPool) SessionLocal, which for a bare
    # "sqlite:///:memory:" URL connects to a *different* in-memory database
    # than the one tests query through the overridden get_db below.
    seed_session = TestingSessionLocal()
    seed_achievements(seed_session)
    seed_session.close()

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=TEST_ENGINE)


@pytest.fixture()
def db_session(client):
    """A raw session for direct test setup (e.g. inserting Match rows to
    test dashboard aggregation) — shares the same in-memory database the
    `client` fixture just created tables in."""
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
