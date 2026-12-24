"""Deployment configuration, read from the environment (see backend/.env.example).

Everything that differs between "on my laptop" and "on the internet" lives here, so the
rest of the code never asks which one it is running in.
"""

import os

DEV_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")
MIN_PRODUCTION_SECRET_LENGTH = 32


def is_production() -> bool:
    return os.getenv("APP_ENV", "development").strip().lower() == "production"


def allowed_origins() -> list[str]:
    """The browser origins allowed to call this API (CORS).

    FRONTEND_URL may list several, comma-separated. The local development origins are
    added only outside production: a deployed API has no business trusting localhost.
    """
    configured = os.getenv("FRONTEND_URL", "").strip()
    if not configured:
        if is_production():
            raise RuntimeError(
                "FRONTEND_URL is not set. In production it must be the address of your deployed "
                "frontend (e.g. https://intelliplay.vercel.app) — otherwise the browser would "
                "block every request."
            )
        configured = DEV_ORIGINS[0]
    origins = [origin.strip().rstrip("/") for origin in configured.split(",") if origin.strip()]
    if not is_production():
        origins += DEV_ORIGINS
    return list(dict.fromkeys(origins))  # de-duplicated, order kept


def docs_enabled() -> bool:
    """The interactive /docs page. On by default (this is a portfolio project); ENABLE_DOCS=false hides it."""
    return os.getenv("ENABLE_DOCS", "true").strip().lower() not in ("0", "false", "no", "off")
