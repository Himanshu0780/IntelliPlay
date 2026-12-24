"""Generates docs/API.md from the application's own OpenAPI description, so the reference cannot drift from the code.

    python backend/scripts/generate_api_docs.py           # rewrite docs/API.md
    python backend/scripts/generate_api_docs.py --check   # exit 1 (and say so) if it is out of date

A backend test runs the --check logic, so a route or field that changes without the docs being regenerated fails the build.
"""

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "docs" / "API.md"

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")  # importing the app must not need a real database
os.environ.setdefault("JWT_SECRET_KEY", "documentation-generation-only-" + "x" * 20)
sys.path.insert(0, str(ROOT / "backend"))

TAGS = [  # order and one-line descriptions of the sections
    ("root", "Service"), ("health", "Health"), ("auth", "Accounts and sessions"), ("dashboard", "Dashboard"),
    ("statistics", "Analytics"), ("profile", "Profile"), ("achievements", "Achievements"), ("matches", "Match history"),
    ("settings", "Settings"), ("tictactoe", "Tic-Tac-Toe"), ("sudoku", "Sudoku"), ("chess", "Chess"),
]
METHODS = ["get", "post", "put", "delete"]


def type_of(schema: dict, spec: dict) -> str:
    if "$ref" in schema:
        return f"`{schema['$ref'].rsplit('/', 1)[-1]}`"
    if "anyOf" in schema:
        parts = [type_of(s, spec) for s in schema["anyOf"] if s.get("type") != "null"]
        optional = any(s.get("type") == "null" for s in schema["anyOf"])
        return " or ".join(parts) + (" (may be null)" if optional else "")
    if "enum" in schema:
        return " / ".join(f"`{v}`" for v in schema["enum"])
    kind = schema.get("type", "any")
    if kind == "array":
        return f"list of {type_of(schema.get('items', {}), spec)}"
    if kind == "object" and "additionalProperties" in schema:
        extra = schema["additionalProperties"]  # a schema for the values, or just `true` for a free-form object
        return f"map of {type_of(extra, spec)}" if isinstance(extra, dict) else "free-form object"
    fmt = schema.get("format")
    return f"{kind} ({fmt})" if fmt else kind


def constraints(schema: dict) -> str:
    notes = []
    for key, label in (("minLength", "min length"), ("maxLength", "max length"), ("minimum", "min"), ("maximum", "max"),
                       ("exclusiveMinimum", "greater than"), ("pattern", "pattern")):
        if key in schema:
            notes.append(f"{label} `{schema[key]}`")
    if "default" in schema:
        notes.append(f"default `{schema['default']}`")
    if schema.get("description"):
        notes.append(schema["description"])
    return "; ".join(notes)


def fields_table(name: str, spec: dict) -> list[str]:
    schema = spec["components"]["schemas"].get(name)
    if not schema or "properties" not in schema:
        return []
    required = set(schema.get("required", []))
    rows = ["| Field | Type | Required | Notes |", "|---|---|---|---|"]
    for field, definition in schema["properties"].items():
        rows.append(f"| `{field}` | {type_of(definition, spec)} | {'yes' if field in required else 'no'} | {constraints(definition)} |")
    return rows


def schema_name(schema: dict) -> str | None:
    """The model behind a request/response body, looking through a list."""
    if "$ref" in schema:
        return schema["$ref"].rsplit("/", 1)[-1]
    if schema.get("type") == "array":
        return schema_name(schema.get("items", {}))
    return None


