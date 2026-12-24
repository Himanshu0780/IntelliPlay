"""docs/API.md is generated from the code. These tests make sure it is never allowed to go stale."""

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load_generator():
    spec = importlib.util.spec_from_file_location("generate_api_docs", ROOT / "backend" / "scripts" / "generate_api_docs.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_the_api_reference_is_up_to_date():
    generator = load_generator()
    committed = generator.OUTPUT.read_text(encoding="utf8")
    assert committed == generator.build(), "docs/API.md is out of date — run: python backend/scripts/generate_api_docs.py"


def test_every_single_route_is_in_the_reference():
    """Independent of the generator's own loop, so a route it skips (an unlisted HTTP method, say) is still caught."""
    from app.main import app

    reference = (ROOT / "docs" / "API.md").read_text(encoding="utf8")
    missing = [
        f"{method.upper()} {path}"
        for path, methods in app.openapi()["paths"].items()
        for method in methods
        if f"### `{method.upper()} {path}`" not in reference
    ]
    assert missing == [], f"routes missing from docs/API.md: {missing}"


def test_the_reference_says_what_each_request_needs():
    reference = (ROOT / "docs" / "API.md").read_text(encoding="utf8")
    section = reference.split("### `POST /api/auth/change-password`")[1].split("### `")[0]
    assert "Bearer token required" in section
    assert "`429`" in section  # the rate limit is documented where it applies
    assert "`current_password`" in section and "`new_password`" in section
