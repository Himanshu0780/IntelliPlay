"""Startup configuration (the app must fail loudly, not strangely) and how
unexpected errors are reported."""

import os
import subprocess
import sys
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import text

from app.auth.dependencies import get_current_user
from app.database.session import get_db
from app.main import app

BACKEND = Path(__file__).resolve().parents[2] / "backend"


def run_python(code, **env):
    """Runs code in a fresh interpreter whose environment contains ONLY what's
    passed in (plus PATH) — so the developer's own secrets and .env can't leak
    into the result and make a test pass or fail by accident."""
    clean_env = {"PATH": os.environ.get("PATH", ""), "PYTHONPATH": str(BACKEND), **env}
    if "SYSTEMROOT" in os.environ:  # Windows needs this to start Python at all
        clean_env["SYSTEMROOT"] = os.environ["SYSTEMROOT"]
    return subprocess.run([sys.executable, "-c", code], env=clean_env, capture_output=True, text=True, timeout=60)


# --- configuration ----------------------------------------------------------------------------


def test_the_api_refuses_to_start_without_a_jwt_secret():
    result = run_python("import app.auth.security")
    assert result.returncode != 0
    assert "JWT_SECRET_KEY is not set" in result.stderr


def test_the_api_refuses_to_start_without_a_database_url():
    result = run_python("import app.database.session")
    assert result.returncode != 0
    assert "DATABASE_URL is not set" in result.stderr


def test_a_heroku_or_render_style_postgres_url_is_rewritten_for_sqlalchemy():
    """Hosts hand out postgres://… but SQLAlchemy only accepts postgresql://…"""
    result = run_python(
        "from app.database.session import DATABASE_URL; print(DATABASE_URL)",
        DATABASE_URL="postgres://user:pw@localhost:5432/intelliplay",
    )
    assert result.returncode == 0, result.stderr
    assert result.stdout.strip() == "postgresql://user:pw@localhost:5432/intelliplay"


def test_get_db_hands_out_a_working_session_and_closes_it_afterwards():
    generator = get_db()
    db = next(generator)
    assert db.execute(text("SELECT 1")).scalar() == 1
    assert db.in_transaction()
    generator.close()
    assert not db.in_transaction()  # closed: nothing left open between requests


# --- reporting errors ---------------------------------------------------------------------------


def test_the_root_endpoint_points_at_the_docs_and_health_check(client):
    data = client.get("/").json()
    assert data["docs"] == "/docs" and data["health"] == "/api/health"


def test_an_unexpected_error_is_a_generic_500_that_leaks_nothing(client):
    def explode():
        raise RuntimeError("secret internal detail: db password is hunter2")

    app.dependency_overrides[get_current_user] = explode
    # raise_server_exceptions=False so we see what a real client would see,
    # not the exception re-raised into the test.
    with TestClient(app, raise_server_exceptions=False) as lenient_client:
        response = lenient_client.get("/api/dashboard")

    assert response.status_code == 500
    assert response.json() == {"detail": "Something went wrong. Please try again."}
    assert "hunter2" not in response.text and "RuntimeError" not in response.text


# --- production configuration -----------------------------------------------------------------

GOOD_SECRET = "a-long-enough-secret-for-production-use-0123456789"
BASE_ENV = {"DATABASE_URL": "sqlite:///:memory:", "JWT_SECRET_KEY": GOOD_SECRET, "FRONTEND_URL": "https://app.example.com"}


def test_production_refuses_a_short_jwt_secret():
    result = run_python("import app.auth.security", APP_ENV="production", JWT_SECRET_KEY="too-short")
    assert result.returncode != 0
    assert "too short for production" in result.stderr


def test_production_accepts_a_long_secret_and_development_a_short_one():
    assert run_python("import app.auth.security", APP_ENV="production", JWT_SECRET_KEY=GOOD_SECRET).returncode == 0
    assert run_python("import app.auth.security", APP_ENV="development", JWT_SECRET_KEY="short").returncode == 0


def test_production_refuses_to_start_without_the_frontend_url():
    result = run_python("from app.config import allowed_origins; allowed_origins()", APP_ENV="production")
    assert result.returncode != 0
    assert "FRONTEND_URL is not set" in result.stderr


def origins(**env):
    result = run_python("from app.config import allowed_origins; print(allowed_origins())", **env)
    assert result.returncode == 0, result.stderr
    return eval(result.stdout.strip())  # a list of strings printed by our own code


def test_localhost_is_trusted_only_outside_production():
    assert "http://localhost:5173" in origins(FRONTEND_URL="https://app.example.com")
    assert origins(FRONTEND_URL="https://app.example.com", APP_ENV="production") == ["https://app.example.com"]


def test_with_no_frontend_url_development_trusts_only_the_local_dev_servers():
    assert origins() == ["http://localhost:5173", "http://127.0.0.1:5173"]


def test_several_frontends_can_be_allowed_and_trailing_slashes_are_ignored():
    assert origins(FRONTEND_URL="https://a.example.com/, https://b.example.com", APP_ENV="production") == ["https://a.example.com", "https://b.example.com"]


CORS_PROBE = """
from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)
for origin in ("https://app.example.com", "http://localhost:5173", "https://evil.example"):
    r = client.options("/api/health", headers={"Origin": origin, "Access-Control-Request-Method": "GET"})
    print(origin, r.headers.get("access-control-allow-origin"))
"""


def test_a_production_api_answers_browsers_only_from_the_configured_frontend():
    result = run_python(CORS_PROBE, APP_ENV="production", **BASE_ENV)
    assert result.returncode == 0, result.stderr
    answers = dict(line.split(" ", 1) for line in result.stdout.strip().splitlines())
    assert answers == {"https://app.example.com": "https://app.example.com", "http://localhost:5173": "None", "https://evil.example": "None"}


def test_responses_carry_the_standard_security_headers(client):
    headers = client.get("/api/health").headers
    assert headers["x-content-type-options"] == "nosniff"
    assert headers["x-frame-options"] == "DENY"
    assert headers["referrer-policy"] == "no-referrer"
    assert headers["cache-control"] == "no-store"  # private per-user data must never be cached
    assert "strict-transport-security" not in headers  # plain-HTTP development


def test_hsts_is_sent_in_production_and_the_root_page_stays_cacheable():
    code = "from fastapi.testclient import TestClient\nfrom app.main import app\nr = TestClient(app).get('/')\nprint(r.headers.get('strict-transport-security'), r.headers.get('cache-control'))"
    result = run_python(code, APP_ENV="production", **BASE_ENV)
    assert result.returncode == 0, result.stderr
    assert result.stdout.split() == ["max-age=63072000;", "includeSubDomains", "None"]


def test_the_interactive_docs_can_be_switched_off():
    code = "from fastapi.testclient import TestClient\nfrom app.main import app\nc = TestClient(app)\nprint(c.get('/docs').status_code, c.get('/openapi.json').status_code)"
    assert run_python(code, **BASE_ENV).stdout.split() == ["200", "200"]
    assert run_python(code, ENABLE_DOCS="false", **BASE_ENV).stdout.split() == ["404", "404"]