def build() -> str:
    from app.main import app  # imported late, after the environment defaults above

    spec = app.openapi()
    out = [
        "# IntelliPlay API reference",
        "",
        "> **Generated** from the application's OpenAPI description by `backend/scripts/generate_api_docs.py` — do not edit by hand.",
        "> A backend test fails if this file is out of date. When the API changes, run the script and commit the result.",
        "",
        f"{len(sum([[o for o in p.values()] for p in spec['paths'].values()], []))} endpoints. The interactive version lives at `/docs` on a running server (unless `ENABLE_DOCS=false`).",
        "",
        "## Conventions",
        "",
        "- **Base address:** `http://localhost:8000` in development. All routes except `/` are under `/api`.",
        "- **Authentication:** sign in with `POST /api/auth/login`, then send `Authorization: Bearer <access_token>` on every request marked *Bearer token*. "
        "A token stops working when it expires, **or when the account's password is changed** (that signs every other device out).",
        "- **Errors** are JSON: `{\"detail\": \"…\"}` (validation errors, `422`, carry a list instead). A wrong *current* password on change-password is a `400`, deliberately not a `401`, because the app signs you out on any `401`.",
        "- **Rate limits:** sign-in, registration and change-password answer `429 Too Many Requests` with a `Retry-After` header (seconds) when called too often. See `docs/DEPLOYMENT.md` and `backend/.env.example`.",
        "- **A database outage** answers `503` rather than crashing.",
        "- **Game APIs are stateless:** the client sends the whole position (FEN for chess, the board for Tic-Tac-Toe, the grid for Sudoku) with each request, and the server only records *results*.",
        "",
        "## Contents",
        "",
    ]
    by_tag: dict[str, list[tuple[str, str, dict]]] = {}
    for path, methods in sorted(spec["paths"].items()):
        for method in METHODS:
            if method in methods:
                by_tag.setdefault(methods[method]["tags"][0], []).append((method, path, methods[method]))
    known = {tag for tag, _ in TAGS}
    assert set(by_tag) <= known, f"routes under a section that isn't listed in TAGS: {set(by_tag) - known}"

    sections = [(tag, title) for tag, title in TAGS if tag in by_tag]
    out += [f"- [{title}](#{title.lower().replace(' ', '-')}) — {len(by_tag[tag])} endpoint{'s' if len(by_tag[tag]) != 1 else ''}" for tag, title in sections]
    for tag, title in sections:
        out += ["", f"## {title}"]
        for method, path, op in by_tag[tag]:
            out += ["", f"### `{method.upper()} {path}`", "", op.get("summary", "") + ".", ""]
            out.append("**Auth:** " + ("Bearer token required" if op.get("security") else "none (public)"))
            params = op.get("parameters", [])
            if params:
                out += ["", "**Query parameters** (all optional unless marked)", "", "| Name | Type | Required |", "|---|---|---|"]
                out += [f"| `{p['name']}` | {type_of(p['schema'], spec)} | {'yes' if p.get('required') else 'no'} |" for p in params]
            body = op.get("requestBody", {}).get("content", {}).get("application/json", {}).get("schema")
            if body:
                name = schema_name(body)
                out += ["", f"**Request body** — `{name}`", ""] + (fields_table(name, spec) if name else [])
            out += ["", "**Responses**", ""]
            for status, response in op["responses"].items():
                content = response.get("content", {}).get("application/json", {}).get("schema")
                model = schema_name(content) if content else None
                shape = ""
                if model and status.startswith("2"):
                    shape = f" — {'list of ' if content.get('type') == 'array' else ''}`{model}`"
                out.append(f"- `{status}` {response['description']}{shape}")
            ok = next((r for s, r in op["responses"].items() if s.startswith("2")), {})
            ok_schema = ok.get("content", {}).get("application/json", {}).get("schema")
            ok_model = schema_name(ok_schema) if ok_schema else None
            if ok_model and fields_table(ok_model, spec):
                out += ["", f"`{ok_model}`:", ""] + fields_table(ok_model, spec)
    return "\n".join(out) + "\n"


def main() -> int:
    generated = build()
    if "--check" in sys.argv:
        if OUTPUT.read_text(encoding="utf8") == generated:
            print("docs/API.md is up to date")
            return 0
        print("docs/API.md is OUT OF DATE — run: python backend/scripts/generate_api_docs.py")
        return 1
    OUTPUT.write_text(generated, encoding="utf8")
    print(f"wrote {OUTPUT.relative_to(ROOT)} ({len(generated.splitlines())} lines)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
