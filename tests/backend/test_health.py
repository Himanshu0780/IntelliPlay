"""
Tests for Phase 3's backend-quality additions: the database-aware
health check, and the centralized error handlers that turn unexpected
exceptions into clean JSON instead of a raw 500.
"""

from app.database.session import get_db
from app.main import app


class _BrokenSession:
    """A fake DB session whose queries always fail, for exercising the
    error-handling paths without needing to actually take the real
    database down."""

    def execute(self, *args, **kwargs):
        from sqlalchemy.exc import OperationalError

        raise OperationalError("SELECT 1", {}, Exception("connection refused"))

    def close(self):
        pass


def test_health_check_reports_connected_database(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "IntelliPlay API", "database": "connected"}


def test_health_check_reports_unreachable_database_without_failing(client):
    def broken_get_db():
        yield _BrokenSession()

    app.dependency_overrides[get_db] = broken_get_db

    response = client.get("/api/health")

    # The API process itself is fine — only the dependency is down — so
    # this should still be a 200 with the problem surfaced in the body,
    # not a 503 for the whole endpoint.
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "IntelliPlay API", "database": "unreachable"}


def test_database_error_on_a_real_route_returns_clean_json_not_a_raw_500(client):
    def broken_get_db():
        yield _BrokenSession()

    app.dependency_overrides[get_db] = broken_get_db

    response = client.post(
        "/api/auth/login",
        json={"email": "alice@example.com", "password": "whatever123"},
    )

    assert response.status_code == 503
    assert response.json() == {"detail": "Unable to reach the database. Please try again shortly."}


def test_catch_all_handler_does_not_swallow_normal_http_exceptions(client):
    """Registering a broad Exception handler must not hijack FastAPI's own
    handling of HTTPException — 401s, 409s, etc. still need to come through
    with their real status codes and messages."""
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Could not validate credentials"}
